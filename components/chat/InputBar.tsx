import React, { memo } from 'react';
import { View, Text, TextInput, TouchableOpacity, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface Props {
  value: string;
  onChange: (t: string) => void;
  onSend: () => void;
  sharedReady: boolean;
  insetsBottom: number;
  needsExtraLift: boolean;
  kbHeight: number;
  menuBarGuess: number;
  onFocus?: () => void;
  inputHeight: number;
  setInputHeight: (h: number) => void;
  onAttachPress?: () => void;
  attachActive?: boolean;
  attachLabel?: string;
  onAttachRemove?: () => void;
}

function InputBarBase({ value, onChange, onSend, sharedReady, insetsBottom, needsExtraLift, kbHeight, menuBarGuess, onFocus, inputHeight, setInputHeight, onAttachPress, attachActive, attachLabel, onAttachRemove }: Props) {
  return (
    <View
      className="bg-white px-4 pt-2 pb-3 border-t border-gray-100"
      style={{
        paddingBottom: Math.max(
          16,
          (insetsBottom || 0) + (needsExtraLift ? Math.max(0, kbHeight - (insetsBottom || 0)) + menuBarGuess : 0)
        ),
      }}
    >
      {attachActive ? (
        <View className="mb-2 self-start flex-row items-center rounded-full bg-orange-50 border border-orange-200 pl-3 pr-1 py-1.5">
          <Ionicons name="pricetag" size={14} color="#EA580C" />
          <Text className="ml-1 text-[12px] text-orange-800" numberOfLines={1}>{attachLabel || 'Item attached'}</Text>
          {onAttachRemove ? (
            <TouchableOpacity
              onPress={onAttachRemove}
              accessibilityRole="button"
              hitSlop={{ top: 8, right: 8, bottom: 8, left: 4 }}
              className="ml-2 w-6 h-6 rounded-full bg-orange-100 items-center justify-center"
            >
              <Ionicons name="close" size={12} color="#9A3412" />
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}
      <View className="flex-row items-center space-x-3">
        <TouchableOpacity onPress={onAttachPress} disabled={!onAttachPress} className={`w-10 h-10 ${attachActive ? 'bg-orange-100' : 'bg-gray-100'} rounded-full items-center justify-center`}>
          <Ionicons name="pricetag" size={18} color={attachActive ? '#F97316' : '#6B7280'} />
        </TouchableOpacity>
        <TouchableOpacity className="w-10 h-10 bg-gray-100 rounded-full items-center justify-center">
          <Ionicons name="camera" size={20} color="#6B7280" />
        </TouchableOpacity>
        
        <View className="flex-1 bg-gray-100 rounded-2xl px-4 py-3">
          <TextInput
            value={value}
            onChangeText={onChange}
            placeholder="Type a message..."
            placeholderTextColor="#9CA3AF"
            multiline
            maxLength={500}
            onFocus={onFocus}
            onContentSizeChange={e => {
              const h = e.nativeEvent.contentSize.height;
              const next = Math.min(120, Math.max(48, h + 8));
              if (next !== inputHeight) setInputHeight(next);
            }}
            style={{ height: inputHeight }}
            textAlignVertical="top"
            className="text-gray-900"
          />
        </View>

        <TouchableOpacity 
          onPress={onSend}
          className={`w-10 h-10 rounded-full items-center justify-center ${
            value.trim() ? 'bg-orange-500' : 'bg-gray-200'
          }`}
          disabled={!value.trim()}
        >
          <Ionicons 
            name={sharedReady ? 'send' : 'lock-open'} 
            size={18} 
            color={value.trim() ? 'white' : '#9CA3AF'} 
          />
        </TouchableOpacity>
      </View>
    </View>
  );
}

export const InputBar = memo(InputBarBase, (prev, next) => (
  prev.value === next.value &&
  prev.sharedReady === next.sharedReady &&
  prev.insetsBottom === next.insetsBottom &&
  prev.needsExtraLift === next.needsExtraLift &&
  prev.kbHeight === next.kbHeight &&
  prev.menuBarGuess === next.menuBarGuess &&
  prev.inputHeight === next.inputHeight &&
  prev.attachActive === next.attachActive &&
  (prev.attachLabel || '') === (next.attachLabel || '')
));
