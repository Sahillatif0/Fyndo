import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, KeyboardAvoidingView, Platform, Keyboard } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useStickersStore, useAuthStore } from '../store';
import { useCustomAlert } from '../components/CustomAlert';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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

export default function ItemDetailsScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { addSticker } = useStickersStore();
  const { userProfile, user } = useAuthStore();
  const { showAlert, AlertComponent } = useCustomAlert();
  
  const [formData, setFormData] = useState({
    itemName: '',
    category: categories[0],
    itemDescription: '',
    ownerNotes: '',
    qrCode: '',
  });
  const [isLoading, setIsLoading] = useState(false);
  const [kbHeight, setKbHeight] = useState(0);
  const needsExtraLift = Platform.OS === 'android' && (typeof Platform.Version === 'number' ? Platform.Version <= 30 : true);

  useEffect(() => {
    if (!needsExtraLift) return;
    const showSub = Keyboard.addListener('keyboardDidShow', e => setKbHeight(e.endCoordinates?.height || 0));
    const hideSub = Keyboard.addListener('keyboardDidHide', () => setKbHeight(0));
    return () => { showSub.remove(); hideSub.remove(); };
  }, [needsExtraLift]);

  const handleSave = async () => {
    if (!formData.itemName.trim()) {
      showAlert('Error', 'Please enter an item name');
      return;
    }

    if (!formData.itemDescription.trim()) {
      showAlert('Error', 'Please enter a description');
      return;
    }

    setIsLoading(true);

    try {
      const generateQrId = (qrCode: string) => {
        if (qrCode.includes('FYNDO-')) {
          return qrCode.replace('FYNDO-', 'FY');
        }
        return `FY${Date.now().toString().slice(-3)}`;
      };

      const finalQrCode = formData.qrCode || `FYNDO-${Date.now()}`;

      const newSticker = {
        id: Date.now().toString(),
        qrCode: finalQrCode,
        qrId: generateQrId(finalQrCode),
        itemName: formData.itemName.trim(),
        itemDescription: formData.itemDescription.trim(),
        category: formData.category,
        ownerName: userProfile?.displayName || user?.email?.split('@')[0] || 'Fyndo User',
        ownerNotes: formData.ownerNotes.trim(),
        isLost: false,
        images: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      addSticker(newSticker);
      
      showAlert(
        'Success!',
        'Item has been registered and is now protected with Fyndo',
        [
          {
            text: 'OK',
            onPress: () => navigation.goBack(),
          },
        ]
      );
    } catch (error) {
      showAlert('Error', 'Failed to save item. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const FormField = ({ 
    label, 
    placeholder, 
    value, 
    onChangeText, 
    multiline = false,
    icon 
  }: {
    label: string;
    placeholder: string;
    value: string;
    onChangeText: (text: string) => void;
    multiline?: boolean;
    icon: string;
  }) => (
    <View className="mb-6">
      <Text className="text-base font-semibold text-gray-900 mb-3">{label}</Text>
      <View className="bg-white rounded-2xl border border-gray-100 flex-row items-start px-4 py-4">
        <Ionicons name={icon as any} size={20} color="#9CA3AF" style={{ marginTop: 2 }} />
        <TextInput
          placeholder={placeholder}
          placeholderTextColor="#9CA3AF"
          value={value}
          onChangeText={onChangeText}
          multiline={multiline}
          className={`flex-1 ml-3 text-gray-900 font-medium ${multiline ? 'min-h-[80px]' : ''}`}
          textAlignVertical={multiline ? 'top' : 'center'}
        />
      </View>
    </View>
  );

  const CategorySelector = () => (
    <View className="mb-6">
      <Text className="text-base font-semibold text-gray-900 mb-3">Category</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {categories.map((category) => (
          <TouchableOpacity
            key={category}
            className={`mr-3 px-4 py-3 rounded-2xl border ${
              formData.category === category
                ? 'bg-orange-500 border-orange-500'
                : 'bg-white border-gray-200'
            }`}
            onPress={() => setFormData({ ...formData, category })}
          >
            <Text
              className={`font-medium ${
                formData.category === category ? 'text-white' : 'text-gray-700'
              }`}
            >
              {category}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? (insets.top || 0) + 12 : 0}>
    <View className="flex-1 bg-gray-50">
      {/* Header */}
      <View className="bg-white px-6 pt-12 pb-6 rounded-b-3xl shadow-sm">
        <View className="flex-row items-center justify-between mb-4">
          <TouchableOpacity 
            className="w-10 h-10 bg-gray-100 rounded-full items-center justify-center"
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={20} color="#4B5563" />
          </TouchableOpacity>
          <Text className="text-xl font-bold text-gray-900">Register Item</Text>
          <View className="w-10 h-10" />
        </View>
        <Text className="text-gray-500 text-center">
          Add details to protect your valuable item
        </Text>
      </View>

      <ScrollView className="flex-1 px-6 pt-6" showsVerticalScrollIndicator={false}>
        <FormField
          label="Item Name"
          placeholder="Enter item name"
          value={formData.itemName}
          onChangeText={(text) => setFormData({ ...formData, itemName: text })}
          icon="cube-outline"
        />

        <CategorySelector />

        <FormField
          label="Description"
          placeholder="Describe your item..."
          value={formData.itemDescription}
          onChangeText={(text) => setFormData({ ...formData, itemDescription: text })}
          multiline={true}
          icon="document-text-outline"
        />

        <FormField
          label="Owner Notes (Optional)"
          placeholder="Any additional notes..."
          value={formData.ownerNotes}
          onChangeText={(text) => setFormData({ ...formData, ownerNotes: text })}
          multiline={true}
          icon="create-outline"
        />

        <FormField
          label="QR Code (Optional)"
          placeholder="QR code data or leave empty for auto-generation"
          value={formData.qrCode}
          onChangeText={(text) => setFormData({ ...formData, qrCode: text })}
          icon="qr-code-outline"
        />

        {/* Image Upload Section */}
        <View className="mb-6">
          <Text className="text-base font-semibold text-gray-900 mb-3">Photos (Optional)</Text>
          <TouchableOpacity className="bg-white rounded-2xl border-2 border-dashed border-gray-300 p-8 items-center">
            <View className="w-12 h-12 bg-gray-100 rounded-full items-center justify-center mb-3">
              <Ionicons name="camera-outline" size={24} color="#9CA3AF" />
            </View>
            <Text className="text-gray-500 font-medium">Add Photos</Text>
            <Text className="text-gray-400 text-sm mt-1">Tap to take or select photos</Text>
          </TouchableOpacity>
        </View>

        {/* Save Button */}
        <TouchableOpacity
          className={`bg-orange-500 rounded-2xl py-4 mb-8 ${isLoading ? 'opacity-50' : ''}`}
          onPress={handleSave}
          disabled={isLoading}
        >
          <Text className="text-white font-bold text-lg text-center">
            {isLoading ? 'Registering...' : 'Register Item'}
          </Text>
        </TouchableOpacity>
        
        <View className="h-20" />
      </ScrollView>
      {/* Legacy Android spacer */}
  {needsExtraLift && kbHeight > 0 && (
        <View style={{ height: Math.max(0, kbHeight - (insets.bottom || 0)) }} />
      )}
      <AlertComponent />
    </View>
    </KeyboardAvoidingView>
  );
}
