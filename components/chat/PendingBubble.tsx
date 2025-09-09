import React, { memo } from 'react';
import { View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const statusIcon = (status?: string) => {
  if (!status) return null;
  const color = status === 'read' ? '#2563EB' : '#9CA3AF';
  const name = status === 'pending' ? 'time-outline' : status === 'sent' ? 'checkmark-outline' : status === 'delivered' ? 'checkmark-done-outline' : 'checkmark-done';
  return <Ionicons name={name as any} size={14} color={color} />;
};

export interface PendingMessage {
  id: string;
  text: string;
  createdAt: Date;
}

function PendingBubbleBase({ pm }: { pm: PendingMessage }) {
  return (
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
}

export const PendingBubble = memo(PendingBubbleBase, (prev, next) => (
  prev.pm.id === next.pm.id && prev.pm.text === next.pm.text && prev.pm.createdAt.getTime() === next.pm.createdAt.getTime()
));
