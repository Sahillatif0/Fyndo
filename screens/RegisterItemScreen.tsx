import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, StatusBar, Image, KeyboardAvoidingView, Platform, Keyboard } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { CommonActions } from '@react-navigation/native';
import { RootStackParamList } from '../types/navigation';
import { useStickersStore, useAuthStore } from '../store';
import * as ImagePicker from 'expo-image-picker';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '../config/firebase';
import { navigateToTab } from '../utils/navigation';
import { useCustomAlert } from '../components/CustomAlert';
import { useResponsive } from '../hooks/useResponsive';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type RegisterItemScreenNavigationProp = StackNavigationProp<RootStackParamList, 'RegisterItem'>;
type RegisterItemScreenRouteProp = RouteProp<RootStackParamList, 'RegisterItem'>;

export default function RegisterItemScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<RegisterItemScreenNavigationProp>();
  const { isSmallPhone, scale } = useResponsive();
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
  const [images, setImages] = useState<string[]>([]);
  const [picking, setPicking] = useState(false);
  const [kbHeight, setKbHeight] = useState(0);
  const needsExtraLift = Platform.OS === 'android' && (typeof Platform.Version === 'number' ? Platform.Version <= 30 : true);

  useEffect(() => {
    if (!needsExtraLift) return;
    const showSub = Keyboard.addListener('keyboardDidShow', e => setKbHeight(e.endCoordinates?.height || 0));
    const hideSub = Keyboard.addListener('keyboardDidHide', () => setKbHeight(0));
    return () => { showSub.remove(); hideSub.remove(); };
  }, [needsExtraLift]);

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

  const pickFromGallery = async () => {
    if (picking) return; setPicking(true);
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') { showAlert('Permission', 'Gallery access denied'); return; }
      const res = await ImagePicker.launchImageLibraryAsync({ base64: true, quality: 0.5 });
      if (!res.canceled && res.assets?.length) {
        const a = res.assets[0];
        if (a.base64) {
          const uri = `data:${a.mimeType || 'image/jpeg'};base64,${a.base64}`;
          setImages(prev => [...prev, uri]);
        }
      }
    } catch (e) {
      console.warn('pick image failed', e);
    } finally { setPicking(false); }
  };

  const takePhoto = async () => {
    if (picking) return; setPicking(true);
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') { showAlert('Permission', 'Camera access denied'); return; }
      const res = await ImagePicker.launchCameraAsync({ base64: true, quality: 0.5 });
      if (!res.canceled && res.assets?.length) {
        const a = res.assets[0];
        if (a.base64) {
          const uri = `data:${a.mimeType || 'image/jpeg'};base64,${a.base64}`;
          setImages(prev => [...prev, uri]);
        }
      }
    } catch (e) {
      console.warn('camera image failed', e);
    } finally { setPicking(false); }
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
        images,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      addSticker(newSticker);

      // Persist in Firestore (simple item doc under user)
      try {
        if (user) {
          const itemDoc = { ...newSticker, uid: user.uid };
          await setDoc(doc(db, 'items', newSticker.id), itemDoc, { merge: true });
        }
      } catch (e) {
        console.warn('Firestore item save failed', e);
      }
      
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
      className={`${category === cat ? 'bg-orange-500' : 'bg-gray-100 border border-gray-200'} rounded-full mr-2 mb-2`}
      style={{ paddingHorizontal: scale(16), paddingVertical: scale(8) }}
      onPress={() => setCategory(cat)}
    >
      <Text style={{ fontSize: scale(12) }} className={category === cat ? 'text-white font-semibold' : 'text-gray-600'}>{cat}</Text>
    </TouchableOpacity>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? (insets.top || 0) + 12 : 0}>
    <View className="flex-1 bg-gray-50">
      <StatusBar barStyle="dark-content" backgroundColor="#F9FAFB" />
      
      {/* Header */}
      <View className="bg-white border-b border-gray-100" style={{ paddingHorizontal: scale(24), paddingTop: scale(48), paddingBottom: scale(24) }}>
        <View className="flex-row items-center" style={{ marginBottom: scale(16) }}>
          <TouchableOpacity onPress={() => navigation.goBack()} className="rounded-full bg-gray-100 items-center justify-center" style={{ width: scale(40), height: scale(40), marginRight: scale(16) }}>
            <Ionicons name="arrow-back" size={scale(20)} color="#4B5563" />
          </TouchableOpacity>
          <View className="flex-1">
            <Text className="font-bold text-gray-900" style={{ fontSize: scale(20), marginBottom: scale(2) }}>Register Your Item</Text>
            <Text className="text-gray-500" style={{ fontSize: scale(12) }}>Protect your valuable belongings</Text>
          </View>
        </View>
        <View className="bg-green-50 border border-green-200 rounded-2xl" style={{ padding: scale(16) }}>
          <View className="flex-row items-center">
            <View className="bg-green-100 rounded-lg items-center justify-center" style={{ width: scale(40), height: scale(40), marginRight: scale(12) }}>
              <Ionicons name="qr-code" size={scale(20)} color="#10B981" />
            </View>
            <View className="flex-1">
              <Text className="font-semibold text-green-900" style={{ fontSize: scale(14) }}>QR Code Scanned</Text>
              <Text className="text-green-600" style={{ fontSize: scale(12) }}>ID: {generateQrId(qrCode)}</Text>
            </View>
            <Ionicons name="checkmark-circle" size={scale(24)} color="#10B981" />
          </View>
        </View>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: scale(24), paddingTop: scale(24) }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="always"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'none'}
      >
        {/* Item Name */}
        <View style={{ marginBottom: scale(24) }}>
          <Text className="font-semibold text-gray-900" style={{ fontSize: scale(16), marginBottom: scale(12) }}>Item Name *</Text>
          <TextInput
            value={itemName}
            onChangeText={setItemName}
            placeholder="e.g., iPhone 15, Black Wallet, House Keys"
            placeholderTextColor="#9CA3AF"
            className="bg-white border border-gray-200 rounded-2xl text-gray-900"
            style={{ paddingHorizontal: scale(16), paddingVertical: scale(14), fontSize: scale(14) }}
            maxLength={50}
            blurOnSubmit={false}
          />
        </View>

        {/* Item Description */}
        <View style={{ marginBottom: scale(24) }}>
          <Text className="font-semibold text-gray-900" style={{ fontSize: scale(16), marginBottom: scale(12) }}>Description *</Text>
          <TextInput
            value={itemDescription}
            onChangeText={setItemDescription}
            placeholder="Detailed description to help identify your item"
            placeholderTextColor="#9CA3AF"
            className="bg-white border border-gray-200 rounded-2xl text-gray-900"
            style={{ paddingHorizontal: scale(16), paddingVertical: scale(14), fontSize: scale(14), textAlignVertical: 'top', minHeight: scale(110) }}
            multiline
            numberOfLines={3}
            maxLength={200}
            blurOnSubmit={false}
          />
          <Text className="text-gray-400" style={{ fontSize: scale(10), marginTop: scale(6) }}>{itemDescription.length}/200 characters</Text>
        </View>

        {/* Category */}
        <View style={{ marginBottom: scale(24) }}>
          <Text className="font-semibold text-gray-900" style={{ fontSize: scale(16), marginBottom: scale(12) }}>Category</Text>
          <View className="flex-row flex-wrap">
            {categories.map((cat) => (
              <CategoryButton key={cat} cat={cat} />
            ))}
          </View>
        </View>

        {/* Owner Notes */}
        <View style={{ marginBottom: scale(32) }}>
          <Text className="font-semibold text-gray-900" style={{ fontSize: scale(16), marginBottom: scale(12) }}>Additional Notes (Optional)</Text>
          <TextInput
            value={ownerNotes}
            onChangeText={setOwnerNotes}
            placeholder="Any special instructions for someone who finds this item"
            placeholderTextColor="#9CA3AF"
            className="bg-white border border-gray-200 rounded-2xl text-gray-900"
            style={{ paddingHorizontal: scale(16), paddingVertical: scale(14), fontSize: scale(14), textAlignVertical: 'top', minHeight: scale(90) }}
            multiline
            numberOfLines={2}
            maxLength={150}
            blurOnSubmit={false}
          />
        </View>

        {/* Images */}
        <View style={{ marginBottom: scale(32) }}>
          <Text className="font-semibold text-gray-900" style={{ fontSize: scale(16), marginBottom: scale(12) }}>Photos (Optional)</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingLeft: scale(4) }}>
            <View className="flex-row items-center">
              {images.map((img, idx) => (
                <View key={idx} className="relative" style={{ marginRight: scale(12) }}>
                  <Image source={{ uri: img }} style={{ width: scale(104), height: scale(104), borderRadius: scale(16) }} />
                  <TouchableOpacity onPress={() => setImages(prev => prev.filter((_, i) => i !== idx))} className="bg-black/60 rounded-full items-center justify-center" style={{ position: 'absolute', top: -scale(8), right: -scale(8), width: scale(24), height: scale(24) }}>
                    <Ionicons name="close" size={scale(14)} color="#fff" />
                  </TouchableOpacity>
                </View>
              ))}
              {images.length < 6 && (
                <TouchableOpacity onPress={pickFromGallery} className="border-2 border-dashed border-gray-300 items-center justify-center bg-white" style={{ width: scale(104), height: scale(104), marginRight: scale(12), borderRadius: scale(16) }}>
                  <Ionicons name="image-outline" size={scale(24)} color="#9CA3AF" />
                  <Text className="text-gray-500" style={{ fontSize: scale(10), marginTop: scale(4) }}>Gallery</Text>
                </TouchableOpacity>
              )}
              {images.length < 6 && (
                <TouchableOpacity onPress={takePhoto} className="border-2 border-dashed border-gray-300 items-center justify-center bg-white" style={{ width: scale(104), height: scale(104), borderRadius: scale(16) }}>
                  <Ionicons name="camera-outline" size={scale(24)} color="#9CA3AF" />
                  <Text className="text-gray-500" style={{ fontSize: scale(10), marginTop: scale(4) }}>Camera</Text>
                </TouchableOpacity>
              )}
            </View>
          </ScrollView>
          <Text className="text-gray-400" style={{ fontSize: scale(10), marginTop: scale(6) }}>Add up to 6 photos (stored inline for now)</Text>
        </View>

        {/* Info Card */}
        <View className="bg-blue-50 border border-blue-200 rounded-2xl" style={{ padding: scale(20), marginBottom: scale(32) }}>
          <View className="flex-row items-center" style={{ marginBottom: scale(12) }}>
            <Ionicons name="information-circle" size={scale(24)} color="#3B82F6" />
            <Text className="font-bold text-blue-900" style={{ fontSize: scale(16), marginLeft: scale(8) }}>How Fyndo Protection Works</Text>
          </View>
          <Text className="text-blue-700" style={{ fontSize: scale(12), lineHeight: scale(18) }}>
            By registering this item, you're creating a digital safety net. Attach the QR sticker to your item. If you lose it, anyone who finds it can scan the code and contact you directly through Fyndo - your personal information stays private!
          </Text>
        </View>
      </ScrollView>

      {/* Register Button */}
      <View className="bg-white border-t border-gray-100" style={{ paddingHorizontal: scale(24), paddingVertical: scale(16) }}>
        <TouchableOpacity onPress={handleRegister} disabled={isLoading || !itemName.trim() || !itemDescription.trim()} className={`rounded-2xl ${isLoading || !itemName.trim() || !itemDescription.trim() ? 'bg-gray-300' : 'bg-orange-500'}`} style={{ paddingVertical: scale(16) }}>
          <Text className={`text-center font-bold ${isLoading || !itemName.trim() || !itemDescription.trim() ? 'text-gray-500' : 'text-white'}`} style={{ fontSize: scale(16) }}>{isLoading ? 'Registering...' : 'Register Item'}</Text>
        </TouchableOpacity>
      </View>
      {/* Legacy Android spacer */}
  {needsExtraLift && kbHeight > 0 && (
        <View style={{ height: Math.max(0, kbHeight - (insets.bottom || 0)) }} />
      )}
      <AlertComponent />
    </View>
    </KeyboardAvoidingView>
  );
}
