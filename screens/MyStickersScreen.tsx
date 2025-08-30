import React from 'react';
import { View, Text, FlatList, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useStickersStore } from '../store';

export default function MyStickersScreen() {
  const { stickers, markAsLost, markAsFound } = useStickersStore();
  const navigation = useNavigation();

  const renderSticker = ({ item }: { item: any }) => (
    <TouchableOpacity 
      className="bg-white rounded-2xl p-4 mx-4 mb-4 shadow-sm border border-gray-100"
      onPress={() => {
        // Navigate to sticker details
        console.log('Navigate to sticker details:', item.id);
      }}
    >
      <View className="flex-row">
        <View className={`w-16 h-16 rounded-xl mr-4 items-center justify-center ${
          item.isLost ? 'bg-red-100' : 'bg-green-100'
        }`}>
          <Ionicons 
            name={item.isLost ? 'alert-circle' : 'checkmark-circle'} 
            size={24} 
            color={item.isLost ? '#EF4444' : '#10B981'} 
          />
        </View>
        
        <View className="flex-1">
          <View className="flex-row items-center justify-between mb-1">
            <Text className="text-lg font-semibold text-gray-900">{item.itemName}</Text>
            <View className={`px-2 py-1 rounded-lg ${
              item.isLost ? 'bg-red-50' : 'bg-green-50'
            }`}>
              <Text className={`text-xs font-medium ${
                item.isLost ? 'text-red-600' : 'text-green-600'
              }`}>
                {item.isLost ? 'Lost' : 'Safe'}
              </Text>
            </View>
          </View>
          
          <Text className="text-sm text-gray-500 mb-2">{item.category}</Text>
          <Text className="text-xs text-gray-400" numberOfLines={2}>
            {item.itemDescription}
          </Text>
          
          {item.isLost && item.lostLocation && (
            <Text className="text-xs text-red-500 mt-2">
              Lost at: {item.lostLocation}
            </Text>
          )}
        </View>
        
        <View className="items-end justify-between ml-2">
          <Text className="text-xs text-gray-400">
            QR: {item.qrCode}
          </Text>
          <TouchableOpacity
            className={`px-3 py-1 rounded-lg mt-2 ${
              item.isLost ? 'bg-green-100' : 'bg-red-100'
            }`}
            onPress={() => {
              if (item.isLost) {
                markAsFound(item.id);
              } else {
                // Open mark as lost modal
                console.log('Mark as lost:', item.id);
              }
            }}
          >
            <Text className={`text-xs font-medium ${
              item.isLost ? 'text-green-600' : 'text-red-600'
            }`}>
              {item.isLost ? 'Found!' : 'Lost?'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </TouchableOpacity>
  );

  if (stickers.length === 0) {
    return (
      <View className="flex-1 bg-gray-50 items-center justify-center px-8">
        <View className="w-32 h-32 bg-orange-100 rounded-full items-center justify-center mb-8">
          <Ionicons name="pricetag-outline" size={48} color="#F97316" />
        </View>
        <Text className="text-xl font-bold text-gray-900 mb-4 text-center">
          No protected items yet
        </Text>
        <Text className="text-gray-500 text-center mb-8 leading-6">
          Scan your Fyndo QR stickers to register and protect your valuable items from getting lost.
        </Text>
        <TouchableOpacity 
          className="bg-orange-500 px-8 py-4 rounded-2xl"
          onPress={() => {
            navigation.navigate('Scan' as never);
          }}
        >
          <Text className="text-white font-semibold text-lg">Register First Item</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-gray-50">
      {/* Header Stats */}
      <View className="bg-white px-4 py-4 border-b border-gray-100">
        <View className="flex-row justify-around">
          <View className="items-center">
            <Text className="text-2xl font-bold text-green-600">
              {stickers.filter(s => !s.isLost).length}
            </Text>
            <Text className="text-sm text-gray-500">Safe</Text>
          </View>
          <View className="items-center">
            <Text className="text-2xl font-bold text-red-600">
              {stickers.filter(s => s.isLost).length}
            </Text>
            <Text className="text-sm text-gray-500">Lost</Text>
          </View>
          <View className="items-center">
            <Text className="text-2xl font-bold text-gray-600">
              {stickers.length}
            </Text>
            <Text className="text-sm text-gray-500">Total</Text>
          </View>
        </View>
      </View>

      <FlatList
        data={stickers}
        renderItem={renderSticker}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingTop: 16, paddingBottom: 100 }}
        showsVerticalScrollIndicator={false}
      />
      
      {/* Add Sticker FAB */}
      <TouchableOpacity 
        className="absolute bottom-8 right-6 w-16 h-16 bg-orange-500 rounded-full items-center justify-center shadow-lg"
        onPress={() => {
          navigation.navigate('Scan' as never);
        }}
      >
        <Ionicons name="add" size={28} color="white" />
      </TouchableOpacity>
    </View>
  );
}
