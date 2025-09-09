import React, { memo } from 'react';
import { View, Text, TouchableOpacity, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface Props {
  ownerAvatar: string | null;
  ownerName?: string | null;
  itemName?: string | null;
  qrId?: string | null;
  isLost?: boolean;
  onBack?: () => void;
  onCall?: () => void;
  onWhatsApp?: () => void;
  onViewItem?: () => void;
}

function ChatHeaderBase({ ownerAvatar, ownerName, itemName, qrId, isLost, onBack, onCall, onWhatsApp, onViewItem }: Props) {
  return (
  <View className="bg-white px-4 pt-12 pb-4 border-b border-gray-100">
      <View className="flex-row items-center">
        <TouchableOpacity onPress={onBack} className="w-10 h-10 rounded-full bg-gray-100 items-center justify-center mr-4">
          <Ionicons name="arrow-back" size={20} color="#4B5563" />
        </TouchableOpacity>

        {ownerAvatar ? (
          <Image source={{ uri: ownerAvatar }} className="w-10 h-10 rounded-full mr-3" />
        ) : (
          <View className="w-10 h-10 rounded-full bg-gray-200 items-center justify-center mr-3">
            <Text className="text-sm font-semibold text-gray-600">{(ownerName||'?').charAt(0).toUpperCase()}</Text>
          </View>
        )}
        <View className="flex-1">
          <Text className="font-bold text-gray-900 text-base leading-tight mt-0.5">{ownerName}</Text>
          <Text className="text-[12px] text-gray-500 leading-tight mt-0.5">Item: {itemName}</Text>
          <View className="flex-row items-center mt-1 flex-wrap">
            {!!qrId && (
              <View className="mr-2 mb-1 px-2 py-1 rounded-full bg-gray-100 border border-gray-200">
                <Text className="text-[10px] text-gray-600">QR: {qrId}</Text>
              </View>
            )}
            {isLost && (
              <View className="mr-2 mb-1 px-2 py-1 rounded-full bg-red-100 border border-red-200">
                <Text className="text-[10px] text-red-700">Lost</Text>
              </View>
            )}
            {onViewItem && (
              <TouchableOpacity onPress={onViewItem} className="mr-2 mb-1 px-3 py-1 rounded-full bg-orange-50 border border-orange-200" accessibilityRole="button">
                <Text className="text-[11px] text-orange-600 font-semibold">View Item</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        <TouchableOpacity className="w-10 h-10 rounded-full bg-green-100 items-center justify-center ml-2" onPress={onCall}>
          <Ionicons name="call" size={20} color="#10B981" />
        </TouchableOpacity>

        <TouchableOpacity className="w-10 h-10 rounded-full bg-green-50 items-center justify-center ml-2" onPress={onWhatsApp}>
          <Ionicons name="logo-whatsapp" size={20} color="#059669" />
        </TouchableOpacity>
      </View>
    </View>
  );
}

export const ChatHeader = memo(ChatHeaderBase, (prev, next) => (
  prev.ownerAvatar === next.ownerAvatar && (prev.ownerName||'') === (next.ownerName||'') && (prev.itemName||'') === (next.itemName||'') && (prev.qrId||'') === (next.qrId||'') && !!prev.isLost === !!next.isLost
));
