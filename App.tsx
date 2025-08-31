import React, { useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { onAuthStateChanged } from 'firebase/auth';

import { AppNavigator } from './navigation/AppNavigator';
import ChatScreen from './screens/ChatScreen';
import RegisterItemScreen from './screens/RegisterItemScreen';
import ItemDetailScreen from './screens/ItemDetailScreen';
import AuthScreen from './screens/auth/AuthScreen';
import CompleteProfileScreen from './screens/CompleteProfileScreen';
import { useAuthStore, useStickersStore, RegisteredSticker } from './store';
import { auth, db } from './config/firebase';
import { doc, getDoc, collection, query, where, onSnapshot, orderBy } from 'firebase/firestore';
import { RootStackParamList } from './types/navigation';
import './utils/authPersistence'; // Initialize auth persistence
import './global.css';
import { useToasts } from './components/Toast';

const RootStack = createStackNavigator<RootStackParamList>();

export default function App() {
  const { user, setUser, setUserProfile, userProfile } = useAuthStore();
  const { setStickers } = useStickersStore();
  const [authReady, setAuthReady] = React.useState(false);
  const { ToastHost } = useToasts();

  useEffect(() => {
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
        } catch (e) {
          console.warn('Profile fetch failed', e);
        }
      } else {
        setUserProfile(null);
      }
      setAuthReady(true);
    });
    return () => unsub();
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

  if (!authReady) {
    return (
      <SafeAreaProvider>
        <StatusBar style="auto" />
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <NavigationContainer>
        <RootStack.Navigator
          screenOptions={{ headerShown: false }}
          // Changing key forces a stack reset when auth/profile status changes
          key={`nav-${!!user}-${!!userProfile}`}
        >
          {!user && (
            <RootStack.Screen name="Auth" component={AuthScreen} />
          )}
          {user && !userProfile && (
            <RootStack.Screen name="CompleteProfile" component={CompleteProfileScreen} />
          )}
          {user && userProfile && (
            <>
              <RootStack.Screen name="Main" component={AppNavigator} />
              <RootStack.Screen name="Chat" component={ChatScreen} />
              <RootStack.Screen name="RegisterItem" component={RegisterItemScreen} />
              <RootStack.Screen name="ItemDetail" component={ItemDetailScreen} />
            </>
          )}
        </RootStack.Navigator>
        <StatusBar style="auto" />
  <ToastHost />
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
