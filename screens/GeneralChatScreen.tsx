import React, { useEffect, useState, useRef } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, ActivityIndicator, KeyboardAvoidingView, Platform, Keyboard, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { db } from '../config/firebase';
import { collection, addDoc, serverTimestamp, query, orderBy, onSnapshot, limit, where, getDocs, doc, updateDoc } from 'firebase/firestore';
import { useAuthStore, useStickersStore } from '../store';
import { useNavigation } from '@react-navigation/native';
import { useCustomAlert } from '../components/CustomAlert';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface ItemRef { itemId: string; itemName?: string; ownerUid: string; qrId?: string; image?: string | null; }
interface PubMessageDoc { text: string; createdAt: any; uid: string; displayName?: string; deleted?: boolean; itemRef?: ItemRef; }
interface Message { id: string; text: string; time: Date; user: string; name?: string; deleted?: boolean; itemRef?: ItemRef; }

const ROOM_COLLECTION = 'publicChat'; // top-level collection for general chat

export default function GeneralChatScreen() {
  const { user, userProfile } = useAuthStore();
  const navigation = useNavigation();
  const { showAlert, AlertComponent } = useCustomAlert();
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const scrollRef = useRef<ScrollView>(null);
  const [sending, setSending] = useState(false);
  const [showAttachList, setShowAttachList] = useState(false);
  const [myLostItems, setMyLostItems] = useState<Array<{ id: string; name: string; qrId?: string; image?: string | null }>>([]);
  const [attachedItem, setAttachedItem] = useState<{ id: string; name: string; qrId?: string; image?: string | null } | null>(null);
  const [attachLoading, setAttachLoading] = useState(false);
  const { stickers } = useStickersStore();
  const [kbHeight, setKbHeight] = useState(0);
  const [headerHeight, setHeaderHeight] = useState(0);
  const [hiddenMap, setHiddenMap] = useState<Record<string, 1>>({});
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [itemLostMap, setItemLostMap] = useState<Record<string, boolean | undefined>>({});
  // Build pinned list: only messages with itemRef, still lost, dedup by itemId keeping the most recent message, sorted by message time desc
  const pinned = (() => {
    const map = new Map<string, Message>();
    for (const m of messages) {
      const itemId = m.itemRef?.itemId;
      if (!itemId || m.deleted) continue;
      if (itemLostMap[itemId] === false) continue; // hide if found
      const prev = map.get(itemId);
      if (!prev || (m.time?.getTime?.() || 0) > (prev.time?.getTime?.() || 0)) {
        map.set(itemId, m);
      }
    }
    return Array.from(map.values()).sort((a, b) => (b.time?.getTime?.() || 0) - (a.time?.getTime?.() || 0));
  })();

  const openPrivateChat = (ref: ItemRef) => {
    if (ref?.ownerUid && user?.uid && ref.ownerUid === user.uid) return;
    const params: any = { ownerUid: ref.ownerUid, itemId: ref.itemId, itemName: ref.itemName, qrId: ref.qrId };
    try {
      // Try current navigator first
      (navigation as any).navigate?.('Chat', params);
    } catch {}
    try {
      // Fallback to parent navigator (if nested)
      (navigation as any).getParent?.()?.navigate?.('Chat', params);
    } catch {}
    try {
      // Last resort: reset stack to ensure Chat is visible
      (navigation as any).reset?.({ index: 1, routes: [{ name: 'Main' }, { name: 'Chat', params }] });
    } catch {}
  };

  useEffect(() => {
    const q = query(collection(db, ROOM_COLLECTION), orderBy('createdAt', 'asc'), limit(500));
    const unsub = onSnapshot(q, snap => {
      const list: Message[] = [];
      snap.forEach(d => {
        const data = d.data() as PubMessageDoc;
        const ts = data.createdAt?.toDate?.() || new Date();
        const hidden = hiddenMap[d.id];
        if (hidden) return; // hide completely for me (no stub)
        // Show stub if deleted; clear attachment for deleted messages
        list.push({ id: d.id, text: data.deleted ? 'Message deleted' : data.text, time: ts, user: data.uid, name: data.displayName, deleted: !!data.deleted, itemRef: data.deleted ? undefined : data.itemRef });
      });
      setMessages(list);
      setLoading(false);
      setTimeout(()=> scrollRef.current?.scrollToEnd({ animated: true }), 60);
    });
    return () => unsub();
  }, [hiddenMap]);

  const deleteOwnPublic = async (id: string, currentText?: string) => {
    if (!user?.uid) return;
    // Second delete on stub: hide locally
    if (currentText === 'Message deleted') { setHiddenMap(prev => ({ ...prev, [id]: 1 })); return; }
    try { await updateDoc(doc(db, ROOM_COLLECTION, id), { deleted: true, deletedBy: user.uid, itemRef: null }); }
    catch { showAlert('Error', 'Failed to delete'); }
  };

  const hidePeerPublic = (id: string) => {
    setHiddenMap(prev => ({ ...prev, [id]: 1 }));
  };

  // Track item lost/found status for items referenced in chat messages; auto-hide pinned when found
  useEffect(() => {
    const ids = Array.from(new Set(messages.map(m => m.itemRef?.itemId).filter(Boolean) as string[]));
    if (ids.length === 0) { setItemLostMap({}); return; }
    const unsubs = ids.map(id => onSnapshot(doc(db, 'items', id), s => {
      const d: any = s.data();
      // Determine if item is considered lost
      const lost = d?.isLost === true || (!!d?.lostDate && !d?.foundDate);
      setItemLostMap(prev => (prev[id] === lost ? prev : { ...prev, [id]: lost }));
    }, () => {
      // On permission or fetch error, do not hide; leave undefined to show conservatively
      setItemLostMap(prev => ({ ...prev, [id]: prev[id] ?? undefined }));
    }));
    return () => unsubs.forEach(u => u());
  }, [messages]);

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

  // Cross-Android keyboard lift (covers all versions)
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const showSub = Keyboard.addListener('keyboardDidShow', e => {
      setKbHeight(e.endCoordinates?.height || 0);
      setKeyboardVisible(true);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    });
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardVisible(false);
      setKbHeight(0);
    });
    return () => { showSub.remove(); hideSub.remove(); };
  }, []);

  const loadMyLostItems = async () => {
    if (!user?.uid) return;
    setAttachLoading(true);
    try {
      const byLost = query(collection(db, 'items'), where('uid', '==', user.uid), where('isLost', '==', true), limit(20));
      const snap1 = await getDocs(byLost);
      let arr: Array<{ id: string; name: string; qrId?: string; image?: string | null }> = [];
      snap1.forEach(doc => { const d: any = doc.data(); arr.push({ id: doc.id, name: d.itemName || 'Item', qrId: d.qrId || d.qrCode, image: Array.isArray(d.images) && d.images.length ? d.images[0] : null }); });
      if (arr.length === 0) {
        // Fallback: fetch by uid only and filter client-side (covers records with lostDate but missing isLost)
        const byUid = query(collection(db, 'items'), where('uid', '==', user.uid), limit(50));
        const snap2 = await getDocs(byUid);
        snap2.forEach(doc => { const d: any = doc.data(); if (d.isLost || d.lostDate) arr.push({ id: doc.id, name: d.itemName || 'Item', qrId: d.qrId || d.qrCode, image: Array.isArray(d.images) && d.images.length ? d.images[0] : null }); });
      }
      // Final fallback: local store
      if (arr.length === 0 && stickers?.length) {
        const localLost = stickers.filter(s => s.isLost).slice(0, 20).map(s => ({ id: s.id, name: s.itemName, qrId: (s as any).qrId || (s as any).qrCode, image: Array.isArray((s as any).images) && (s as any).images.length ? (s as any).images[0] : null }));
        arr = localLost;
      }
      setMyLostItems(arr);
    } catch {
      // Fallback to local if Firestore failed
      const localLost = stickers.filter(s => s.isLost).slice(0, 20).map(s => ({ id: s.id, name: s.itemName, qrId: (s as any).qrId || (s as any).qrCode, image: Array.isArray((s as any).images) && (s as any).images.length ? (s as any).images[0] : null }));
      setMyLostItems(localLost);
    } finally {
      setAttachLoading(false);
    }
  };

  const send = async () => {
    if (!user?.uid || !input.trim()) return;
    setSending(true);
    const text = input.trim();
    setInput('');
    try {
      await addDoc(collection(db, ROOM_COLLECTION), {
        text,
        createdAt: serverTimestamp(),
        uid: user.uid,
        displayName: userProfile?.displayName || 'User',
        itemRef: attachedItem ? { itemId: attachedItem.id, itemName: attachedItem.name, ownerUid: user.uid, qrId: attachedItem.qrId, image: attachedItem.image || null } : null
      });
      setAttachedItem(null);
    } catch (e) {
      showAlert('Error', 'Failed to send');
      setInput(text + (input ? (' ' + input) : ''));
    } finally {
      setSending(false);
    }
  };

  return (
    <View className="flex-1 bg-gray-50">
      <View
        className="bg-white px-4 pt-12 pb-4 border-b border-gray-100 flex-row items-center"
        onLayout={({ nativeEvent }) => {
          const h = nativeEvent.layout.height;
          setHeaderHeight(prev => (Math.abs(prev - h) > 1 ? h : prev));
        }}
      >
        <TouchableOpacity onPress={() => (navigation as any).goBack()} className="w-10 h-10 rounded-full bg-gray-100 items-center justify-center mr-4">
          <Ionicons name="arrow-back" size={20} color="#4B5563" />
        </TouchableOpacity>
        <Text className="font-bold text-gray-900 text-lg flex-1">General Chat</Text>
        <Ionicons name="people" size={22} color="#F97316" />
      </View>
      {loading ? (
        <View className="flex-1 items-center justify-center"><ActivityIndicator color="#F97316" /></View>
      ) : (
        <KeyboardAvoidingView
          className="flex-1"
          behavior={Platform.select({ ios: 'padding', android: 'height', default: undefined }) as any}
          keyboardVerticalOffset={Platform.OS === 'ios' ? (headerHeight || (insets.top || 0) + 12) : 0}
        >
          <View className="flex-1" style={Platform.OS === 'web' ? ({ minHeight: 0 } as any) : undefined}>
            {pinned.length > 0 && (
              <View className="px-4 pt-3">
                <View className="flex-row items-center justify-between mb-2">
                  <View className="flex-row items-center">
                    <Ionicons name="pin" size={16} color="#F97316" />
                    <Text className="ml-2 text-xs font-semibold text-gray-700">Lost items</Text>
                  </View>
                  <Text className="text-[10px] text-gray-500">{pinned.length}</Text>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="always">
                  {pinned.map(pm => (
                    <TouchableOpacity
                      key={pm.id}
                      onPress={() => { if (pm.itemRef && pm.itemRef.ownerUid !== user?.uid) openPrivateChat(pm.itemRef); }}
                      disabled={pm.itemRef?.ownerUid === user?.uid}
                      className="mr-3"
                      accessibilityRole="button"
                      accessibilityLabel={pm.itemRef?.ownerUid === user?.uid ? `You own ${pm.itemRef?.itemName || 'this item'}` : `Chat about ${pm.itemRef?.itemName || 'item'}`}
                    >
                      <View className="w-44 p-3 bg-white border border-gray-200 rounded-2xl">
                        <View className="flex-row items-center">
                          {pm.itemRef?.image ? (
                            <Image source={{ uri: pm.itemRef.image }} style={{ width: 40, height: 40, borderRadius: 10, backgroundColor: '#e5e7eb' }} />
                          ) : (
                            <View className="w-10 h-10 rounded-xl bg-gray-200 items-center justify-center">
                              <Ionicons name="cube" size={16} color="#6B7280" />
                            </View>
                          )}
                          <View className="ml-3 flex-1">
                            <Text className="text-gray-900 text-xs font-semibold" numberOfLines={1}>{pm.itemRef?.itemName || 'Item'}</Text>
                            {!!pm.itemRef?.qrId && (
                              <Text className="text-[10px] text-gray-500 mt-0.5">QR {pm.itemRef.qrId}</Text>
                            )}
                          </View>
                        </View>
                        <View className="mt-3 rounded-xl overflow-hidden">
                          <LinearGradient colors={["#f97316", "#ea580c"]} start={{x:0,y:0}} end={{x:1,y:0}} style={{ paddingVertical: 8, borderRadius: 12, opacity: pm.itemRef?.ownerUid === user?.uid ? 0.85 : 1 }}>
                            <Text className="text-white text-xs font-semibold text-center">{pm.itemRef?.ownerUid === user?.uid ? 'Your item' : 'Open chat'}</Text>
                          </LinearGradient>
                        </View>
                      </View>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}
            <ScrollView
              ref={scrollRef}
              className="flex-1 px-4 pt-4"
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="always"
              keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'none'}
              onContentSizeChange={() => setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 50)}
            >
            {messages.length === 0 && <Text className="text-center text-gray-400 mt-4">No messages yet.</Text>}
            {messages.map((m, idx) => {
              const prev = idx > 0 ? messages[idx - 1] : undefined;
              const needSep = !prev || !isSameDay(prev.time, m.time);
              return (
              <View key={m.id} className={`mb-4 ${m.user === user?.uid ? 'items-end' : 'items-start'}`}>
                {needSep && (
                  <View className="items-center w-full my-2">
                    <View className="px-3 py-1 rounded-full bg-gray-200">
                      <Text className="text-[11px] text-gray-700">{formatDayLabel(m.time)}</Text>
                    </View>
                  </View>
                )}
                <TouchableOpacity
                  activeOpacity={0.75}
                  delayLongPress={400}
                  onLongPress={() => {
                    if (m.user === user?.uid) {
                      showAlert('Delete message?', m.text === 'Message deleted' ? 'Hide this deleted message for you?' : 'This will replace the text with "Message deleted" for everyone.', [
                        { text: 'Cancel' },
                        { text: m.text === 'Message deleted' ? 'Hide' : 'Delete', onPress: () => deleteOwnPublic(m.id, m.text) }
                      ]);
                    } else {
                      showAlert('Hide this message?', 'It will be hidden just for you.', [
                        { text: 'Cancel' },
                        { text: 'Hide', onPress: () => hidePeerPublic(m.id) }
                      ]);
                    }
                  }}
                  className={`max-w-[80%] px-4 py-3 rounded-2xl ${m.user === user?.uid ? 'bg-orange-500 rounded-br-md' : 'bg-white border border-gray-200 rounded-bl-md'}`}
                >
                  <Text className={`${m.user === user?.uid ? 'text-white' : 'text-gray-900'} ${m.deleted ? 'italic opacity-60' : ''}`}>{m.text}</Text>
      {m.itemRef && (
                    <View className={`mt-2 rounded-2xl p-3 border ${m.user === user?.uid ? 'bg-orange-600/15 border-orange-400/30' : 'bg-gray-50 border-gray-200'}`}>
                      <View className="flex-row items-center justify-between mb-2">
                        <View className="flex-row items-center">
                          <View className={`w-7 h-7 rounded-full ${m.user === user?.uid ? 'bg-orange-500' : 'bg-gray-200'} items-center justify-center`}>
                            <Ionicons name="pricetag" size={14} color={m.user === user?.uid ? '#fff' : '#6B7280'} />
                          </View>
                          <Text className={`ml-2 text-xs ${m.user === user?.uid ? 'text-white/90' : 'text-gray-600'}`}>Attached lost item</Text>
                        </View>
                        {!!m.itemRef.qrId && (
                          <View className={`px-2 py-1 rounded-full ${m.user === user?.uid ? 'bg-white/20' : 'bg-gray-200'}`}>
                            <Text className={`text-[10px] font-semibold ${m.user === user?.uid ? 'text-white' : 'text-gray-700'}`}>QR {m.itemRef.qrId}</Text>
                          </View>
                        )}
                      </View>
                      {m.itemRef.image ? (
                        <View className="flex-row items-center mb-2">
                          <Image source={{ uri: m.itemRef.image }} style={{ width: 44, height: 44, borderRadius: 10, backgroundColor: '#e5e7eb' }} />
                          <Text className={`ml-3 font-semibold ${m.user === user?.uid ? 'text-white' : 'text-gray-900'}`} numberOfLines={1}>
                            {m.itemRef.itemName || 'Item'}
                          </Text>
                        </View>
                      ) : (
                        <Text className={`font-semibold mb-1 ${m.user === user?.uid ? 'text-white' : 'text-gray-900'}`}>{m.itemRef.itemName || 'Item'}</Text>
                      )}
                      <TouchableOpacity
                        onPress={() => { if (m.itemRef?.ownerUid !== user?.uid) openPrivateChat(m.itemRef!); }}
                        disabled={m.itemRef?.ownerUid === user?.uid}
                        className="mt-3 rounded-xl overflow-hidden"
                        accessibilityRole="button"
                        accessibilityLabel={m.itemRef?.ownerUid === user?.uid ? 'This is your item' : 'Chat about this item'}
                      >
                        <LinearGradient colors={m.user === user?.uid ? ['#fb923c', '#f97316'] : ['#f97316', '#ea580c']} start={{x:0,y:0}} end={{x:1,y:0}} style={{ paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, opacity: m.itemRef?.ownerUid === user?.uid ? 0.8 : 1 }}>
                          <View className="flex-row items-center justify-center">
                            <Ionicons name={m.itemRef?.ownerUid === user?.uid ? 'lock-closed' : 'chatbubble-ellipses'} size={14} color="#fff" />
                            <Text className="text-white text-xs font-semibold ml-2">{m.itemRef?.ownerUid === user?.uid ? 'Your item' : 'Chat about this item'}</Text>
                          </View>
                        </LinearGradient>
                      </TouchableOpacity>
                    </View>
                  )}
                </TouchableOpacity>
                <View className="flex-row items-center mt-1 px-2 space-x-1">
                  <Text className="text-[10px] text-gray-400">{m.time.toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}</Text>
                  {m.name && <Text className="text-[10px] text-gray-400">• {m.name}</Text>}
                </View>
              </View>
              );
            })}
            </ScrollView>
          </View>
          <View className="bg-white px-4 pt-2 pb-4 border-t border-gray-100" style={{ paddingBottom: (insets.bottom || 0) + (Platform.OS === 'android' && keyboardVisible && !showAttachList ? kbHeight : 0) }}>
            {attachedItem && (
              <View className="mb-2 mx-1 px-3 py-2 bg-orange-50 border border-orange-200 rounded-xl flex-row items-center">
                {attachedItem.image ? (
                  <Image source={{ uri: attachedItem.image }} style={{ width: 22, height: 22, borderRadius: 6, marginRight: 8 }} />
                ) : (
                  <View className="w-6 h-6 rounded-md bg-orange-200 items-center justify-center mr-2">
                    <Ionicons name="pricetag" size={12} color="#9A3412" />
                  </View>
                )}
                <Text className="text-orange-800 text-xs font-semibold flex-1" numberOfLines={1}>Attached: {attachedItem.name}</Text>
                {!!attachedItem.qrId && (
                  <View className="ml-2 px-2 py-0.5 rounded-full bg-orange-100">
                    <Text className="text-[10px] text-orange-700">QR {attachedItem.qrId}</Text>
                  </View>
                )}
                <TouchableOpacity onPress={() => setAttachedItem(null)} className="ml-auto px-2 py-1 bg-orange-100 rounded-lg">
                  <Text className="text-orange-700 text-[11px]">Remove</Text>
                </TouchableOpacity>
              </View>
            )}
            {showAttachList && (
              <View className="mb-2 mx-1 p-3 bg-white border border-gray-200 rounded-2xl shadow-sm">
                <View className="flex-row items-center justify-between mb-2">
                  <Text className="text-gray-900 text-sm font-semibold">Attach a lost item</Text>
                  <TouchableOpacity onPress={loadMyLostItems} className="px-2 py-1 rounded-lg bg-gray-100">
                    <Text className="text-gray-700 text-[11px]">Refresh</Text>
                  </TouchableOpacity>
                </View>
                {attachLoading ? (
                  <View className="py-6 items-center"><ActivityIndicator color="#F97316" /></View>
                ) : myLostItems.length === 0 ? (
                  <Text className="text-gray-500 text-xs">No lost items found. Mark an item as lost, or try again when online.</Text>
                ) : (
                  <ScrollView style={{ maxHeight: 220 }}>
                    {myLostItems.map(it => (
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
                        <TouchableOpacity onPress={() => { setAttachedItem(it); setShowAttachList(false); }} className="rounded-xl overflow-hidden">
                          <LinearGradient colors={["#f97316", "#ea580c"]} start={{x:0,y:0}} end={{x:1,y:0}} style={{ paddingVertical: 8, paddingHorizontal: 12, borderRadius: 12 }}>
                            <Text className="text-white text-xs font-semibold">Attach</Text>
                          </LinearGradient>
                        </TouchableOpacity>
                      </View>
                    ))}
                  </ScrollView>
                )}
              </View>
            )}
            <View className="flex-row items-center space-x-3">
              <TouchableOpacity
                onPress={async () => { if (!showAttachList) { await loadMyLostItems(); Keyboard.dismiss(); } setShowAttachList(s => !s); }}
                className="w-10 h-10 rounded-full bg-orange-100 items-center justify-center"
                accessibilityRole="button"
                accessibilityLabel="Attach lost item"
              >
                <Ionicons name="pricetag" color="#F97316" size={18} />
              </TouchableOpacity>
              <View className="flex-1 bg-gray-100 rounded-2xl px-4 py-3">
                <TextInput
                  value={input}
                  onChangeText={setInput}
                  placeholder="Message everyone..."
                  placeholderTextColor="#9CA3AF"
                  multiline
                  maxLength={500}
                  className="text-gray-900"
                  style={{ minHeight: 40 }}
                  blurOnSubmit={false}
                  returnKeyType={Platform.OS === 'ios' ? 'default' : 'send'}
                  onSubmitEditing={() => { if (Platform.OS !== 'ios') send(); }}
                  onFocus={() => { setShowAttachList(false); setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80); }}
                />
              </View>
              <TouchableOpacity disabled={!input.trim() || sending} onPress={send} className={`w-10 h-10 rounded-full items-center justify-center ${input.trim() && !sending ? 'bg-orange-500' : 'bg-gray-300'}`}>
                {sending ? <ActivityIndicator color="#fff" size={16} /> : <Ionicons name="send" size={18} color={input.trim() ? 'white' : '#9CA3AF'} />}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      )}
      <AlertComponent />
    </View>
  );
}
