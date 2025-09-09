import React, { memo } from 'react';
import { View, Text, TouchableOpacity, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export type Message = {
  id: string;
  text: string;
  timestamp: Date;
  isOwn: boolean;
  senderName: string;
  status?: 'pending' | 'sent' | 'delivered' | 'read';
  itemRef?: { itemId?: string; itemName?: string; ownerUid?: string; qrId?: string; image?: string | null };
};

export const statusIcon = (status?: string) => {
  if (!status) return null;
  const color = status === 'read' ? '#2563EB' : '#9CA3AF';
  const name = status === 'pending' ? 'time-outline' : status === 'sent' ? 'checkmark-outline' : status === 'delivered' ? 'checkmark-done-outline' : 'checkmark-done';
  return <Ionicons name={name as any} size={14} color={color} />;
};

interface Props {
  msg: Message;
  ownerAvatar: string | null;
  ownerName?: string | null;
  onDelete?: (id: string, text: string) => void; // delete for everyone (own msgs)
  onHidePeer?: (id: string, text: string) => void; // delete for me (peer msgs)
}

function MessageBubbleBase({ msg, ownerAvatar, ownerName, onDelete, onHidePeer }: Props) {
  if (msg.isOwn) {
    return (
      <View className="mb-4 items-end">
  <TouchableOpacity
          activeOpacity={0.75}
          delayLongPress={400}
          onLongPress={() => { if (msg.isOwn && onDelete) onDelete(msg.id, msg.text); }}
          className={`max-w-[80%] px-4 py-3 rounded-2xl bg-orange-500 rounded-br-md`}
        >
          <Text className={`text-white ${msg.text==='Message deleted' ? 'italic opacity-60' : ''}`}>{msg.text}</Text>
          {msg.itemRef && msg.text !== 'Message deleted' && (
            <View className="mt-2 rounded-2xl p-3 border bg-orange-600/15 border-orange-400/30">
              <View className="flex-row items-center justify-between mb-2">
                <View className="flex-row items-center">
                  <View className="w-7 h-7 rounded-full bg-orange-500 items-center justify-center">
                    <Ionicons name="pricetag" size={14} color="#fff" />
                  </View>
                  <Text className="ml-2 text-xs text-white/90">Attached lost item</Text>
                </View>
                {!!msg.itemRef.qrId && (
                  <View className="px-2 py-1 rounded-full bg-white/20">
                    <Text className="text-[10px] font-semibold text-white">QR {msg.itemRef.qrId}</Text>
                  </View>
                )}
              </View>
              {msg.itemRef.image ? (
                <View className="flex-row items-center">
                  <Image source={{ uri: msg.itemRef.image }} style={{ width: 44, height: 44, borderRadius: 10, backgroundColor: '#e5e7eb' }} />
                  <Text className="ml-3 font-semibold text-white" numberOfLines={1}>
                    {msg.itemRef.itemName || 'Item'}
                  </Text>
                </View>
              ) : (
                <Text className="font-semibold text-white">{msg.itemRef.itemName || 'Item'}</Text>
              )}
            </View>
          )}
        </TouchableOpacity>
        <View className="flex-row items-center mt-1 px-2 space-x-1">
          <Text className="text-xs text-gray-400">{msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text>
          {statusIcon(msg.status)}
        </View>
      </View>
    );
  }
  return (
    <View className="mb-4 flex-row items-end max-w-[90%] self-start">
      <View className="mr-2">
        {ownerAvatar ? (
          <Image source={{ uri: ownerAvatar }} className="w-8 h-8 rounded-full" />
        ) : (
          <View className="w-8 h-8 rounded-full bg-gray-300 items-center justify-center">
            <Text className="text-xs font-semibold text-gray-700">{(ownerName||'?').charAt(0).toUpperCase()}</Text>
          </View>
        )}
      </View>
      <View>
        <TouchableOpacity
          activeOpacity={0.75}
          delayLongPress={400}
          onLongPress={() => { if (!msg.isOwn && onHidePeer) onHidePeer(msg.id, msg.text); }}
          className={`max-w-[100%] px-4 py-3 rounded-2xl bg-white border border-gray-200 rounded-bl-md`}
        >
          <Text className={`text-gray-900 ${msg.text==='Message deleted' ? 'italic opacity-60' : ''}`}>{msg.text}</Text>
          {msg.itemRef && msg.text !== 'Message deleted' && (
            <View className="mt-2 rounded-2xl p-3 border bg-gray-50 border-gray-200">
              <View className="flex-row items-center justify-between mb-2">
                <View className="flex-row items-center">
                  <View className="w-7 h-7 rounded-full bg-gray-200 items-center justify-center">
                    <Ionicons name="pricetag" size={14} color="#6B7280" />
                  </View>
                  <Text className="ml-2 text-xs text-gray-600">Attached lost item</Text>
                </View>
                {!!msg.itemRef.qrId && (
                  <View className="px-2 py-1 rounded-full bg-gray-200">
                    <Text className="text-[10px] font-semibold text-gray-700">QR {msg.itemRef.qrId}</Text>
                  </View>
                )}
              </View>
              {msg.itemRef.image ? (
                <View className="flex-row items-center">
                  <Image source={{ uri: msg.itemRef.image }} style={{ width: 44, height: 44, borderRadius: 10, backgroundColor: '#e5e7eb' }} />
                  <Text className="ml-3 font-semibold text-gray-900" numberOfLines={1}>
                    {msg.itemRef.itemName || 'Item'}
                  </Text>
                </View>
              ) : (
                <Text className="font-semibold text-gray-900">{msg.itemRef.itemName || 'Item'}</Text>
              )}
            </View>
          )}
        </TouchableOpacity>
        <View className="flex-row items-center mt-1 px-2 space-x-1">
          <Text className="text-xs text-gray-400">{msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text>
        </View>
      </View>
    </View>
  );
}

export const MessageBubble = memo(MessageBubbleBase, (prev, next) => {
  const a = prev.msg, b = next.msg;
  return (
    a.id === b.id && a.text === b.text && a.isOwn === b.isOwn && a.status === b.status && a.timestamp.getTime() === b.timestamp.getTime() &&
    prev.ownerAvatar === next.ownerAvatar && (prev.ownerName || '') === (next.ownerName || '')
  );
});
