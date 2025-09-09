import './polyfills';
import React, { useEffect, useRef } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { onAuthStateChanged } from 'firebase/auth';

import NetworkBanner from './components/NetworkBanner';
import { AppNavigator } from './navigation/AppNavigator';
import ChatScreen from './screens/ChatScreen';
import RegisterItemScreen from './screens/RegisterItemScreen';
import ItemDetailScreen from './screens/ItemDetailScreen';
import ItemPublicScreen from './screens/ItemPublicScreen';
import GeneralChatScreen from './screens/GeneralChatScreen';
import AuthScreen from './screens/auth/AuthScreen';
import CompleteProfileScreen from './screens/CompleteProfileScreen';
import { useAuthStore, useStickersStore, RegisteredSticker } from './store';
import { auth, db } from './config/firebase';
import { doc, getDoc, collection, query, where, onSnapshot, updateDoc, orderBy, limit } from 'firebase/firestore';
import * as RNAppState from 'react-native';
import { sendLocalMessageNotification } from './utils/notifications';
import { useChatUIStore } from './store';
import { registerForPushNotificationsAsync, configureAndroidChannel, addNotificationListeners, clearBadgeCount } from './utils/notifications';
import { RootStackParamList } from './types/navigation';
import './utils/authPersistence'; // Initialize auth persistence
import './global.css';
import { useToasts } from './components/Toast';
import { getOrCreateKeyPair } from './utils/chatKeys';
import { initOfflineQueue } from './utils/offlineQueue';

const RootStack = createStackNavigator<RootStackParamList>();

export default function App() {
  const { user, setUser, setUserProfile, userProfile } = useAuthStore();
  const { setStickers } = useStickersStore();
  const [authReady, setAuthReady] = React.useState(false);
  const { ToastHost, push } = useToasts();
  const { activeChatRoomId } = useChatUIStore();
  // Dedup map for chat notifications (roomId -> signature)
  const notifDedupeRef = useRef<Record<string, string>>({});

  useEffect(() => {
  // Offline queue init
  initOfflineQueue().catch(e => console.warn('offline queue init failed', e));
  configureAndroidChannel();
  let removeNotif: (() => void) | null = null;
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setUser(fbUser);
      if (fbUser) {
        try {
          const snap = await getDoc(doc(db, 'users', fbUser.uid));
          if (snap.exists()) {
            const data = snap.data();
            setUserProfile({
              uid: fbUser.uid,
              email: fbUser.email || '',
              displayName: data.displayName,
              phoneNumber: data.phoneNumber || undefined,
              preferredContact: data.preferredContact || 'email',
              photoURL: data.photoURL || data.photoData, // support base64 stored as photoData
              createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : new Date(),
            });
          } else {
            setUserProfile(null);
          }
          // Proactively ensure chat keypair is generated & published early for faster channel setup
          try { await getOrCreateKeyPair(fbUser); } catch (e) { console.warn('keypair init failed', e); }
          // Register notifications & store token if new
          try {
            const token = await registerForPushNotificationsAsync();
            if (token && (!snap.exists() || snap.data().expoPushToken !== token)) {
              await updateDoc(doc(db, 'users', fbUser.uid), { expoPushToken: token });
            }
          } catch (e) { console.warn('push token error', e); }
          // listeners (basic) - could be expanded to deep link into chat
          removeNotif = addNotificationListeners(() => {}, () => {});
        } catch (e) {
          console.warn('Profile fetch failed', e);
        }
      } else {
        setUserProfile(null);
        clearBadgeCount();
        removeNotif?.();
      }
      setAuthReady(true);
    });
    return () => { unsub(); removeNotif?.(); };
  }, [setUser, setUserProfile]);

  // Firestore realtime sync for user's items
  useEffect(() => {
    if (!user) {
      setStickers([]);
      return;
    }
    try {
      const q = query(
        collection(db, 'items'),
        where('uid', '==', user.uid)
      );
      const unsub = onSnapshot(q, (snap) => {
        const items: RegisteredSticker[] = snap.docs.map(d => {
          const data: any = d.data();
          return {
            id: d.id,
            qrCode: data.qrCode || '',
            qrId: data.qrId || '',
            itemName: data.itemName || '',
            itemDescription: data.itemDescription || '',
            category: data.category || 'Other',
            ownerName: data.ownerName || '',
            ownerNotes: data.ownerNotes || '',
            isLost: !!data.isLost,
            lostDate: data.lostDate?.toDate ? data.lostDate.toDate() : data.lostDate || undefined,
            images: Array.isArray(data.images) ? data.images : [],
            createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : (data.createdAt || new Date()),
            updatedAt: data.updatedAt?.toDate ? data.updatedAt.toDate() : (data.updatedAt || new Date()),
          } as RegisteredSticker;
        });
        setStickers(items);
      });
      return () => unsub();
    } catch (e) {
      console.warn('Items listener error', e);
    }
  }, [user, setStickers]);

  // Global listener for new chat last message changes (simpler, no composite index needed)
  useEffect(() => {
    if (!user?.uid) return;
    let initial = true;
    const qChats = query(
      collection(db, 'chats'),
      where('participants', 'array-contains', user.uid),
      orderBy('lastMessageAt', 'desc'),
      limit(30)
    );
    const unsub = onSnapshot(qChats, snap => {
      const appState = RNAppState.AppState.currentState;
      snap.docChanges().forEach(ch => {
        if (ch.type === 'added' && initial) return; // ignore initial add load
        if (ch.type === 'modified' || (ch.type === 'added' && !initial)) {
          const data: any = ch.doc.data();
          if (!data?.lastMessagePreview || !data?.lastMessageSender) return;
          if (data.lastMessageSender === user.uid) return; // own
          const roomId = ch.doc.id;
            if (roomId === activeChatRoomId) return; // already viewing
          // Wait for server timestamp to resolve to avoid duplicate (null -> value) cycle
          const ts = data.lastMessageAt?.toDate?.();
          if (!ts) return; // will get another snapshot once resolved
          const signature = `${data.lastMessageSender}|${data.lastMessagePreview}|${ts.getTime()}`;
          if (notifDedupeRef.current[roomId] === signature) return; // already notified
          notifDedupeRef.current[roomId] = signature;
          if (appState === 'active') {
            // Foreground: show in-app toast instead of system notification
            push({ type: 'info', text: `${data.lastMessageSenderName || 'New message'}: ${data.lastMessagePreview}` });
          }
          if (appState !== 'active') {
            sendLocalMessageNotification({
              title: data.lastMessageSenderName || 'New message',
              body: data.lastMessagePreview,
              data: { roomId }
            });
          }
        }
      });
      initial = false;
    }, err => console.warn('[chat notifications] chats listener error', err));
    return () => unsub();
  }, [user?.uid, activeChatRoomId, push]);

  if (!authReady) {
    return (
      <SafeAreaProvider>
        <StatusBar style="auto" />
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
  <NetworkBanner />
      <NavigationContainer>
        <RootStack.Navigator
          screenOptions={{ headerShown: false }}
          // Use a more stable key to prevent unnecessary re-renders
          key={user ? (userProfile ? 'authenticated' : 'profile-incomplete') : 'unauthenticated'}
        >
          {!user ? (
            <RootStack.Screen name="Auth" component={AuthScreen} />
          ) : !userProfile ? (
            <RootStack.Screen name="CompleteProfile" component={CompleteProfileScreen} />
          ) : (
            <>
              <RootStack.Screen name="Main" component={AppNavigator} />
              <RootStack.Screen name="Chat" component={ChatScreen} />
              <RootStack.Screen name="RegisterItem" component={RegisterItemScreen} />
              <RootStack.Screen name="ItemDetail" component={ItemDetailScreen} />
              <RootStack.Screen name="ItemPublic" component={ItemPublicScreen} />
              <RootStack.Screen name="GeneralChat" component={GeneralChatScreen} />
            </>
          )}
        </RootStack.Navigator>
        <StatusBar style="auto" />
        <ToastHost />
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
