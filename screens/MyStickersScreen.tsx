import React, { useState, useMemo } from 'react';
import { View, Text, FlatList, TouchableOpacity, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useStickersStore } from '../store';
import { useResponsive } from '../hooks/useResponsive';

export default function MyStickersScreen() {
  const { stickers, markAsLost, markAsFound } = useStickersStore();
  const { scale, isSmallPhone } = useResponsive();
  const [sortKey, setSortKey] = useState<'created' | 'name' | 'status'>('created');
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const sorted = useMemo(() => {
    const arr = [...stickers];
    switch (sortKey) {
      case 'name':
        arr.sort((a, b) => a.itemName.localeCompare(b.itemName));
        break;
      case 'status':
        arr.sort((a, b) => Number(b.isLost) - Number(a.isLost));
        break;
      default:
        arr.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    }
    return arr;
  }, [stickers, sortKey]);

  const paged = useMemo(() => sorted.slice(0, page * pageSize), [sorted, page]);
  const navigation = useNavigation();

  const renderSticker = ({ item }: { item: any }) => (
    <TouchableOpacity onPress={() => (navigation as any).navigate('ItemDetail', { stickerId: item.id })} className="bg-white rounded-2xl mx-4 shadow-sm border border-gray-100" style={{ padding: scale(16), marginBottom: scale(16) }}>
      <View className="flex-row">
        {item.images?.length ? (
          <Image source={{ uri: item.images[0] }} style={{ width: scale(64), height: scale(64), borderRadius: scale(16), marginRight: scale(16) }} />
        ) : (
          <View className={`${item.isLost ? 'bg-red-100' : 'bg-green-100'} items-center justify-center`} style={{ width: scale(64), height: scale(64), borderRadius: scale(16), marginRight: scale(16) }}>
            <Ionicons name={item.isLost ? 'alert-circle' : 'cube-outline'} size={scale(24)} color={item.isLost ? '#EF4444' : '#10B981'} />
          </View>
        )}
        <View style={{ flex: 1 }}>
          <View className="flex-row items-center justify-between" style={{ marginBottom: scale(4) }}>
            <Text className="font-semibold text-gray-900" style={{ fontSize: scale(16) }}>{item.itemName}</Text>
            <View className={`${item.isLost ? 'bg-red-50' : 'bg-green-50'} rounded-lg`} style={{ paddingHorizontal: scale(6), paddingVertical: scale(4) }}>
              <Text className={item.isLost ? 'text-red-600' : 'text-green-600'} style={{ fontSize: scale(10), fontWeight: '600' }}>{item.isLost ? 'Lost' : 'Safe'}</Text>
            </View>
          </View>
          <Text className="text-gray-500" style={{ fontSize: scale(12), marginBottom: scale(4) }}>{item.category}</Text>
          <Text className="text-gray-400" numberOfLines={2} style={{ fontSize: scale(10) }}>{item.itemDescription}</Text>
        </View>
        <View className="items-end justify-between" style={{ marginLeft: scale(8) }}>
          <Text className="text-gray-400" style={{ fontSize: scale(10) }}>QR: {item.qrCode}</Text>
          <TouchableOpacity onPress={() => { item.isLost ? markAsFound(item.id) : markAsLost(item.id, new Date()); }} className={`${item.isLost ? 'bg-green-100' : 'bg-red-100'} rounded-lg`} style={{ paddingHorizontal: scale(10), paddingVertical: scale(6), marginTop: scale(8) }}>
            <Text className={item.isLost ? 'text-green-600' : 'text-red-600'} style={{ fontSize: scale(10), fontWeight: '600' }}>{item.isLost ? 'Found!' : 'Lost?'}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </TouchableOpacity>
  );

  if (stickers.length === 0) {
    return (
      <View className="flex-1 bg-gray-50 items-center justify-center" style={{ paddingHorizontal: scale(32) }}>
        <View className="bg-orange-100 rounded-full items-center justify-center" style={{ width: scale(128), height: scale(128), marginBottom: scale(32) }}>
          <Ionicons name="pricetag-outline" size={scale(48)} color="#F97316" />
        </View>
        <Text className="font-bold text-gray-900 text-center" style={{ fontSize: scale(20), marginBottom: scale(16) }}>No protected items yet</Text>
        <Text className="text-gray-500 text-center" style={{ fontSize: scale(12), lineHeight: scale(18), marginBottom: scale(32) }}>
          Scan your Fyndo QR stickers to register and protect your valuable items from getting lost.
        </Text>
        <TouchableOpacity className="bg-orange-500 rounded-2xl" style={{ paddingHorizontal: scale(32), paddingVertical: scale(16) }} onPress={() => navigation.navigate('Scan' as never)}>
          <Text className="text-white font-semibold" style={{ fontSize: scale(14) }}>Register First Item</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-gray-50">
      {/* Header Stats */}
      <View className="bg-white border-b border-gray-100" style={{ paddingHorizontal: scale(16), paddingVertical: scale(16) }}>
        <View className="flex-row justify-around">
          <View className="items-center">
            <Text className="font-bold text-green-600" style={{ fontSize: scale(24) }}>{stickers.filter(s => !s.isLost).length}</Text>
            <Text className="text-gray-500" style={{ fontSize: scale(12) }}>Safe</Text>
          </View>
          <View className="items-center">
            <Text className="font-bold text-red-600" style={{ fontSize: scale(24) }}>{stickers.filter(s => s.isLost).length}</Text>
            <Text className="text-gray-500" style={{ fontSize: scale(12) }}>Lost</Text>
          </View>
          <View className="items-center">
            <Text className="font-bold text-gray-600" style={{ fontSize: scale(24) }}>{stickers.length}</Text>
            <Text className="text-gray-500" style={{ fontSize: scale(12) }}>Total</Text>
          </View>
        </View>
      </View>

      {/* Sorting Controls */}
      <View className="flex-row bg-white border-b border-gray-100" style={{ paddingHorizontal: scale(16), paddingTop: scale(12), paddingBottom: scale(8) }}>
        {([{ key: 'created', label: 'Recent' }, { key: 'name', label: 'Name' }, { key: 'status', label: 'Status' }] as const).map(opt => (
          <TouchableOpacity key={opt.key} onPress={() => { setSortKey(opt.key); setPage(1); }} className={`${sortKey === opt.key ? 'bg-orange-500' : 'bg-gray-200'} rounded-full`} style={{ marginRight: scale(12), paddingHorizontal: scale(12), paddingVertical: scale(8) }}>
            <Text className={sortKey === opt.key ? 'text-white' : 'text-gray-700'} style={{ fontSize: scale(11), fontWeight: '600' }}>{opt.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <FlatList
        data={paged}
        renderItem={renderSticker}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingTop: scale(16), paddingBottom: scale(120) }}
        showsVerticalScrollIndicator={false}
        onEndReachedThreshold={0.3}
        onEndReached={() => { if (paged.length < sorted.length) setPage(p => p + 1); }}
        ListFooterComponent={paged.length < sorted.length ? (
          <View style={{ paddingVertical: scale(16), alignItems: 'center' }}>
            <Text className="text-gray-500" style={{ fontSize: scale(12) }}>Loading more...</Text>
          </View>
        ) : null}
      />
      
      {/* Add Sticker FAB */}
      <TouchableOpacity onPress={() => navigation.navigate('Scan' as never)} className="bg-orange-500 rounded-full items-center justify-center shadow-lg" style={{ position: 'absolute', bottom: scale(32), right: scale(24), width: scale(64), height: scale(64) }}>
        <Ionicons name="add" size={scale(28)} color="white" />
      </TouchableOpacity>
    </View>
  );
}
