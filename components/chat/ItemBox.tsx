import React, { memo } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface Props {
  isOpen: boolean;
  isLost?: boolean;
  name?: string | null;
  description?: string | null;
  category?: string | null;
  qrId?: string | null;
  pinned?: boolean;
  onToggle: () => void;
  onViewItem?: () => void;
}

function ItemBoxBase({ isOpen, isLost, name, description, category, qrId, pinned, onToggle, onViewItem }: Props) {
  return (
    <View className="mb-4">
      {pinned && (
        <View className="mb-2 self-start px-2 py-1 rounded-full bg-amber-100 border border-amber-200">
          <Text className="text-[10px] font-semibold text-amber-700">Pinned</Text>
        </View>
      )}
      <TouchableOpacity
        onPress={onToggle}
        activeOpacity={0.8}
        className={`rounded-2xl border ${isLost ? 'border-red-300 bg-red-50' : 'border-blue-200 bg-blue-50'} px-4 py-3 flex-row items-center`}
      >
        <View className={`w-10 h-10 ${isLost ? 'bg-red-100' : 'bg-blue-100'} rounded-lg items-center justify-center mr-3`}>
          <Ionicons name={isLost ? 'alert' : 'cube'} size={20} color={isLost ? '#DC2626' : '#3B82F6'} />
        </View>
        <View className="flex-1">
          <Text className={`font-semibold ${isLost ? 'text-red-900' : 'text-blue-900'}`}>{name || 'Item'}</Text>
          <Text className={`text-xs ${isLost ? 'text-red-600' : 'text-blue-600'}`}>QR ID: {qrId || '—'}{isLost ? ' • Lost' : ''}</Text>
        </View>
        <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={18} color={isLost ? '#B91C1C' : '#1D4ED8'} />
      </TouchableOpacity>
      {isOpen && (
        <View className={`mt-3 rounded-2xl border ${isLost ? 'border-red-200 bg-white' : 'border-blue-100 bg-white'} p-4`}>
          <Text className="text-xs font-semibold text-gray-500 mb-1">Description</Text>
          <Text className="text-gray-800 text-sm leading-5 mb-3">{description || 'No description provided.'}</Text>
          {category && (
            <View className="flex-row items-center mb-3">
              <View className="px-2 py-1 rounded-full bg-gray-100 mr-2">
                <Text className="text-[10px] font-medium text-gray-600">{category}</Text>
              </View>
            </View>
          )}
          <View className="flex-row">
            <TouchableOpacity className="mr-3 flex-1 rounded-xl bg-orange-500 items-center justify-center py-2" onPress={onViewItem}>
              <Text className="text-white text-sm font-semibold">View Item</Text>
            </TouchableOpacity>
            <TouchableOpacity className="flex-1 rounded-xl bg-gray-800 items-center justify-center py-2" onPress={onToggle}>
              <Text className="text-white text-sm font-semibold">Hide</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

export const ItemBox = memo(ItemBoxBase, (prev, next) => (
  prev.isOpen === next.isOpen && prev.isLost === next.isLost && (prev.name||'') === (next.name||'') && (prev.description||'') === (next.description||'') && (prev.category||'') === (next.category||'') && (prev.qrId||'') === (next.qrId||'') && prev.pinned === next.pinned
));
