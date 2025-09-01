import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Keyboard,
  Linking
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useAuthStore, useChatUIStore } from '../store';
import { db } from '../config/firebase';
import { collection, addDoc, serverTimestamp, onSnapshot, query, orderBy, setDoc, doc, getDoc, updateDoc, deleteDoc, increment } from 'firebase/firestore';
// sendRemotePush will be loaded lazily to avoid undefined if bundler cached old module
let sendRemotePushFn: undefined | ((token: string, p: { title?: string; body?: string; data?: any }) => Promise<void>);
import { chatRoomId, deriveSharedSecret, encryptMessage, decryptMessage } from '../utils/crypto';
import { getOrCreateKeyPair, fetchUserPublicKey } from '../utils/chatKeys';
import { useCustomAlert } from '../components/CustomAlert';
import { useToasts } from '../components/Toast';

interface Message {
  id: string;
  text: string; // displayed plain text
  timestamp: Date;
  isOwn: boolean;
  senderName: string;
  status?: 'pending' | 'sent' | 'delivered' | 'read';
}

interface EncMessageDoc {
  nonce: string;
  ciphertext: string;
  sender: string;
  senderName: string;
  createdAt: any; // Firestore Timestamp
  preview?: string;
  participants?: string[];
  roomId?: string;
  itemName?: string;
  qrId?: string;
  plainText?: string | null; // fallback for unencrypted messages
  deleted?: boolean;
}

export default function ChatScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const scrollViewRef = useRef<ScrollView>(null);
  const { user, userProfile } = useAuthStore();
  const { showAlert, AlertComponent } = useCustomAlert();
  const { push } = useToasts();
  
  // Get item info from navigation params
  const { itemName, ownerName, qrId, ownerUid } = route.params as Partial<{
    itemName: string;
    ownerName: string;
    qrId: string;
    ownerUid: string; // uid of item owner
  }>;

  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [encMessages, setEncMessages] = useState<Array<{ id: string; data: EncMessageDoc }>>([]);
  const [loading, setLoading] = useState(true);
  const [sharedReady, setSharedReady] = useState(false);
  const [pendingQueue, setPendingQueue] = useState<string[]>([]);
  const [insecureFallback, setInsecureFallback] = useState(false); // true if we used a deterministic insecure secret
  const [roomMeta, setRoomMeta] = useState<{ messageCount?: number; readCounts?: Record<string, number> } | null>(null);
  const [decrypting, setDecrypting] = useState(false);
  const [localPending, setLocalPending] = useState<Array<{ id: string; text: string; createdAt: Date }>>([]);
  const [inputHeight, setInputHeight] = useState(56); // dynamic message input height (raised baseline)
  const [kbHeight, setKbHeight] = useState(0); // fallback keyboard height for older Android devices
  const [ownerPhone, setOwnerPhone] = useState<string | null>(null);
  // Provide extra lift only for older Android versions where KAV is unreliable
  const needsExtraLift = Platform.OS === 'android' && (typeof Platform.Version === 'number' ? Platform.Version < 30 : true);
  const EXTRA_KB_OFFSET = needsExtraLift ? 28 : 4;
  const sharedSecretRef = useRef<Uint8Array | null>(null);
  const fallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { setActiveChatRoomId } = useChatUIStore();
  const insets = useSafeAreaInsets();

  // Keyboard listeners (helps older Android devices where KeyboardAvoidingView is unreliable)
  useEffect(() => {
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvt, e => {
      setKbHeight(e.endCoordinates?.height || 0);
      // Auto-scroll when keyboard opens
      setTimeout(() => scrollViewRef.current?.scrollToEnd({ animated: true }), 60);
    });
    const hideSub = Keyboard.addListener(hideEvt, () => setKbHeight(0));
    return () => { showSub.remove(); hideSub.remove(); };
  }, []);

  // Track active room for notifications & mark read
  useEffect(() => {
    if (!user?.uid || !ownerUid) return;
    const roomId = chatRoomId(user.uid, ownerUid);
    setActiveChatRoomId(roomId);
    (async () => { try { await updateDoc(doc(db, 'chats', roomId), { [`lastRead.${user.uid}`]: serverTimestamp() }); } catch {} })();
    return () => setActiveChatRoomId(null);
  }, [user?.uid, ownerUid]);

  // Fetch owner phone once
  useEffect(() => {
    if (!ownerUid) return;
    (async () => {
      try {
        const snap = await getDoc(doc(db, 'users', ownerUid));
        if (snap.exists()) {
          const data: any = snap.data();
            setOwnerPhone(data.phoneNumber || data.phone || null);
        }
      } catch (e) { console.warn('[chat] owner phone fetch failed', e); }
    })();
  }, [ownerUid]);

  // Listen to room metadata (messageCount etc.)
  useEffect(() => {
    if (!user?.uid || !ownerUid) return;
    const roomId = chatRoomId(user.uid, ownerUid);
    const roomRef = doc(db, 'chats', roomId);
    const unsub = onSnapshot(roomRef, snap => {
      if (snap.exists()) {
        const data: any = snap.data();
  setRoomMeta({ messageCount: data.messageCount, readCounts: data.readCounts || {} });
      }
    });
    return () => unsub();
  }, [user?.uid, ownerUid]);

  // Setup E2E shared secret lazily
  useEffect(() => {
    if (!user?.uid || !ownerUid) return;
    let cancelled = false;
    (async () => {
      try {
        const myKeys = await getOrCreateKeyPair(user);
        // Real-time listener for peer key
        const peerRef = doc(db, 'users', ownerUid);
        const unsubPeer = onSnapshot(peerRef, snap => {
          if (cancelled) return;
          const theirKey = snap.data()?.chatPublicKey;
          if (theirKey && !sharedSecretRef.current) {
            try {
              const shared = deriveSharedSecret(theirKey, myKeys.secretKey);
              sharedSecretRef.current = shared;
              setSharedReady(true);
              (async () => {
                for (const m of pendingQueue) await actuallySend(m);
                setPendingQueue([]);
              })();
            } catch (e) {
              console.warn('[chat] derive failed', e);
            }
          }
        });
        // Fallback timeout (5s) -> insecure fallback if still not ready
  fallbackTimerRef.current = setTimeout(() => {
          if (!sharedSecretRef.current && !cancelled) {
            console.warn('[chat] peer key still absent after timeout; using insecure fallback');
            try {
              const seed = new TextEncoder().encode(`fallback:${[user.uid, ownerUid].sort().join(':')}`);
              // eslint-disable-next-line @typescript-eslint/no-var-requires
              const nacl = require('tweetnacl');
              const hash = nacl.hash(seed).subarray(0, 32);
              sharedSecretRef.current = hash;
              setInsecureFallback(true);
              setSharedReady(true);
              (async () => { for (const m of pendingQueue) await actuallySend(m); setPendingQueue([]); })();
            } catch (e) {
              console.warn('[chat] fallback secret creation failed', e);
            }
          }
  }, 5000);
  return () => { unsubPeer(); if (fallbackTimerRef.current) { clearTimeout(fallbackTimerRef.current); fallbackTimerRef.current = null; } };
      } catch (e) {
        console.warn('shared secret error', e);
      }
    })();
    return () => { cancelled = true; };
  }, [user?.uid, ownerUid]);

  // Firestore listener
  useEffect(() => {
  if (!user?.uid || !ownerUid) return;
  const roomId = chatRoomId(user.uid, ownerUid);
    const q = query(collection(db, 'chats', roomId, 'messages'), orderBy('createdAt', 'asc'));
    const unsub = onSnapshot(q, snap => {
      const coll: Array<{ id: string; data: EncMessageDoc }> = [];
      snap.forEach(d => {
        const data = d.data() as any;
        coll.push({ id: d.id, data: data as EncMessageDoc });
      });
      setEncMessages(coll);
      setLoading(false);
    });
    return () => unsub();
  }, [user?.uid, ownerUid]);

  // Derive display messages when encrypted docs or secret readiness changes
  useEffect(() => {
    if (!encMessages.length) { setMessages([]); setDecrypting(false); return; }
    const hasEncrypted = encMessages.some(m => m.data.ciphertext && m.data.nonce && !m.data.deleted);
    if (hasEncrypted && !sharedReady) setDecrypting(true);
  const derived: Message[] = encMessages.map(({ id, data }, idx) => {
      const ts = data.createdAt?.toDate?.() || new Date();
      let plain: string | null = null;
      if (data.deleted) {
        plain = 'Message deleted';
      } else {
      if (data.ciphertext && data.nonce && sharedSecretRef.current) {
        try {
          const dec = decryptMessage(data.nonce, data.ciphertext, sharedSecretRef.current);
          plain = dec || '[Decryption Failed]';
        } catch (e) {
          console.warn('[chat] decrypt error', e);
          plain = '[Decryption Error]';
        }
      } else if (data.ciphertext && data.nonce && !sharedSecretRef.current) {
        plain = '[Encrypted]';
      } else if (data.plainText) {
        plain = data.plainText;
      } else if (data.preview) {
        plain = data.preview;
      } else {
        plain = '[Encrypted]';
      }
      }
      return {
        id,
        text: plain,
        timestamp: ts,
        isOwn: data.sender === user?.uid,
        senderName: data.sender === user?.uid ? (userProfile?.displayName || 'You') : (ownerName || 'Owner'),
      } as Message;
    });
    // Compute statuses for own messages
    const peerUid = ownerUid;
    const peerReadCount = roomMeta?.readCounts?.[peerUid || ''] || 0;
    derived.forEach((m, i) => {
      if (!m.isOwn) return;
      // pending local pending handled separately
      // Determine delivered/read: read if peerReadCount >= i+1 (1-based index)
      if (peerReadCount >= i + 1) {
        m.status = 'read';
      } else {
        // If message has decrypted text and not read yet
        m.status = 'delivered';
      }
    });
  setMessages(derived);
  if (sharedReady) setDecrypting(false);
    setTimeout(() => scrollViewRef.current?.scrollToEnd({ animated: true }), 30);
  }, [encMessages, sharedReady, roomMeta?.readCounts]);

  useEffect(() => {
    // Scroll to bottom when messages change
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 100);
  }, [messages]);

  // Mark read: whenever messages or room messageCount change, set readCounts to latest messageCount
  useEffect(() => {
    if (!user?.uid || !ownerUid) return;
    if (!encMessages.length && !roomMeta?.messageCount) return;
    const roomId = chatRoomId(user.uid, ownerUid);
    (async () => {
      try {
        const mc = roomMeta?.messageCount ?? encMessages.length;
        await updateDoc(doc(db, 'chats', roomId), {
          [`lastRead.${user.uid}`]: serverTimestamp(),
          [`readCounts.${user.uid}`]: mc,
        });
      } catch {}
    })();
  }, [encMessages.length, roomMeta?.messageCount, user?.uid, ownerUid]);

  const actuallySend = async (plain: string, tempId?: string) => {
    if (!user?.uid || !ownerUid) return;
    const roomId = chatRoomId(user.uid, ownerUid);
    // Ensure room doc exists / update metadata
    const roomRef = doc(db, 'chats', roomId);
    try {
      const existing = await getDoc(roomRef);
      if (!existing.exists()) {
        await setDoc(roomRef, {
          participants: [user.uid, ownerUid],
          participantNames: {
            [user.uid]: userProfile?.displayName || 'You',
            [ownerUid]: ownerName || 'Owner'
          },
          createdAt: serverTimestamp(),
          itemName,
          qrId,
          messageCount: 0,
        }, { merge: true });
      }
    } catch (e) {
      console.warn('[chat] room init failed', e);
    }

    let nonce: string | undefined;
    let ciphertext: string | undefined;
    if (sharedSecretRef.current) {
      const enc = encryptMessage(plain, sharedSecretRef.current);
      nonce = enc.nonce;
      ciphertext = enc.ciphertext;
    }
  const msgRef = await addDoc(collection(db, 'chats', roomId, 'messages'), {
      nonce: nonce || null,
      ciphertext: ciphertext || null,
      sender: user.uid,
      senderName: userProfile?.displayName || 'You',
      createdAt: serverTimestamp(),
      version: 1,
      preview: plain.slice(0, 140),
      participants: [user.uid, ownerUid],
      roomId,
      itemName,
      qrId,
      plainText: ciphertext ? null : plain, // store plain text only if not encrypted
      deleted: false,
    });
    // Update room metadata for list view
    try {
      await updateDoc(roomRef, {
        lastMessagePreview: plain.slice(0, 140),
        lastMessageAt: serverTimestamp(),
  lastMessageSender: user.uid,
  lastMessageSenderName: userProfile?.displayName || 'You',
        itemName,
        qrId,
        messageCount: increment(1),
      });
    } catch (e) {
      console.warn('[chat] room metadata update failed', e);
    }
    // Remote push to peer (fire-and-forget)
    try {
      const peerUser = await getDoc(doc(db, 'users', ownerUid));
      const peerToken = peerUser.exists() ? (peerUser.data() as any).expoPushToken : null;
      if (peerToken) {
        if (!sendRemotePushFn) {
          try {
            const mod = await import('../utils/notifications');
            sendRemotePushFn = (mod as any).sendRemotePush || (mod as any)._reexports?.sendRemotePush;
          } catch (e) { console.warn('[chat] dynamic import notifications failed', e); }
        }
        if (sendRemotePushFn) {
          sendRemotePushFn(peerToken, {
            title: userProfile?.displayName || 'New message',
            body: plain.slice(0, 120),
            data: { roomId }
          });
        }
      }
    } catch (e) { console.warn('[chat] push send failed', e); }

    // Optimistic: bump local roomMeta
  setRoomMeta(m => ({ messageCount: (m?.messageCount || 0) + 1, readCounts: m?.readCounts }));
  // Remove local pending by tempId
  if (tempId) setLocalPending(p => p.filter(pm => pm.id !== tempId));
  };

  const sendMessage = async () => {
    if (!message.trim() || !user?.uid) return;
    const plain = message.trim();
    setMessage('');
    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    setLocalPending(p => [...p, { id: tempId, text: plain, createdAt: new Date() }]);
    if (!sharedReady || !sharedSecretRef.current) {
      setPendingQueue(q => [...q, plain]);
      return;
    }
    try {
      await actuallySend(plain, tempId);
    } catch (e) {
      setLocalPending(p => p.filter(pm => pm.id !== tempId));
      console.warn('send message failed', e);
      showAlert('Error', 'Failed to send message');
    }
  };
  const handleDeleteMessage = (id: string, currentText: string) => {
    if (!user?.uid || !ownerUid) return;
    showAlert('Delete message?', 'This will replace the text with "Message deleted". You can undo shortly.', [
      { text: 'Cancel' },
      { text: 'Delete', onPress: async () => {
        const roomId = chatRoomId(user.uid!, ownerUid!);
        const ref = doc(db, 'chats', roomId, 'messages', id);
        try {
          await updateDoc(ref, { deleted: true, deletedAt: serverTimestamp(), deletedBy: user.uid, preview: 'Message deleted' });
          push({ text: 'Message deleted', type: 'info', duration: 3500 });
        } catch (e) { console.warn('soft delete failed', e); }
      }}
    ]);
  };

  const statusIcon = (status?: string) => {
    if (!status) return null;
    const color = status === 'read' ? '#2563EB' : '#9CA3AF';
    const name = status === 'pending' ? 'time-outline' : status === 'sent' ? 'checkmark-outline' : status === 'delivered' ? 'checkmark-done-outline' : 'checkmark-done';
    return <Ionicons name={name as any} size={14} color={color} />;
  };

  const MessageBubble = ({ msg }: { msg: Message }) => (
    <View className={`mb-4 ${msg.isOwn ? 'items-end' : 'items-start'}`}>
      <TouchableOpacity
        activeOpacity={0.75}
        delayLongPress={400}
        onLongPress={() => { if (msg.isOwn) handleDeleteMessage(msg.id, msg.text); }}
        className={`max-w-[80%] px-4 py-3 rounded-2xl ${
          msg.isOwn
            ? 'bg-orange-500 rounded-br-md'
            : 'bg-white border border-gray-200 rounded-bl-md'
        }`}
      >
  <Text className={`${msg.isOwn ? 'text-white' : 'text-gray-900'} ${msg.text==='Message deleted' ? 'italic opacity-60' : ''}`}>{msg.text}</Text>
      </TouchableOpacity>
      <View className="flex-row items-center mt-1 px-2 space-x-1">
        <Text className="text-xs text-gray-400">{msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text>
        {msg.isOwn && statusIcon(msg.status)}
      </View>
    </View>
  );

  const PendingBubble = ({ pm }: { pm: { id: string; text: string; createdAt: Date } }) => (
    <View className="mb-4 items-end opacity-70">
      <View className="max-w-[80%] px-4 py-3 rounded-2xl bg-orange-400 rounded-br-md">
        <Text className="text-white">{pm.text}</Text>
      </View>
      <View className="flex-row items-center mt-1 px-2 space-x-1">
        <Text className="text-xs text-gray-400">{pm.createdAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text>
        {statusIcon('pending')}
      </View>
    </View>
  );

  return (
    <View className="flex-1 bg-gray-50">
      <StatusBar barStyle="dark-content" backgroundColor="#F9FAFB" />
      
      {/* Header */}
      <View className="bg-white px-4 pt-12 pb-4 border-b border-gray-100">
        <View className="flex-row items-center">
          <TouchableOpacity 
            onPress={() => {
              // Safe back: if no stack history, go to Main
              // @ts-ignore
              if ((navigation as any).canGoBack && (navigation as any).canGoBack()) {
                navigation.goBack();
              } else {
                // @ts-ignore
                (navigation as any).navigate?.('Main');
              }
            }}
            className="w-10 h-10 rounded-full bg-gray-100 items-center justify-center mr-4"
          >
            <Ionicons name="arrow-back" size={20} color="#4B5563" />
          </TouchableOpacity>
          
          <View className="flex-1">
            <Text className="font-bold text-gray-900 text-lg">{ownerName}</Text>
            <Text className="text-sm text-gray-500">Found: {itemName}</Text>
          </View>

          <TouchableOpacity
            className="w-10 h-10 rounded-full bg-green-100 items-center justify-center ml-2"
            onPress={() => {
              if (!ownerPhone) { push({ type: 'info', text: 'No phone number' }); return; }
              const cleaned = ownerPhone.replace(/[^+\d]/g, '');
              const telUrl = `tel:${cleaned}`;
              Linking.openURL(telUrl).catch(() => push({ type: 'error', text: 'Dialer unavailable' }));
            }}
          >
            <Ionicons name="call" size={20} color="#10B981" />
          </TouchableOpacity>

          <TouchableOpacity
            className="w-10 h-10 rounded-full bg-green-50 items-center justify-center ml-2"
            onPress={async () => {
              if (!ownerPhone) { push({ type: 'info', text: 'No WhatsApp number' }); return; }
              const digits = ownerPhone.replace(/[^\d]/g, ''); // remove plus for wa deep link
              if (!digits) { push({ type: 'info', text: 'Invalid number' }); return; }
              const waDeep = `whatsapp://send?phone=${digits}`;
              const waWeb = `https://wa.me/${digits}`;
              try {
                const can = await Linking.canOpenURL(waDeep);
                if (can) await Linking.openURL(waDeep); else await Linking.openURL(waWeb);
              } catch (e) { push({ type: 'error', text: 'Cannot open WhatsApp' }); }
            }}
          >
            <Ionicons name="logo-whatsapp" size={20} color="#059669" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Messages */}
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top + 56 : 0}
        // Fallback style for devices where KAV doesn't shift input (older Android only)
        style={Platform.OS === 'android' ? { marginBottom: kbHeight ? Math.max(0, kbHeight - (insets.bottom || 0) + EXTRA_KB_OFFSET) : 0 } : undefined}
      >
        <ScrollView
          ref={scrollViewRef}
          className="flex-1 px-4 pt-4"
          showsVerticalScrollIndicator={false}
        >
          {/* Spacer to ensure last messages aren't hidden behind elevated input */}
          {kbHeight > 0 && (
            <View style={{ height: 4 }} />
          )}
          {/* Item Info */}
          <View className="bg-blue-50 border border-blue-200 rounded-2xl p-4 mb-6">
            <View className="flex-row items-center mb-2">
              <View className="w-10 h-10 bg-blue-100 rounded-lg items-center justify-center mr-3">
                <Ionicons name="cube" size={20} color="#3B82F6" />
              </View>
              <View className="flex-1">
                <Text className="font-semibold text-blue-900">{itemName}</Text>
                <Text className="text-sm text-blue-600">QR ID: {qrId}</Text>
              </View>
            </View>
            <Text className="text-sm text-blue-700">
              This conversation is about returning this lost item. Please coordinate pickup details.
            </Text>
          </View>

          {/* Messages List */}
          {!sharedReady && (
            <Text className="text-center text-orange-500 text-xs mb-2">Establishing secure channel... {ownerUid ? '' : '(waiting for owner id)'} </Text>
          )}
          {sharedReady && insecureFallback && (
            <Text className="text-center text-red-500 text-[10px] mb-2">Using insecure fallback encryption until peer key appears.</Text>
          )}
          {(loading || decrypting) ? (
            <View className="mt-6 items-center">
              <ActivityIndicator color="#F97316" />
              <Text className="text-xs text-gray-400 mt-2">{loading ? 'Loading conversation...' : 'Decrypting secure messages...'}</Text>
            </View>
          ) : messages.length === 0 ? (
            <Text className="text-center text-gray-400 mt-4">No messages yet. Say hello!</Text>
          ) : (
            <>
              {messages.map(msg => <MessageBubble key={msg.id} msg={msg} />)}
              {localPending.map(pm => <PendingBubble key={pm.id} pm={pm} />)}
            </>
          )}
        </ScrollView>

        {/* Message Input */}
        <View
          className="bg-white px-4 pt-2 pb-3 border-t border-gray-100"
          style={{ paddingBottom: Math.max(16, (insets.bottom || 0) + (kbHeight ? (needsExtraLift ? 12 : 4) : 0)) }}
        >
          <View className="flex-row items-center space-x-3">
            <TouchableOpacity className="w-10 h-10 bg-gray-100 rounded-full items-center justify-center">
              <Ionicons name="camera" size={20} color="#6B7280" />
            </TouchableOpacity>
            
            <View className="flex-1 bg-gray-100 rounded-2xl px-4 py-3">
              <TextInput
                value={message}
                onChangeText={setMessage}
                placeholder="Type a message..."
                placeholderTextColor="#9CA3AF"
                multiline
                maxLength={500}
                onContentSizeChange={e => {
                  const h = e.nativeEvent.contentSize.height;
                  // Clamp height between 40 and 120 for usability
                  setInputHeight(prev => {
                    const next = Math.min(120, Math.max(48, h + 8));
                    return next === prev ? prev : next;
                  });
                }}
                style={{ height: inputHeight }}
                textAlignVertical="top"
                className="text-gray-900"
              />
            </View>

            <TouchableOpacity 
              onPress={sendMessage}
              className={`w-10 h-10 rounded-full items-center justify-center ${
                message.trim() ? 'bg-orange-500' : 'bg-gray-200'
              }`}
              disabled={!message.trim()}
            >
              <Ionicons 
                name={sharedReady ? 'send' : 'lock-open'} 
                size={18} 
                color={message.trim() ? 'white' : '#9CA3AF'} 
              />
            </TouchableOpacity>
          </View>
          {!sharedReady && pendingQueue.length > 0 && (
            <Text className="text-[10px] text-center text-orange-500 mt-2">Queued {pendingQueue.length} message{pendingQueue.length>1?'s':''} — sending when secure channel is ready…</Text>
          )}
        </View>
      <AlertComponent />
      </KeyboardAvoidingView>
    </View>
  );
}
