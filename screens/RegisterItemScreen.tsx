import React, { useState } from 'react';
import { 
  View, 
  Text, 
  TextInput, 
  TouchableOpacity, 
  ScrollView, 
  StatusBar 
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { CommonActions } from '@react-navigation/native';
import { RootStackParamList } from '../types/navigation';
import { useStickersStore, useAuthStore } from '../store';
import { navigateToTab } from '../utils/navigation';
import { useCustomAlert } from '../components/CustomAlert';

type RegisterItemScreenNavigationProp = StackNavigationProp<RootStackParamList, 'RegisterItem'>;
type RegisterItemScreenRouteProp = RouteProp<RootStackParamList, 'RegisterItem'>;

export default function RegisterItemScreen() {
  const navigation = useNavigation<RegisterItemScreenNavigationProp>();
  const route = useRoute<RegisterItemScreenRouteProp>();
  const { addSticker } = useStickersStore();
  const { userProfile, user } = useAuthStore();
  const { showAlert, AlertComponent } = useCustomAlert();
  
  // Get QR code from navigation params
  const { qrCode } = route.params as { qrCode: string };
  
  const [itemName, setItemName] = useState('');
  const [itemDescription, setItemDescription] = useState('');
  const [category, setCategory] = useState('Personal Items');
  const [ownerNotes, setOwnerNotes] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const categories = [
    'Personal Items',
    'Electronics',
    'Bags',
    'Keys',
    'Jewelry',
    'Documents',
    'Sports Equipment',
    'Clothing',
    'Books',
    'Other'
  ];

  const generateQrId = (qrCode: string) => {
    // Extract or generate a user-friendly ID from QR code
    if (qrCode.includes('FYNDO-')) {
      return qrCode.replace('FYNDO-', 'FY');
    }
    // For other QR codes, generate a simple ID
    return `FY${qrCode.slice(-3).toUpperCase()}`;
  };

  const handleRegister = async () => {
    if (!itemName.trim()) {
      showAlert('Error', 'Please enter an item name');
      return;
    }

    if (!itemDescription.trim()) {
      showAlert('Error', 'Please enter an item description');
      return;
    }

    setIsLoading(true);

    try {
      const newSticker = {
        id: Date.now().toString(),
        qrCode: qrCode,
        qrId: generateQrId(qrCode),
        itemName: itemName.trim(),
        itemDescription: itemDescription.trim(),
        category: category,
        ownerName: userProfile?.displayName || user?.email?.split('@')[0] || 'Fyndo User',
        ownerNotes: ownerNotes.trim(),
        isLost: false,
        images: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      addSticker(newSticker);
      
      showAlert(
        '🎉 Item Successfully Registered!',
        `Your ${itemName} is now protected with Fyndo. If you ever lose it, anyone who finds it can scan the QR code and contact you directly through the app.`,
        [
          {
            text: 'View My Items',
            onPress: () => {
              navigateToTab(navigation, 'My Items');
            }
          },
          {
            text: 'Register Another Item',
            onPress: () => {
              navigateToTab(navigation, 'Scan');
            }
          }
        ]
      );
    } catch (error) {
      showAlert('Error', 'Failed to register item. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const CategoryButton = ({ cat }: { cat: string }) => (
    <TouchableOpacity
      className={`px-4 py-2 rounded-full mr-2 mb-2 ${
        category === cat 
          ? 'bg-orange-500' 
          : 'bg-gray-100 border border-gray-200'
      }`}
      onPress={() => setCategory(cat)}
    >
      <Text className={`${
        category === cat ? 'text-white font-semibold' : 'text-gray-600'
      }`}>
        {cat}
      </Text>
    </TouchableOpacity>
  );

  return (
    <View className="flex-1 bg-gray-50">
      <StatusBar barStyle="dark-content" backgroundColor="#F9FAFB" />
      
      {/* Header */}
      <View className="bg-white px-6 pt-12 pb-6 border-b border-gray-100">
        <View className="flex-row items-center mb-4">
          <TouchableOpacity 
            onPress={() => navigation.goBack()}
            className="w-10 h-10 rounded-full bg-gray-100 items-center justify-center mr-4"
          >
            <Ionicons name="arrow-back" size={20} color="#4B5563" />
          </TouchableOpacity>
          
          <View className="flex-1">
            <Text className="font-bold text-gray-900 text-xl">Register Your Item</Text>
            <Text className="text-sm text-gray-500">Protect your valuable belongings</Text>
          </View>
        </View>

        {/* QR Code Info */}
        <View className="bg-green-50 border border-green-200 rounded-2xl p-4">
          <View className="flex-row items-center">
            <View className="w-10 h-10 bg-green-100 rounded-lg items-center justify-center mr-3">
              <Ionicons name="qr-code" size={20} color="#10B981" />
            </View>
            <View className="flex-1">
              <Text className="font-semibold text-green-900">QR Code Scanned</Text>
              <Text className="text-sm text-green-600">ID: {generateQrId(qrCode)}</Text>
            </View>
            <Ionicons name="checkmark-circle" size={24} color="#10B981" />
          </View>
        </View>
      </View>

      <ScrollView className="flex-1 px-6 pt-6" showsVerticalScrollIndicator={false}>
        {/* Item Name */}
        <View className="mb-6">
          <Text className="text-lg font-semibold text-gray-900 mb-3">Item Name *</Text>
          <TextInput
            value={itemName}
            onChangeText={setItemName}
            placeholder="e.g., iPhone 15, Black Wallet, House Keys"
            placeholderTextColor="#9CA3AF"
            className="bg-white border border-gray-200 rounded-2xl px-4 py-4 text-gray-900"
            maxLength={50}
          />
        </View>

        {/* Item Description */}
        <View className="mb-6">
          <Text className="text-lg font-semibold text-gray-900 mb-3">Description *</Text>
          <TextInput
            value={itemDescription}
            onChangeText={setItemDescription}
            placeholder="Detailed description to help identify your item"
            placeholderTextColor="#9CA3AF"
            className="bg-white border border-gray-200 rounded-2xl px-4 py-4 text-gray-900"
            multiline
            numberOfLines={3}
            maxLength={200}
            style={{ textAlignVertical: 'top' }}
          />
          <Text className="text-xs text-gray-400 mt-2">
            {itemDescription.length}/200 characters
          </Text>
        </View>

        {/* Category */}
        <View className="mb-6">
          <Text className="text-lg font-semibold text-gray-900 mb-3">Category</Text>
          <View className="flex-row flex-wrap">
            {categories.map((cat) => (
              <CategoryButton key={cat} cat={cat} />
            ))}
          </View>
        </View>

        {/* Owner Notes */}
        <View className="mb-8">
          <Text className="text-lg font-semibold text-gray-900 mb-3">
            Additional Notes (Optional)
          </Text>
          <TextInput
            value={ownerNotes}
            onChangeText={setOwnerNotes}
            placeholder="Any special instructions for someone who finds this item"
            placeholderTextColor="#9CA3AF"
            className="bg-white border border-gray-200 rounded-2xl px-4 py-4 text-gray-900"
            multiline
            numberOfLines={2}
            maxLength={150}
            style={{ textAlignVertical: 'top' }}
          />
        </View>

        {/* Info Card */}
        <View className="bg-blue-50 border border-blue-200 rounded-2xl p-6 mb-8">
          <View className="flex-row items-center mb-3">
            <Ionicons name="information-circle" size={24} color="#3B82F6" />
            <Text className="text-lg font-bold text-blue-900 ml-2">How Fyndo Protection Works</Text>
          </View>
          <Text className="text-blue-700 leading-relaxed">
            By registering this item, you're creating a digital safety net. Attach the QR sticker to your item. 
            If you lose it, anyone who finds it can scan the code and contact you directly through Fyndo - 
            your personal information stays private!
          </Text>
        </View>
      </ScrollView>

      {/* Register Button */}
      <View className="bg-white px-6 py-4 border-t border-gray-100">
        <TouchableOpacity
          onPress={handleRegister}
          disabled={isLoading || !itemName.trim() || !itemDescription.trim()}
          className={`py-4 rounded-2xl ${
            isLoading || !itemName.trim() || !itemDescription.trim()
              ? 'bg-gray-300'
              : 'bg-orange-500'
          }`}
        >
          <Text className={`text-center font-bold text-lg ${
            isLoading || !itemName.trim() || !itemDescription.trim()
              ? 'text-gray-500'
              : 'text-white'
          }`}>
            {isLoading ? 'Registering...' : 'Register Item'}
          </Text>
        </TouchableOpacity>
      </View>
      <AlertComponent />
    </View>
  );
}
