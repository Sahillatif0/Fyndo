import React, { useState, useRef, useEffect } from 'react';
import { 
  View, 
  Text, 
  TextInput, 
  TouchableOpacity, 
  ScrollView, 
  StatusBar,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';

interface Message {
  id: string;
  text: string;
  timestamp: Date;
  isOwn: boolean;
  senderName: string;
}

export default function ChatScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const scrollViewRef = useRef<ScrollView>(null);
  
  // Get item info from navigation params
  const { itemName, ownerName, qrId } = route.params as {
    itemName: string;
    ownerName: string;
    qrId: string;
  };

  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      text: `Hi! I found your ${itemName}. I scanned the QR code and wanted to contact you to return it.`,
      timestamp: new Date(Date.now() - 5000),
      isOwn: true,
      senderName: 'You'
    },
    {
      id: '2',
      text: 'Oh my god, thank you so much! I was looking everywhere for it. Where did you find it?',
      timestamp: new Date(Date.now() - 3000),
      isOwn: false,
      senderName: ownerName
    },
    {
      id: '3',
      text: 'I found it at the coffee shop on Main Street. The staff had it behind the counter.',
      timestamp: new Date(Date.now() - 1000),
      isOwn: true,
      senderName: 'You'
    }
  ]);

  useEffect(() => {
    // Scroll to bottom when messages change
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 100);
  }, [messages]);

  const sendMessage = () => {
    if (message.trim()) {
      const newMessage: Message = {
        id: Date.now().toString(),
        text: message.trim(),
        timestamp: new Date(),
        isOwn: true,
        senderName: 'You'
      };
      
      setMessages(prev => [...prev, newMessage]);
      setMessage('');
      
      // Simulate owner reply after a delay
      setTimeout(() => {
        const replies = [
          "Thanks for letting me know!",
          "That's perfect, I can pick it up today.",
          "You're a lifesaver!",
          "Can we meet there in an hour?",
          "I really appreciate this!"
        ];
        const randomReply = replies[Math.floor(Math.random() * replies.length)];
        
        const ownerReply: Message = {
          id: (Date.now() + 1).toString(),
          text: randomReply,
          timestamp: new Date(),
          isOwn: false,
          senderName: ownerName
        };
        
        setMessages(prev => [...prev, ownerReply]);
      }, 2000);
    }
  };

  const MessageBubble = ({ msg }: { msg: Message }) => (
    <View className={`mb-4 ${msg.isOwn ? 'items-end' : 'items-start'}`}>
      <View className={`max-w-[80%] px-4 py-3 rounded-2xl ${
        msg.isOwn 
          ? 'bg-orange-500 rounded-br-md' 
          : 'bg-white border border-gray-200 rounded-bl-md'
      }`}>
        <Text className={`${msg.isOwn ? 'text-white' : 'text-gray-900'}`}>
          {msg.text}
        </Text>
      </View>
      <Text className="text-xs text-gray-400 mt-1 px-2">
        {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
      </Text>
    </View>
  );

  return (
    <View className="flex-1 bg-gray-50">
      <StatusBar barStyle="dark-content" backgroundColor="#F9FAFB" />
      
      {/* Header */}
      <View className="bg-white px-4 pt-12 pb-4 border-b border-gray-100">
        <View className="flex-row items-center">
          <TouchableOpacity 
            onPress={() => navigation.goBack()}
            className="w-10 h-10 rounded-full bg-gray-100 items-center justify-center mr-4"
          >
            <Ionicons name="arrow-back" size={20} color="#4B5563" />
          </TouchableOpacity>
          
          <View className="flex-1">
            <Text className="font-bold text-gray-900 text-lg">{ownerName}</Text>
            <Text className="text-sm text-gray-500">Found: {itemName}</Text>
          </View>

          <TouchableOpacity className="w-10 h-10 rounded-full bg-green-100 items-center justify-center ml-2">
            <Ionicons name="call" size={20} color="#10B981" />
          </TouchableOpacity>
          
          <TouchableOpacity className="w-10 h-10 rounded-full bg-blue-100 items-center justify-center ml-2">
            <Ionicons name="videocam" size={20} color="#3B82F6" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Messages */}
      <KeyboardAvoidingView 
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView 
          ref={scrollViewRef}
          className="flex-1 px-4 pt-4"
          showsVerticalScrollIndicator={false}
        >
          {/* Item Info */}
          <View className="bg-blue-50 border border-blue-200 rounded-2xl p-4 mb-6">
            <View className="flex-row items-center mb-2">
              <View className="w-10 h-10 bg-blue-100 rounded-lg items-center justify-center mr-3">
                <Ionicons name="cube" size={20} color="#3B82F6" />
              </View>
              <View className="flex-1">
                <Text className="font-semibold text-blue-900">{itemName}</Text>
                <Text className="text-sm text-blue-600">QR ID: {qrId}</Text>
              </View>
            </View>
            <Text className="text-sm text-blue-700">
              This conversation is about returning this lost item. Please coordinate pickup details.
            </Text>
          </View>

          {/* Messages List */}
          {messages.map(msg => (
            <MessageBubble key={msg.id} msg={msg} />
          ))}
        </ScrollView>

        {/* Message Input */}
        <View className="bg-white px-4 py-3 border-t border-gray-100">
          <View className="flex-row items-center space-x-3">
            <TouchableOpacity className="w-10 h-10 bg-gray-100 rounded-full items-center justify-center">
              <Ionicons name="camera" size={20} color="#6B7280" />
            </TouchableOpacity>
            
            <View className="flex-1 bg-gray-100 rounded-2xl px-4 py-3">
              <TextInput
                value={message}
                onChangeText={setMessage}
                placeholder="Type a message..."
                placeholderTextColor="#9CA3AF"
                multiline
                maxLength={500}
                className="text-gray-900 max-h-20"
              />
            </View>

            <TouchableOpacity 
              onPress={sendMessage}
              className={`w-10 h-10 rounded-full items-center justify-center ${
                message.trim() ? 'bg-orange-500' : 'bg-gray-200'
              }`}
              disabled={!message.trim()}
            >
              <Ionicons 
                name="send" 
                size={18} 
                color={message.trim() ? 'white' : '#9CA3AF'} 
              />
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
