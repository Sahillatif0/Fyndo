import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, ActivityIndicator } from 'react-native';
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
  const [loading, setLoading] = useState(true);
  const [chats, setChats] = useState<ChatPreview[]>([]);
  const { setTotalUnread } = useChatUIStore();

  useEffect(() => {
    if (!user?.uid) return;
    setLoading(true);
    const q = query(collection(db, 'chats'), where('participants', 'array-contains', user.uid));
    const unsub = onSnapshot(q, async snap => {
      const list: ChatPreview[] = [];
      for (const d of snap.docs) {
        const data: any = d.data();
        const roomId = d.id;
        const peer = parseRoom(roomId, user.uid);
        if (!peer) continue;
        let peerName = data.participantNames?.[peer];
        if (!peerName) {
          try {
            const profileSnap = await getDoc(doc(db, 'users', peer));
            if (profileSnap.exists()) peerName = profileSnap.data().displayName || 'User';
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
        });
      }
      list.sort((a,b)=> (b.lastTimestamp?.getTime()||0)-(a.lastTimestamp?.getTime()||0));
      setChats(list);
    setTotalUnread(list.reduce((sum,c)=> sum + (c.unread||0),0));
      setLoading(false);
    });
    return () => unsub();
  }, [user?.uid]);

  if (!user?.uid) {
    return <View className="flex-1 items-center justify-center"><Text>Please sign in.</Text></View>;
  }

  return (
    <View className="flex-1 bg-gray-50">
      {loading ? (
        <View className="flex-1 items-center justify-center"><ActivityIndicator color="#F97316" /></View>
      ) : chats.length === 0 ? (
        <View className="flex-1 items-center justify-center px-6">
          <Ionicons name="chatbubble-ellipses-outline" size={48} color="#9CA3AF" />
          <Text className="text-gray-500 mt-4 text-center">No conversations yet. Scan a lost item and start a chat.</Text>
        </View>
      ) : (
        <FlatList
          data={chats}
          keyExtractor={c => c.id}
          contentContainerStyle={{ padding:16 }}
          renderItem={({ item }) => (
            <TouchableOpacity
              onPress={() => (navigation as any).navigate('Chat', {
                itemName: item.itemName || 'Item',
                ownerName: item.peerName,
                qrId: item.qrId || 'QR',
                ownerUid: item.peerUid,
              })}
              className="bg-white rounded-2xl flex-row items-center px-4 py-4 mb-3 border border-gray-100"
            >
              <View className="w-12 h-12 rounded-xl bg-orange-100 items-center justify-center mr-4">
                <Ionicons name="chatbubbles" size={24} color="#F97316" />
              </View>
              <View className="flex-1">
                <Text className="font-semibold text-gray-900">{item.peerName}</Text>
                <Text className="text-xs text-gray-500" numberOfLines={1}>{item.lastMessage}</Text>
              </View>
              <View className="items-end ml-3">
                {item.lastTimestamp && (
                  <Text className="text-[10px] text-gray-400 mb-1">{item.lastTimestamp.toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}</Text>
                )}
                {item.unread > 0 && (
                  <View className="bg-orange-500 rounded-full px-2 py-0.5"><Text className="text-[10px] text-white">{item.unread}</Text></View>
                )}
              </View>
            </TouchableOpacity>
          )}
        />
      )}
    </View>
  );
}
