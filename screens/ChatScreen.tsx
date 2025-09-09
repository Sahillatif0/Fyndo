import React, { useState, useRef, useEffect, useMemo, useCallback, memo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StatusBar,
  Platform,
  ActivityIndicator,
  Keyboard,
  Linking,
  Image,
  KeyboardAvoidingView
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { ChatHeader } from '../components/chat/ChatHeader';
import { MessageBubble as MessageBubbleCmp } from '../components/chat/MessageBubble';
import { PendingBubble as PendingBubbleCmp } from '../components/chat/PendingBubble';
import { InputBar } from '../components/chat/InputBar';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useAuthStore, useChatUIStore } from '../store';
import { db } from '../config/firebase';
import { collection, addDoc, serverTimestamp, onSnapshot, query, orderBy, setDoc, doc, getDoc, updateDoc, increment } from 'firebase/firestore';
// sendRemotePush will be loaded lazily to avoid undefined if bundler cached old module
let sendRemotePushFn: undefined | ((token: string, p: { title?: string; body?: string; data?: any }) => Promise<void>);
import { chatRoomId, deriveSharedSecret, encryptMessage, decryptMessage } from '../utils/crypto';
import { getOrCreateKeyPair } from '../utils/chatKeys';
import { useCustomAlert } from '../components/CustomAlert';
import { useToasts } from '../components/Toast';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';

type ItemRef = { itemId?: string; itemName?: string; ownerUid?: string; qrId?: string; image?: string | null };
interface Message {
  id: string;
  text: string; // displayed plain text
  timestamp: Date;
  isOwn: boolean;
  senderName: string;
  status?: 'pending' | 'sent' | 'delivered' | 'read';
  itemRef?: ItemRef;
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
  clientTempId?: string; // set by client to correlate with local pending
}

export default function ChatScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const scrollViewRef = useRef<ScrollView>(null);
  const { user, userProfile } = useAuthStore();
  const { showAlert, AlertComponent } = useCustomAlert();
  const { push } = useToasts();
  
  // Get item info from navigation params
  const { itemName, ownerName, qrId, ownerUid, itemId, stickerId } = route.params as Partial<{
    itemName: string;
    ownerName: string;
    qrId: string;
    ownerUid: string; // uid of item owner
    itemId: string;
    stickerId: string;
  }>;
  const effectiveItemId = itemId || stickerId;
  const [resolvedItemId, setResolvedItemId] = useState<string | null>(effectiveItemId || null);
  const [itemDetails, setItemDetails] = useState<any | null>(null);
  const [itemBoxOpen, setItemBoxOpen] = useState(true);

  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [encMessages, setEncMessages] = useState<Array<{ id: string; data: EncMessageDoc }>>([]);
  const [loading, setLoading] = useState(true);
  const [sharedReady, setSharedReady] = useState(false);
  const [pendingQueue, setPendingQueue] = useState<Array<{ text: string; tempId: string; itemRef?: { id?: string | null; name?: string | null; qrId?: string | null; ownerUid?: string | null; image?: string | null } }>>([]);
  const [insecureFallback, setInsecureFallback] = useState(false); // true if we used a deterministic insecure secret
  const [roomMeta, setRoomMeta] = useState<{ messageCount?: number; readCounts?: Record<string, number> } | null>(null);
  const [decrypting, setDecrypting] = useState(false);
  // Locally hidden messages (for me only), persisted per-room
  const [hiddenLocalMsgs, setHiddenLocalMsgs] = useState<Record<string, 1>>({});
  const [localPending, setLocalPending] = useState<Array<{ id: string; text: string; createdAt: Date }>>([]);
  const [inputHeight, setInputHeight] = useState(56); // dynamic message input height (raised baseline)
  const [kbHeight, setKbHeight] = useState(0); // fallback keyboard height for older Android devices
  const [ownerPhone, setOwnerPhone] = useState<string | null>(null);
  const [ownerAvatar, setOwnerAvatar] = useState<string | null>(null);
  const [ownerDisplayName, setOwnerDisplayName] = useState<string | null>(ownerName || null);
  const [headerHeight, setHeaderHeight] = useState<number>(0);
  const [attachedItem, setAttachedItem] = useState<{ id?: string | null; name?: string | null; qrId?: string | null; image?: string | null } | null>(null);
  const [autoAttachSuppressed, setAutoAttachSuppressed] = useState(false);
  const [showAttachList, setShowAttachList] = useState(false);
  const [attachLoading, setAttachLoading] = useState(false);
  const [ownerLostItems, setOwnerLostItems] = useState<Array<{ id: string; name: string; qrId?: string; image?: string | null }>>([]);
  // Resolve stable peer uid from route or item
  const peerUid = useMemo(() => ownerUid || (itemDetails as any)?.uid || null, [ownerUid, (itemDetails as any)?.uid]);
  const hiddenKey = useMemo(() => (user?.uid && peerUid ? `hiddenMsgs:${user.uid}:${peerUid}` : null), [user?.uid, peerUid]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!hiddenKey) { setHiddenLocalMsgs({}); return; }
      try {
        const raw = await AsyncStorage.getItem(hiddenKey);
        if (cancelled) return;
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') setHiddenLocalMsgs(parsed);
          else setHiddenLocalMsgs({});
        } else {
          setHiddenLocalMsgs({});
        }
      } catch {
        setHiddenLocalMsgs({});
      }
    })();
    return () => { cancelled = true; };
  }, [hiddenKey]);

  useEffect(() => {
    (async () => {
      if (!hiddenKey) return;
      try {
        const hasAny = Object.keys(hiddenLocalMsgs || {}).length > 0;
        if (hasAny) await AsyncStorage.setItem(hiddenKey, JSON.stringify(hiddenLocalMsgs));
        else await AsyncStorage.removeItem(hiddenKey);
      } catch {}
    })();
  }, [hiddenKey, hiddenLocalMsgs]);
  // Provide extra lift only for older Android versions where KAV is unreliable
  const needsExtraLift = Platform.OS === 'android' && (typeof Platform.Version === 'number' ? Platform.Version < 30 : true);
  const sharedSecretRef = useRef<Uint8Array | null>(null);
  const fallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Cache decrypted strings to avoid repeated decryption on each render
  const decryptCacheRef = useRef<Map<string, string>>(new Map());
  const { setActiveChatRoomId } = useChatUIStore();
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === 'web';
  // Current user is the owner if their uid matches route ownerUid
  const isOwner = useMemo(() => !!(user?.uid && ownerUid && user.uid === ownerUid), [user?.uid, ownerUid]);
  // We'll use a standard ScrollView and rely on KeyboardAvoidingView for iOS; legacy Android uses kbHeight fallback.
  // Debug: log platform/version and our legacy-device flag
  useEffect(() => {
    try {
      console.log('[Chat][Platform]', {
        os: Platform.OS,
        version: Platform.Version,
        needsExtraLift,
      });
    } catch {}
  }, []);
  // Heuristic: some legacy Androids report zero bottom inset; add a menu bar guess
  const menuBarGuess = useMemo(() => (needsExtraLift && (insets.bottom || 0) < 8 ? 48 : 0), [needsExtraLift, insets.bottom]);
  const scrollContentStyle = useMemo(() => ({
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8 + (needsExtraLift ? menuBarGuess : 0),
  }), [needsExtraLift, menuBarGuess]);
  // Cross-platform reliable scroll to bottom
  const scrollToBottom = useCallback((animated = true) => {
    const sv: any = scrollViewRef.current;
    if (!sv) return;
    try {
      if (Platform.OS === 'web') sv.scrollTo?.({ y: 999999, animated });
      else sv.scrollToEnd?.({ animated });
    } catch {
      sv.scrollTo?.({ y: 999999, animated });
    }
  }, []);

  // Keyboard listeners only for older Android where built-ins are unreliable
  useEffect(() => {
    if (!needsExtraLift) return;
    const showEvt = 'keyboardDidShow';
    const hideEvt = 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvt, e => {
      setKbHeight(e.endCoordinates?.height || 0);
      setTimeout(() => scrollToBottom(true), 60);
    });
    const hideSub = Keyboard.addListener(hideEvt, () => setKbHeight(0));
    return () => { showSub.remove(); hideSub.remove(); };
  }, [needsExtraLift]);

  // Track active room for notifications & mark read
  useEffect(() => {
    if (!user?.uid || !peerUid) return;
    const roomId = chatRoomId(user.uid, peerUid);
    setActiveChatRoomId(roomId);
    (async () => { try { await updateDoc(doc(db, 'chats', roomId), { [`lastRead.${user.uid}`]: serverTimestamp() }); } catch {} })();
    return () => setActiveChatRoomId(null);
  }, [user?.uid, peerUid]);

  // Fetch owner phone & avatar once
  useEffect(() => {
    if (!peerUid) return;
    (async () => {
      try {
        const snap = await getDoc(doc(db, 'users', peerUid));
        if (snap.exists()) {
          const data: any = snap.data();
          setOwnerPhone(data.phoneNumber || data.phone || null);
          setOwnerAvatar(data.photoURL || data.photoData || null);
          const dn = data.displayName || data.name || null;
          if (dn) setOwnerDisplayName(dn);
          // Also update room participant name so lists don't show generic 'Owner'
          if (user?.uid && dn) {
            try {
              const roomId = chatRoomId(user.uid, peerUid);
              await updateDoc(doc(db, 'chats', roomId), { [`participantNames.${peerUid}`]: dn });
            } catch {}
          }
        }
      } catch (e) { console.warn('[chat] owner phone fetch failed', e); }
    })();
  }, [peerUid]);

  const loadOwnerLostItems = useCallback(async () => {
    if (!peerUid) return;
    setAttachLoading(true);
    try {
      const { getDocs, where, limit } = await import('firebase/firestore');
      const byLost = query(collection(db, 'items'), where('uid', '==', peerUid), where('isLost', '==', true), limit(20));
      const snap1 = await getDocs(byLost);
      let arr: Array<{ id: string; name: string; qrId?: string; image?: string | null }> = [];
      snap1.forEach(docSnap => { const d: any = docSnap.data(); arr.push({ id: docSnap.id, name: d.itemName || 'Item', qrId: d.qrId || d.qrCode, image: Array.isArray(d.images) && d.images.length ? d.images[0] : null }); });
      if (arr.length === 0) {
        const byUid = query(collection(db, 'items'), where('uid', '==', peerUid), limit(50));
        const snap2 = await getDocs(byUid);
        snap2.forEach(docSnap => { const d: any = docSnap.data(); if (d.isLost || d.lostDate) arr.push({ id: docSnap.id, name: d.itemName || 'Item', qrId: d.qrId || d.qrCode, image: Array.isArray(d.images) && d.images.length ? d.images[0] : null }); });
      }
      setOwnerLostItems(arr);
    } catch (e) {
      console.warn('[chat] loadOwnerLostItems failed', e);
      setOwnerLostItems([]);
    } finally {
      setAttachLoading(false);
    }
  }, [peerUid]);

  // Fetch item details if we have id
  useEffect(() => {
    if (!effectiveItemId) return;
    let cancelled = false;
    (async () => {
      try {
        const s = await getDoc(doc(db, 'items', effectiveItemId));
        if (s.exists() && !cancelled) {
          const d: any = s.data();
          setItemDetails({
            id: s.id,
            name: d.itemName,
            description: d.itemDescription,
            category: d.category,
            isLost: !!d.isLost,
            images: Array.isArray(d.images) ? d.images : [],
            uid: d.uid,
          });
          setResolvedItemId(s.id);
    // Owner-only auto-attach when we have concrete id and name, unless user suppressed
    if (isOwner && !autoAttachSuppressed && !attachedItem) {
            const firstImg = Array.isArray(d.images) && d.images.length ? d.images[0] : null;
            setAttachedItem({ id: s.id, name: d.itemName || itemName || 'Item', qrId: d.qrId || d.qrCode || qrId || null, image: firstImg });
          }
        }
      } catch (e) { console.warn('[chat] item fetch failed', e); }
    })();
    return () => { cancelled = true; };
  }, [effectiveItemId, autoAttachSuppressed, attachedItem, isOwner]);

  // If only qrId is provided, try to resolve item id by qrId
  useEffect(() => {
    if (resolvedItemId || !qrId) return;
    let cancelled = false;
    (async () => {
      try {
        const { getDocs, where } = await import('firebase/firestore');
        const q = query(collection(db, 'items'), where('qrId', '==', qrId));
        const snap = await getDocs(q);
        if (!cancelled) {
          snap.forEach(docSnap => {
            setResolvedItemId(docSnap.id);
            const d: any = docSnap.data();
            setItemDetails((prev: any) => prev || ({
              id: docSnap.id,
              name: d.itemName,
              description: d.itemDescription,
              category: d.category,
              isLost: !!d.isLost,
              images: Array.isArray(d.images) ? d.images : [],
              uid: d.uid,
            }));
            // Owner-only auto-attach from qr resolution
            if (isOwner && !autoAttachSuppressed && !attachedItem) {
              const firstImg = Array.isArray(d.images) && d.images.length ? d.images[0] : null;
              setAttachedItem({ id: docSnap.id, name: d.itemName || itemName || 'Item', qrId: d.qrId || d.qrCode || qrId || null, image: firstImg });
            }
          });
        }
      } catch (e) { console.warn('[chat] resolve by qrId failed', e); }
    })();
    return () => { cancelled = true; };
  }, [qrId, resolvedItemId, autoAttachSuppressed, attachedItem, isOwner]);

  // Initial auto-attach from route params on first mount (owner only)
  useEffect(() => {
    if (attachedItem) return;
    if (isOwner && (itemName || qrId || effectiveItemId || resolvedItemId)) {
      const firstImg = Array.isArray(itemDetails?.images) && (itemDetails as any).images.length ? (itemDetails as any).images[0] : null;
      setAttachedItem({ id: resolvedItemId || effectiveItemId || null, name: itemName || itemDetails?.name || 'Item', qrId: qrId || null, image: firstImg });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Build a list of items that the owner (ownerUid) has attached so far in this chat
  const ownerAttachedItems = useMemo(() => {
    const map = new Map<string, { id: string; name: string; qrId?: string; image?: string | null; lastAt: number }>();
    for (const { data } of encMessages) {
      if (!data || (data as any).deleted) continue;
      const ir: any = (data as any).itemRef;
      if (!ir || !ir.itemId) continue;
      if (data.sender !== ownerUid) continue; // only items attached by the owner
      const key = String(ir.itemId);
      const name = ir.itemName || 'Item';
      const img = ir.image || null;
      const ts = data.createdAt?.toDate?.()?.getTime?.() || 0;
      const prev = map.get(key);
      if (!prev || ts > prev.lastAt) map.set(key, { id: ir.itemId, name, qrId: ir.qrId, image: img, lastAt: ts });
    }
    return Array.from(map.values()).sort((a, b) => b.lastAt - a.lastAt).map(({ lastAt, ...rest }) => rest);
  }, [encMessages, ownerUid]);

  // Resolve item on demand and navigate
  const handleViewItem = useCallback(async () => {
    // Fast path: navigate immediately with whatever we have; destination will resolve by qrId if needed
    if (resolvedItemId || effectiveItemId || qrId) {
      (navigation as any).navigate('ItemPublic', { itemId: resolvedItemId || effectiveItemId, qrId: qrId || undefined });
    }
    // Also attempt to resolve in background to improve subsequent views
    try {
      const { getDocs, where, limit } = await import('firebase/firestore');
      // Try by qrId if it looks valid (avoid placeholder like 'QR')
      if (qrId && qrId.length > 2 && qrId !== 'QR') {
        const q1 = query(collection(db, 'items'), where('qrId', '==', qrId), limit(1));
        const s1 = await getDocs(q1);
        if (!s1.empty) {
          const d = s1.docs[0];
          setResolvedItemId(d.id);
          const data: any = d.data();
          setItemDetails((prev: any) => prev || ({
            id: d.id,
            name: data.itemName,
            description: data.itemDescription,
            category: data.category,
            isLost: !!data.isLost,
            images: Array.isArray(data.images) ? data.images : [],
          }));
          setAttachedItem(prev => prev || { id: d.id, name: data.itemName || itemName || 'Item', qrId: data.qrId || data.qrCode || qrId || null });
          return; // navigation already initiated
        }
      }
      // Fallback: search by owner and optional name
      if (ownerUid) {
        if (itemName) {
          const q2 = query(collection(db, 'items'), where('uid', '==', ownerUid), where('itemName', '==', itemName), limit(1));
          const s2 = await getDocs(q2);
          if (!s2.empty) {
            const d = s2.docs[0];
            setResolvedItemId(d.id);
            const data: any = d.data();
            setAttachedItem(prev => prev || { id: d.id, name: data.itemName || itemName || 'Item', qrId: data.qrId || data.qrCode || qrId || null });
            return;
          }
        }
        // As a last resort, take the first item under this owner
        const q3 = query(collection(db, 'items'), where('uid', '==', ownerUid), limit(1));
        const s3 = await getDocs(q3);
        if (!s3.empty) {
          const d = s3.docs[0];
          setResolvedItemId(d.id);
          const data: any = d.data();
          setAttachedItem(prev => prev || { id: d.id, name: data.itemName || itemName || 'Item', qrId: data.qrId || data.qrCode || qrId || null });
          return;
        }
      }
      if (!resolvedItemId && !effectiveItemId && !qrId) push({ type: 'info', text: 'Item not found' });
    } catch (e) {
      console.warn('[chat] handleViewItem failed', e);
      push({ type: 'error', text: 'Unable to open item' });
    }
  }, [resolvedItemId, effectiveItemId, navigation, qrId, ownerUid, itemName]);

  // Listen to room metadata (messageCount etc.)
  useEffect(() => {
    if (!user?.uid || !peerUid) return;
    const roomId = chatRoomId(user.uid, peerUid);
    const roomRef = doc(db, 'chats', roomId);
    const unsub = onSnapshot(roomRef, snap => {
      if (snap.exists()) {
        const data: any = snap.data();
  setRoomMeta({ messageCount: data.messageCount, readCounts: data.readCounts || {} });
      }
    });
    return () => unsub();
  }, [user?.uid, peerUid]);

  // Setup E2E shared secret lazily
  useEffect(() => {
    if (!user?.uid || !peerUid) return;
    let cancelled = false;
    (async () => {
      try {
        const myKeys = await getOrCreateKeyPair(user);
        // Real-time listener for peer key
        const peerRef = doc(db, 'users', peerUid);
        const unsubPeer = onSnapshot(peerRef, snap => {
          if (cancelled) return;
          const theirKey = snap.data()?.chatPublicKey;
          if (theirKey && !sharedSecretRef.current) {
            try {
              const shared = deriveSharedSecret(theirKey, myKeys.secretKey);
              sharedSecretRef.current = shared;
              setSharedReady(true);
              (async () => {
                for (const p of pendingQueue) await actuallySend(p.text, p.tempId, p.itemRef);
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
              const seed = new TextEncoder().encode(`fallback:${[user.uid, peerUid].sort().join(':')}`);
              // eslint-disable-next-line @typescript-eslint/no-var-requires
              const nacl = require('tweetnacl');
              const hash = nacl.hash(seed).subarray(0, 32);
              sharedSecretRef.current = hash;
              setInsecureFallback(true);
              setSharedReady(true);
              (async () => {
                for (const p of pendingQueue) await actuallySend(p.text, p.tempId, p.itemRef);
                setPendingQueue([]);
              })();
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
  }, [user?.uid, peerUid]);

  // Firestore listener
  useEffect(() => {
    if (!user?.uid || !peerUid) return;
    const roomId = chatRoomId(user.uid, peerUid);
    const q = query(collection(db, 'chats', roomId, 'messages'), orderBy('createdAt', 'asc'));
    const unsub = onSnapshot(q, snap => {
      const coll: Array<{ id: string; data: EncMessageDoc }> = [];
      snap.forEach(d => {
        const data = d.data() as any;
        coll.push({ id: d.id, data: data as EncMessageDoc });
      });
      setEncMessages(coll);
      // Prune local pending if the server message with matching clientTempId arrived
      try {
        const arrived = new Set(coll.map(m => m.data.clientTempId).filter(Boolean) as string[]);
        if (arrived.size) {
          setLocalPending(prev => prev.filter(pm => !arrived.has(pm.id)));
        }
      } catch {}
      setLoading(false);
    });
    return () => unsub();
  }, [user?.uid, peerUid]);

  // Derive display messages when encrypted docs or secret readiness changes
  useEffect(() => {
    if (!encMessages.length) { setMessages([]); setDecrypting(false); return; }
    const hasEncrypted = encMessages.some(m => m.data.ciphertext && m.data.nonce && !m.data.deleted);
    if (hasEncrypted && !sharedReady) setDecrypting(true);
    const derived = encMessages.map(({ id, data }, idx) => {
      const ts = data.createdAt?.toDate?.() || new Date();
      let plain: string | null = null;
      if (data.deleted) {
        plain = 'Message deleted';
      } else if (data.ciphertext && data.nonce && sharedSecretRef.current) {
        try {
          const cacheKey = `${id}:${data.nonce}:${data.ciphertext}`;
          const cached = decryptCacheRef.current.get(cacheKey);
          if (cached !== undefined) {
            plain = cached;
          } else {
            const dec = decryptMessage(data.nonce, data.ciphertext, sharedSecretRef.current);
            plain = dec || '[Decryption Failed]';
            decryptCacheRef.current.set(cacheKey, plain);
          }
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
      const base = {
        id,
        text: plain,
        timestamp: ts,
        isOwn: data.sender === user?.uid,
        senderName: data.sender === user?.uid ? (userProfile?.displayName || 'You') : (ownerDisplayName || ownerName || 'Owner'),
        itemRef: (data as any).itemRef || undefined,
      } as Message;
      // Apply per-user hide (delete for me) for any message id in hidden list
      if (hiddenLocalMsgs[id]) return null;
      return base;
    }).filter((m): m is Message => !!m);
    // Compute statuses for own messages
    const peerReadCount = roomMeta?.readCounts?.[peerUid || ''] || 0;
    derived.forEach((m, i) => {
      if (!m.isOwn) return;
      if (peerReadCount >= i + 1) {
        m.status = 'read';
      } else {
        m.status = 'delivered';
      }
    });
    setMessages(derived);
    if (sharedReady) setDecrypting(false);
  }, [encMessages, sharedReady, roomMeta?.readCounts, peerUid, ownerDisplayName, ownerName, hiddenLocalMsgs]);
  // We rely on onContentSizeChange and keyboard listeners to drive scrolling to bottom to reduce layout thrash

  // Mark read: whenever messages or room messageCount change, set readCounts to latest messageCount
  useEffect(() => {
    if (!user?.uid || !peerUid) return;
    if (!encMessages.length && !roomMeta?.messageCount) return;
    const roomId = chatRoomId(user.uid, peerUid);
    (async () => {
      try {
        const mc = roomMeta?.messageCount ?? encMessages.length;
        await updateDoc(doc(db, 'chats', roomId), {
          [`lastRead.${user.uid}`]: serverTimestamp(),
          [`readCounts.${user.uid}`]: mc,
        });
      } catch {}
    })();
  }, [encMessages.length, roomMeta?.messageCount, user?.uid, peerUid]);

  const actuallySend = async (
    plain: string,
    tempId?: string,
    itemRefSnap?: { id?: string | null; name?: string | null; qrId?: string | null; ownerUid?: string | null; image?: string | null }
  ) => {
    if (!user?.uid || !peerUid) return;
    const roomId = chatRoomId(user.uid, peerUid);
    // Ensure room doc exists / update metadata
    const roomRef = doc(db, 'chats', roomId);
    try {
      const existing = await getDoc(roomRef);
      if (!existing.exists()) {
        // Resolve a better peer name if available
  let peerName = ownerDisplayName || ownerName || 'Owner';
        try {
          const p = await getDoc(doc(db, 'users', peerUid));
          if (p.exists()) {
            const pdata: any = p.data();
            peerName = pdata.displayName || pdata.name || peerName;
          }
        } catch {}
        await setDoc(roomRef, {
          participants: [user.uid, peerUid],
          participantNames: {
            [user.uid]: userProfile?.displayName || 'You',
            [peerUid]: peerName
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
  participants: [user.uid, peerUid],
      roomId,
      // Keep legacy fields for compatibility
      itemName,
      qrId,
      // New structured attachment metadata for private chat
      itemRef: itemRefSnap ? {
        itemId: itemRefSnap.id || resolvedItemId || effectiveItemId || null,
        itemName: itemRefSnap.name || itemName || null,
        ownerUid: (itemRefSnap.ownerUid as any) ?? ownerUid ?? ((itemDetails as any)?.uid ?? null),
        qrId: itemRefSnap.qrId || qrId || null,
        image: (itemRefSnap.image as any) ?? (Array.isArray((itemDetails as any)?.images) && (itemDetails as any).images.length ? (itemDetails as any).images[0] : null)
      } : null,
      plainText: ciphertext ? null : plain, // store plain text only if not encrypted
      deleted: false,
      clientTempId: tempId || null,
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
        itemRef: itemRefSnap ? {
          itemId: itemRefSnap.id || resolvedItemId || effectiveItemId || null,
          itemName: itemRefSnap.name || itemName || null,
          ownerUid: (itemRefSnap.ownerUid as any) ?? ownerUid ?? ((itemDetails as any)?.uid ?? null),
          qrId: itemRefSnap.qrId || qrId || null,
          image: (itemRefSnap.image as any) ?? (Array.isArray((itemDetails as any)?.images) && (itemDetails as any).images.length ? (itemDetails as any).images[0] : null)
        } : null,
        messageCount: increment(1),
      });
    } catch (e) {
      console.warn('[chat] room metadata update failed', e);
    }
    // Remote push to peer (fire-and-forget)
    try {
  const peerUser = await getDoc(doc(db, 'users', peerUid));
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
    // Snapshot the attachment so it's stable even if user toggles quickly
    const attSnap = attachedItem ? {
      id: attachedItem.id || resolvedItemId || effectiveItemId || null,
      name: attachedItem.name || itemName || null,
      qrId: attachedItem.qrId || qrId || null,
      ownerUid: ownerUid || (itemDetails as any)?.uid || null,
      // Prefer the image from the selected attached item; fallback to current item details if available
      image: (attachedItem.image as any) ?? (Array.isArray((itemDetails as any)?.images) && (itemDetails as any).images.length ? ((itemDetails as any).images[0]) : null)
    } : undefined;
    const clearAttachmentAfter = !!attSnap;
    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    setLocalPending(p => [...p, { id: tempId, text: plain, createdAt: new Date() }]);
    if (!sharedReady || !sharedSecretRef.current) {
      setPendingQueue(q => [...q, { text: plain, tempId, itemRef: attSnap }]);
      return;
    }
    try {
      await actuallySend(plain, tempId, attSnap);
      if (clearAttachmentAfter) setAttachedItem(null);
    } catch (e) {
      setLocalPending(p => p.filter(pm => pm.id !== tempId));
      console.warn('send message failed', e);
      showAlert('Error', 'Failed to send message');
    }
  };
  const handleDeleteMessage = (id: string, currentText: string) => {
    if (!user?.uid || !peerUid) return;
    // If this is an already deleted message, treat as a second delete => ask to hide locally
    if (currentText === 'Message deleted') {
      showAlert('Hide this message?', 'It will be hidden just for you.', [
        { text: 'Cancel' },
        { text: 'Hide', onPress: () => { setHiddenLocalMsgs(prev => ({ ...prev, [id]: 1 })); push({ text: 'Message hidden for you', type: 'info', duration: 2000 }); } }
      ]);
      return;
    }
    showAlert('Delete message?', 'This will replace the text with "Message deleted".', [
      { text: 'Cancel' },
      { text: 'Delete', onPress: async () => {
  const roomId = chatRoomId(user.uid!, peerUid!);
        const ref = doc(db, 'chats', roomId, 'messages', id);
        try {
          await updateDoc(ref, { deleted: true, deletedAt: serverTimestamp(), deletedBy: user.uid, preview: 'Message deleted', itemRef: null });
          // If this was the latest message, reflect in room metadata so list shows 'Message deleted'
          try {
            if (encMessages.length && encMessages[encMessages.length - 1].id === id) {
              await updateDoc(doc(db, 'chats', roomId), {
                lastMessagePreview: 'Message deleted',
                lastMessageAt: serverTimestamp(),
                lastMessageSender: user.uid,
                lastMessageSenderName: userProfile?.displayName || 'You'
              });
            }
          } catch (e) { console.warn('[chat] room meta update after delete failed', e); }
          push({ text: 'Message deleted', type: 'info', duration: 2500 });
        } catch (e) { console.warn('soft delete failed', e); }
      }}
    ]);
  };

  const handleHidePeerMessage = (id: string, currentText: string) => {
    // Delete for me: confirm then hide locally; do not modify Firestore
    showAlert('Hide this message?', 'It will be hidden just for you.', [
      { text: 'Cancel' },
      { text: 'Hide', onPress: () => { setHiddenLocalMsgs(prev => ({ ...prev, [id]: 1 })); push({ text: 'Message hidden for you', type: 'info', duration: 2000 }); } }
    ]);
  };

  // Using external memoized components for view rendering

  // Day separators helpers
  const isSameDay = (a: Date, b: Date) => (
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
  );
  const formatDayLabel = (d: Date) => {
    const now = new Date();
    if (isSameDay(d, now)) return 'Today';
    const y = new Date(now);
    y.setDate(now.getDate() - 1);
    if (isSameDay(d, y)) return 'Yesterday';
    const opts: Intl.DateTimeFormatOptions = { weekday: 'short', month: 'short', day: 'numeric' };
    if (d.getFullYear() !== now.getFullYear()) opts.year = 'numeric';
    return d.toLocaleDateString(undefined, opts);
  };

  return (
    <View className="flex-1 bg-gray-50">
      <StatusBar barStyle="dark-content" backgroundColor="#F9FAFB" />
      
      {/* Header (measured for KAV offset) */}
      <View onLayout={({ nativeEvent }) => {
        const h = nativeEvent.layout.height;
        setHeaderHeight(prev => (Math.abs(prev - h) > 1 ? h : prev));
      }}>
        <ChatHeader
          ownerAvatar={ownerAvatar}
          ownerName={ownerDisplayName || ownerName}
          itemName={itemDetails?.name || itemName || 'Item'}
          qrId={qrId || null}
          isLost={!!itemDetails?.isLost}
          onViewItem={handleViewItem}
          onBack={() => {
            // @ts-ignore
            if ((navigation as any).canGoBack && (navigation as any).canGoBack()) navigation.goBack();
            else (navigation as any).navigate?.('Main');
          }}
          onCall={() => {
            if (!ownerPhone) { push({ type: 'info', text: 'No phone number' }); return; }
            const cleaned = ownerPhone.replace(/[^+\d]/g, '');
            const telUrl = `tel:${cleaned}`;
            Linking.openURL(telUrl).catch(() => push({ type: 'error', text: 'Dialer unavailable' }));
          }}
          onWhatsApp={async () => {
            if (!ownerPhone) { push({ type: 'info', text: 'No WhatsApp number' }); return; }
            const digits = ownerPhone.replace(/[^\d]/g, '');
            if (!digits) { push({ type: 'info', text: 'Invalid number' }); return; }
            const waDeep = `whatsapp://send?phone=${digits}`;
            const waWeb = `https://wa.me/${digits}`;
            try {
              const can = await Linking.canOpenURL(waDeep);
              if (can) await Linking.openURL(waDeep); else await Linking.openURL(waWeb);
            } catch (e) { push({ type: 'error', text: 'Cannot open WhatsApp' }); }
          }}
        />
      </View>

  {/* Item details are now attached to the header */}

      {/* Messages */}
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.select({ ios: 'padding', android: 'height', default: undefined }) as any}
        keyboardVerticalOffset={Platform.OS === 'ios' ? headerHeight : 0}
      >
        <View className="flex-1" style={isWeb ? ({ minHeight: 0 } as any) : undefined}>
          <ScrollView
            ref={scrollViewRef}
            keyboardShouldPersistTaps="handled"
            scrollEventThrottle={16}
            contentContainerStyle={scrollContentStyle}
            style={isWeb ? ({ flex: 1, overflowY: 'auto' } as any) : { flex: 1 }}
            showsVerticalScrollIndicator={false}
            onContentSizeChange={() => scrollToBottom(true)}
          >
          {/* Spacer to ensure last messages aren't hidden behind elevated input */}
          {kbHeight > 0 && (
            <View style={{ height: 4 }} />
          )}

          {/* Messages List */}
          {!sharedReady && (
            <Text className="text-center text-orange-500 text-xs mb-2">Establishing secure channel... {peerUid ? '' : '(waiting for owner id)'} </Text>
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
              {messages.map((msg, idx) => {
                const prev = idx > 0 ? messages[idx - 1] : undefined;
                const needSep = !prev || !isSameDay(prev.timestamp, msg.timestamp);
                return (
                  <React.Fragment key={msg.id}>
                    {needSep && (
                      <View className="items-center my-2">
                        <View className="px-3 py-1 rounded-full bg-gray-200">
                          <Text className="text-[11px] text-gray-700">{formatDayLabel(msg.timestamp)}</Text>
                        </View>
                      </View>
                    )}
                    <MessageBubbleCmp msg={msg} ownerAvatar={ownerAvatar} ownerName={(ownerDisplayName || ownerName || null)} onDelete={handleDeleteMessage} onHidePeer={handleHidePeerMessage} />
                  </React.Fragment>
                );
              })}
              {/* Only show pending bubbles that don't have a matching server message yet */}
              {localPending
                .filter(pm => !encMessages.some(m => m.data.clientTempId && m.data.clientTempId === pm.id))
                .map(pm => <PendingBubbleCmp key={pm.id} pm={pm} />)}
              {/* Extra spacer for legacy Android where content may be obscured */}
              {needsExtraLift && kbHeight > 0 && (
                <View style={{ height: Math.max(8, kbHeight - (insets.bottom || 0) + 12 + menuBarGuess) }} />
              )}
            </>
          )}
          </ScrollView>

          {/* Message Input */}
          <InputBar
            value={message}
            onChange={setMessage}
            onSend={sendMessage}
            sharedReady={sharedReady}
            insetsBottom={insets.bottom || 0}
            needsExtraLift={needsExtraLift}
            kbHeight={kbHeight}
            menuBarGuess={menuBarGuess}
            onFocus={() => setTimeout(() => scrollToBottom(true), 80)}
            inputHeight={inputHeight}
            setInputHeight={(h) => setInputHeight(h)}
            onAttachPress={() => {
              // If an item is attached, tapping removes it. Otherwise open picker.
              if (attachedItem) { setAttachedItem(null); setAutoAttachSuppressed(true); return; }
              if (isOwner) {
                if (!showAttachList) { loadOwnerLostItems(); }
                setShowAttachList(s => !s);
              } else {
                if (ownerAttachedItems.length === 0) { push({ type: 'info', text: "Owner hasn't attached any items yet" }); return; }
                setShowAttachList(s => !s);
              }
            }}
            attachActive={!!attachedItem}
            attachLabel={attachedItem ? `Attached: ${attachedItem.name}${attachedItem.qrId ? ` • QR ${attachedItem.qrId}` : ''}` : undefined}
            onAttachRemove={() => { setAttachedItem(null); setAutoAttachSuppressed(true); }}
          />
          {showAttachList && (
            <View className="bg-white px-4 pt-2 pb-3 border-t border-gray-100">
              <View className="mb-2 mx-1 p-3 bg-white border border-gray-200 rounded-2xl shadow-sm">
                <View className="flex-row items-center justify-between mb-2">
                  <Text className="text-gray-900 text-sm font-semibold">{isOwner ? 'Attach your lost item' : 'Select from owner’s attached items'}</Text>
                  {isOwner ? (
                    <TouchableOpacity onPress={loadOwnerLostItems} className="px-2 py-1 rounded-lg bg-gray-100">
                      <Text className="text-gray-700 text-[11px]">Refresh</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
                {isOwner ? (
                  attachLoading ? (
                    <View className="py-6 items-center"><ActivityIndicator color="#F97316" /></View>
                  ) : ownerLostItems.length === 0 ? (
                    <Text className="text-gray-500 text-xs">No lost items under this owner.</Text>
                  ) : (
                    <ScrollView style={{ maxHeight: 220 }}>
                      {ownerLostItems.map(it => (
                        <View key={it.id} className="flex-row items-center bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 mb-2">
                        {it.image ? (
                          <Image source={{ uri: it.image }} style={{ width: 36, height: 36, borderRadius: 8, marginRight: 12, backgroundColor: '#e5e7eb' }} />
                        ) : (
                          <View className="w-9 h-9 rounded-lg bg-gray-200 items-center justify-center mr-3">
                            <Ionicons name="cube" size={16} color="#6B7280" />
                          </View>
                        )}
                        <View className="flex-1 mr-2">
                          <Text className="text-gray-800 text-sm font-medium" numberOfLines={1}>{it.name}</Text>
                          {!!it.qrId && (
                            <Text className="text-[10px] text-gray-500 mt-0.5">QR {it.qrId}</Text>
                          )}
                        </View>
                        <TouchableOpacity onPress={() => { setAttachedItem({ id: it.id, name: it.name, qrId: it.qrId, image: it.image || null }); setShowAttachList(false); setAutoAttachSuppressed(false); }} className="rounded-xl overflow-hidden">
                          <LinearGradient colors={["#f97316", "#ea580c"]} start={{x:0,y:0}} end={{x:1,y:0}} style={{ paddingVertical: 8, paddingHorizontal: 12, borderRadius: 12 }}>
                            <Text className="text-white text-xs font-semibold">Attach</Text>
                          </LinearGradient>
                        </TouchableOpacity>
                        </View>
                      ))}
                    </ScrollView>
                  )
                ) : (
                  ownerAttachedItems.length === 0 ? (
                    <Text className="text-gray-500 text-xs">No items attached by owner yet.</Text>
                  ) : (
                    <ScrollView style={{ maxHeight: 220 }}>
                      {ownerAttachedItems.map(it => (
                        <View key={it.id} className="flex-row items-center bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 mb-2">
                          {it.image ? (
                            <Image source={{ uri: it.image }} style={{ width: 36, height: 36, borderRadius: 8, marginRight: 12, backgroundColor: '#e5e7eb' }} />
                          ) : (
                            <View className="w-9 h-9 rounded-lg bg-gray-200 items-center justify-center mr-3">
                              <Ionicons name="cube" size={16} color="#6B7280" />
                            </View>
                          )}
                          <View className="flex-1 mr-2">
                            <Text className="text-gray-800 text-sm font-medium" numberOfLines={1}>{it.name}</Text>
                            {!!it.qrId && (
                              <Text className="text-[10px] text-gray-500 mt-0.5">QR {it.qrId}</Text>
                            )}
                          </View>
                          <TouchableOpacity onPress={() => { setAttachedItem({ id: it.id, name: it.name, qrId: it.qrId, image: it.image || null }); setShowAttachList(false); }} className="rounded-xl overflow-hidden">
                            <LinearGradient colors={["#f97316", "#ea580c"]} start={{x:0,y:0}} end={{x:1,y:0}} style={{ paddingVertical: 8, paddingHorizontal: 12, borderRadius: 12 }}>
                              <Text className="text-white text-xs font-semibold">Attach</Text>
                            </LinearGradient>
                          </TouchableOpacity>
                        </View>
                      ))}
                    </ScrollView>
                  )
                )}
              </View>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
      <AlertComponent />
    </View>
  );
}
