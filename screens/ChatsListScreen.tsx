import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, ActivityIndicator, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useAuthStore } from '../store';
import { db } from '../config/firebase';
import { collection, query, where, onSnapshot, getDoc, doc } from 'firebase/firestore';
import { useChatUIStore } from '../store';

interface ChatPreview {
  id: string;          // roomId
  peerUid: string;
  peerName: string;
  lastMessage: string;
  lastTimestamp?: Date;
  unread: number;
  itemName?: string;
  qrId?: string;
  peerAvatar?: string | null;
}

// Room id format: uidA__uidB (sorted) as defined in chatRoomId util
function parseRoom(roomId: string, myUid: string): string | null {
  const parts = roomId.split('__');
  if (parts.length !== 2) return null;
  return parts[0] === myUid ? parts[1] : (parts[1] === myUid ? parts[0] : null);
}

export default function ChatsListScreen() {
  const { user } = useAuthStore();
  const navigation = useNavigation();
  const [loading, setLoading] = useState(false);
  const generalRow: ChatPreview = {
    id: 'GENERAL_CHAT_ROOM',
    peerUid: 'GENERAL',
    peerName: 'General Chat',
    lastMessage: 'Open room for everyone',
    lastTimestamp: undefined,
    unread: 0,
    itemName: undefined,
    qrId: undefined,
    peerAvatar: null
  };
  const [chats, setChats] = useState<ChatPreview[]>([generalRow]);
  const { setTotalUnread } = useChatUIStore();

  useEffect(() => {
    if (!user?.uid) {
      // Not signed in: just show general chat
      setChats([generalRow]);
      setLoading(false);
      return;
    }
    setLoading(false); // we will still show list while updates stream
    const q = query(collection(db, 'chats'), where('participants', 'array-contains', user.uid));
    const unsub = onSnapshot(q, async snap => {
      const list: ChatPreview[] = [];
      for (const d of snap.docs) {
        const data: any = d.data();
        const roomId = d.id;
        const peer = parseRoom(roomId, user.uid);
        if (!peer) continue;
        let peerName = data.participantNames?.[peer];
        let peerAvatar: string | null = null;
        if (!peerName) {
          try {
            const profileSnap = await getDoc(doc(db, 'users', peer));
            if (profileSnap.exists()) {
              const pdata: any = profileSnap.data();
              peerName = pdata.displayName || 'User';
              peerAvatar = pdata.photoURL || pdata.photoData || null;
            }
          } catch {}
        }
    const lastReadTs = data.lastRead?.[user.uid]?.toDate?.() || data.lastRead?.[user.uid];
    const unread = (data.messageCount || 0) - (data.readCounts?.[user.uid] || 0);
  list.push({
          id: roomId,
            peerUid: peer,
            peerName: peerName || 'User',
            lastMessage: data.lastMessagePreview || '[Encrypted]',
            lastTimestamp: data.lastMessageAt?.toDate?.() || data.lastMessageAt || undefined,
      unread: Math.max(unread, 0),
            itemName: data.itemName,
            qrId: data.qrId,
      peerAvatar,
        });
      }
      list.sort((a,b)=> (b.lastTimestamp?.getTime()||0)-(a.lastTimestamp?.getTime()||0));
      setChats([generalRow, ...list]);
    setTotalUnread(list.reduce((sum,c)=> sum + (c.unread||0),0));
    });
    return () => unsub();
  }, [user?.uid]);

  return (
    <View className="flex-1 bg-gray-50">
      {loading && (
        <View className="absolute inset-0 items-center justify-center"><ActivityIndicator color="#F97316" /></View>
      )}
      <FlatList
        data={chats}
        keyExtractor={c => c.id}
        contentContainerStyle={{ padding:16, paddingBottom: 40 }}
        renderItem={({ item }) => {
          const isGeneral = item.id === 'GENERAL_CHAT_ROOM';
          return (
            <TouchableOpacity
              onPress={() => {
                if (isGeneral) {
                  (navigation as any).navigate('GeneralChat');
                } else {
                  (navigation as any).navigate('Chat', {
                    itemName: item.itemName || 'Item',
                    ownerName: item.peerName,
                    qrId: item.qrId || 'QR',
                    ownerUid: item.peerUid,
                  });
                }
              }}
              className={`${isGeneral ? 'bg-orange-50 border-orange-200' : 'bg-white border-gray-100'} rounded-2xl flex-row items-center px-4 py-4 mb-3 border`}
            >
              {item.peerAvatar ? (
                <Image source={{ uri: item.peerAvatar }} className="w-12 h-12 rounded-xl mr-4" />
              ) : (
                <View className={`${isGeneral ? 'bg-orange-200' : 'bg-orange-100'} w-12 h-12 rounded-xl items-center justify-center mr-4`}>
                  <Text className={`text-lg font-semibold ${isGeneral ? 'text-orange-700' : 'text-orange-600'}`}>{item.peerName.charAt(0).toUpperCase()}</Text>
                </View>
              )}
              <View className="flex-1">
                <View className="flex-row items-center mb-0.5">
                  <Text className="font-semibold text-gray-900 mr-2">{item.peerName}</Text>
                  {isGeneral && (
                    <View className="flex-row items-center bg-orange-100 px-2 py-0.5 rounded-full">
                      <Ionicons name="star" size={12} color="#ea580c" style={{ marginRight: 2 }} />
                      <Text className="text-[10px] font-semibold text-orange-600">PINNED</Text>
                    </View>
                  )}
                </View>
                <Text className={`text-xs ${isGeneral ? 'text-orange-700 font-medium' : 'text-gray-500'}`} numberOfLines={1}>
                  {item.lastMessage}
                </Text>
              </View>
              <View className="items-end ml-3">
                {!isGeneral && item.lastTimestamp && (
                  <Text className="text-[10px] text-gray-400 mb-1">{item.lastTimestamp.toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}</Text>
                )}
                {item.unread > 0 && !isGeneral && (
                  <View className="bg-orange-500 rounded-full px-2 py-0.5"><Text className="text-[10px] text-white">{item.unread}</Text></View>
                )}
              </View>
            </TouchableOpacity>
          );
        }}
      />
    </View>
  );
}
