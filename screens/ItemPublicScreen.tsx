import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, Image, TouchableOpacity, ActivityIndicator } from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { RootStackParamList } from '../types/navigation';
import { doc, getDoc, collection, query, where, getDocs, limit } from 'firebase/firestore';
import { db } from '../config/firebase';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useCustomAlert } from '../components/CustomAlert';

interface PublicItem {
  id: string;
  itemName: string;
  itemDescription: string;
  category: string;
  ownerNotes?: string;
  images: string[];
  isLost: boolean;
  qrId?: string;
  uid?: string;
}

export default function ItemPublicScreen() {
  const route = useRoute<RouteProp<RootStackParamList, 'ItemPublic'>>();
  const navigation = useNavigation();
  const { showAlert, AlertComponent } = useCustomAlert();
  const { itemId, ownerUid, qrId } = route.params as { itemId?: string; ownerUid?: string; qrId?: string };
  const [item, setItem] = useState<PublicItem | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        let snap: any | null = null;
        if (itemId) {
          snap = await getDoc(doc(db, 'items', itemId));
        } else if (qrId) {
          const q = query(collection(db, 'items'), where('qrId', '==', qrId), limit(1));
          const s = await getDocs(q);
          snap = s.empty ? null : s.docs[0];
        }
        if (!snap || (snap.exists && !snap.exists())) { if (!cancelled) setItem(null); return; }
        const data: any = snap.data ? snap.data() : (snap as any).data;
        const id = snap.id || itemId || '';
        if (!cancelled) setItem({
          id,
          itemName: data.itemName || '',
          itemDescription: data.itemDescription || '',
          category: data.category || 'Other',
          ownerNotes: data.ownerNotes || '',
          images: Array.isArray(data.images) ? data.images : [],
          isLost: !!data.isLost,
          qrId: data.qrId,
          uid: data.uid
        });
      } catch (e) { if (!cancelled) setItem(null); }
      finally { if (!cancelled) setLoading(false); }
    })();
    return () => { cancelled = true; };
  }, [itemId, qrId]);

  if (loading) {
    return <View className="flex-1 items-center justify-center bg-gray-50"><ActivityIndicator color="#F97316" /></View>;
  }
  if (!item) {
    return <View className="flex-1 items-center justify-center bg-gray-50"><Text className="text-gray-500">Item not found</Text></View>;
  }

  return (
    <View className="flex-1 bg-gray-50">
      <View className="bg-white border-b border-gray-100 px-6 pt-14 pb-4 flex-row items-center">
        <TouchableOpacity onPress={() => navigation.goBack()} className="w-10 h-10 bg-gray-100 rounded-full items-center justify-center mr-4">
          <Ionicons name="arrow-back" size={20} color="#374151" />
        </TouchableOpacity>
        <View className="flex-1">
          <Text className="font-bold text-gray-900 text-lg" numberOfLines={1}>{item.itemName || 'Item'}</Text>
          <Text className="text-gray-500 text-xs mt-1">QR ID: {item.qrId || '—'}</Text>
        </View>
        <View className={`px-3 py-1 rounded-full ${item.isLost ? 'bg-red-100' : 'bg-green-100'}`}>
          <Text className={`text-xs font-semibold ${item.isLost ? 'text-red-700' : 'text-green-700'}`}>{item.isLost ? 'Lost' : 'Safe'}</Text>
        </View>
      </View>

      <ScrollView className="flex-1" contentContainerStyle={{ padding: 24 }} showsVerticalScrollIndicator={false}>
        <Text className="text-lg font-bold text-gray-900 mb-4">Item Details</Text>
        <View className="bg-white rounded-2xl p-4 mb-4 border border-gray-100 shadow-sm">
          <Text className="text-xs font-semibold text-gray-500 mb-1">Category</Text>
          <Text className="text-gray-900 font-medium">{item.category}</Text>
        </View>
        <View className="bg-white rounded-2xl p-4 mb-4 border border-gray-100 shadow-sm">
          <Text className="text-xs font-semibold text-gray-500 mb-1">Description</Text>
          <Text className="text-gray-900 font-medium leading-5">{item.itemDescription || '—'}</Text>
        </View>
        {item.ownerNotes ? (
          <View className="bg-white rounded-2xl p-4 mb-4 border border-gray-100 shadow-sm">
            <Text className="text-xs font-semibold text-gray-500 mb-1">Owner Notes</Text>
            <Text className="text-gray-900 font-medium leading-5">{item.ownerNotes}</Text>
          </View>
        ) : null}
        <Text className="text-sm font-semibold text-gray-700 mb-2">Photos</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-6">
          <View className="flex-row items-center">
            {item.images.length === 0 && (
              <View className="w-40 h-40 rounded-2xl bg-gray-100 items-center justify-center mr-4">
                <Ionicons name="image-outline" size={32} color="#9CA3AF" />
              </View>
            )}
            {item.images.map((uri, i) => (
              <Image key={i} source={{ uri }} className="w-40 h-40 rounded-2xl bg-gray-200 mr-4" />
            ))}
          </View>
        </ScrollView>
      </ScrollView>

      <View className="bg-white border-t border-gray-100 px-6 pt-4 pb-8">
        <TouchableOpacity
          onPress={() => {
            if (!item.uid) { showAlert('Unavailable', 'Owner contact not available.'); return; }
            (navigation as any).navigate('Chat', {
              itemName: item.itemName,
              ownerName: 'Owner',
              qrId: item.qrId || '',
              ownerUid: item.uid,
              itemId: item.id,
            });
          }}
          style={{ borderRadius: 16 }}
        >
          <LinearGradient colors={['#F97316','#EA580C']} start={{x:0,y:0}} end={{x:1,y:0}} style={{ paddingVertical:16, borderRadius:16, alignItems:'center', flexDirection:'row', justifyContent:'center' }}>
            <Ionicons name="chatbubbles" size={20} color="#fff" />
            <Text className="text-white font-semibold ml-2">Contact Owner</Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>
      <AlertComponent />
    </View>
  );
}
