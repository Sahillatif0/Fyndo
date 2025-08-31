import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Image, ActivityIndicator } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../store';
import { auth, db } from '../config/firebase';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { updateProfile } from 'firebase/auth';
import { useCustomAlert } from '../components/CustomAlert';

export default function CompleteProfileScreen({ navigation }: any) {
  const { user, setUserProfile } = useAuthStore();
  const { showAlert, AlertComponent } = useCustomAlert();
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [preferredContact, setPreferredContact] = useState<'email' | 'phone' | 'both'>('email');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isProcessingImage, setIsProcessingImage] = useState(false);

  const processImage = async (uri: string, base64?: string, mimeType?: string) => {
    try {
      setIsProcessingImage(true);
      // Resize to max 256x256 to keep Firestore doc small
      const manip = await ImageManipulator.manipulateAsync(
        uri,
        [{ resize: { width: 256 } }],
        { format: ImageManipulator.SaveFormat.JPEG, compress: 0.7, base64: true }
      );
      setImageUri(manip.uri);
      setImageBase64(`data:${mimeType || 'image/jpeg'};base64,${manip.base64}`);
    } catch (e) {
      console.warn('Image process error', e);
      if (base64) {
        setImageUri(uri);
        setImageBase64(`data:${mimeType || 'image/jpeg'};base64,${base64}`);
      }
    } finally {
      setIsProcessingImage(false);
    }
  };

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      showAlert('Permission required', 'We need photo permissions to let you choose a profile picture.');
      return;
    }
    // Use new API (array of media types). Fallback to deprecated constant if necessary.
  const pickerOpts: any = {
      mediaTypes: ['images'],
      quality: 0.5,
      allowsEditing: true,
      aspect: [1,1],
      base64: true,
    };
    if (!(Array.isArray(pickerOpts.mediaTypes))) {
      // Safety fallback (should not hit)
      pickerOpts.mediaTypes = (ImagePicker as any).MediaType?.IMAGES || (ImagePicker as any).MediaTypeOptions?.Images;
    }
    const result = await ImagePicker.launchImageLibraryAsync(pickerOpts);
    if (!result.canceled && result.assets?.length) {
      const asset = result.assets[0];
  await processImage(asset.uri, asset.base64 || undefined, asset.mimeType);
    }
  };

  const captureImage = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      showAlert('Permission required', 'Camera access is needed to take a profile photo.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      base64: true,
      allowsEditing: true,
      aspect: [1,1],
      quality: 0.5,
    });
    if (!result.canceled && result.assets?.length) {
      const asset = result.assets[0];
  await processImage(asset.uri, asset.base64 || undefined, asset.mimeType);
    }
  };

  const handleSubmit = async () => {
    if (!user) return;
    if (!displayName.trim()) {
      showAlert('Missing name', 'Please enter your display name.');
      return;
    }
    setIsSubmitting(true);
    try {
  // We store small base64 image inline in Firestore (avoid Storage dependency)
  // NOTE: For large images this is not recommended; good only for tiny avatars (<100KB)
  const photoData = imageBase64 || null; // ensure no undefined stored

  // Update auth profile (displayName only – omit photoURL to avoid large base64 in auth metadata)
  await updateProfile(user, { displayName: displayName.trim() });

      const profileDoc = {
        uid: user.uid,
        email: user.email || '',
        displayName: displayName.trim(),
        phoneNumber: phone.trim() || null,
        preferredContact,
        photoData: photoData || null,
        createdAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'users', user.uid), profileDoc, { merge: true });

      const localProfile = {
        uid: user.uid,
        email: user.email || '',
        displayName: displayName.trim(),
        phoneNumber: phone.trim() || undefined,
        preferredContact,
        photoURL: photoData || undefined,
        createdAt: new Date(),
      };
      setUserProfile(localProfile as any);
      if (__DEV__) console.log('[CompleteProfile] setUserProfile ->', localProfile);

      // Fallback navigation (delay allows root stack to remount with Main)
      setTimeout(() => {
        try {
          // Only attempt if userProfile likely set
          navigation.navigate('Main');
        } catch (e) {
          if (__DEV__) console.log('Fallback navigate Main failed', e);
        }
      }, 120);

  // Root navigator should switch automatically once userProfile is set
    } catch (e: any) {
      console.error('Complete profile error', e);
      showAlert('Error', e.message || 'Failed to save profile');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <View className="flex-1 bg-white px-6 pt-16">
      <Text className="text-3xl font-bold text-gray-900 mb-2">Complete Profile</Text>
      <Text className="text-gray-500 mb-8">Add your details so others can contact you when items are found.</Text>

      <View className="self-center mb-8 items-center">
        <TouchableOpacity onPress={pickImage}>
        {imageUri ? (
          <Image source={{ uri: imageUri }} className="w-32 h-32 rounded-full" />
        ) : (
          <View className="w-32 h-32 rounded-full bg-orange-100 items-center justify-center">
            <Ionicons name="camera" size={36} color="#F97316" />
          </View>
        )}
        </TouchableOpacity>
        {isProcessingImage && <Text className="text-xs text-gray-500 mt-2">Processing image...</Text>}
        <View className="flex-row mt-3 space-x-3">
          <TouchableOpacity className="bg-orange-500 px-4 py-2 rounded-xl" onPress={pickImage}>
            <Text className="text-white text-sm font-semibold">Gallery</Text>
          </TouchableOpacity>
          <TouchableOpacity className="bg-orange-400 px-4 py-2 rounded-xl" onPress={captureImage}>
            <Text className="text-white text-sm font-semibold">Camera</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View className="mb-4">
        <Text className="text-sm text-gray-600 mb-1">Display Name</Text>
        <TextInput
          className="bg-gray-50 rounded-xl px-4 py-3 text-gray-900"
          placeholder="Your name"
          value={displayName}
          onChangeText={setDisplayName}
          autoCapitalize="words"
        />
      </View>

      <View className="mb-4">
        <Text className="text-sm text-gray-600 mb-1">Phone (optional)</Text>
        <TextInput
          className="bg-gray-50 rounded-xl px-4 py-3 text-gray-900"
          placeholder="Phone number"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
        />
      </View>

      <View className="mb-6">
        <Text className="text-sm text-gray-600 mb-3">Preferred Contact</Text>
        <View className="flex-row justify-between">
          {(['email','phone','both'] as const).map(opt => (
            <TouchableOpacity
              key={opt}
              className={`flex-1 mx-1 rounded-xl py-3 items-center ${preferredContact===opt ? 'bg-orange-500' : 'bg-gray-100'}`}
              onPress={()=>setPreferredContact(opt)}
            >
              <Text className={`font-semibold ${preferredContact===opt ? 'text-white' : 'text-gray-700'}`}>{opt.toUpperCase()}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <TouchableOpacity
        className={`rounded-2xl py-4 ${isSubmitting ? 'bg-orange-300' : 'bg-orange-500'}`}
        onPress={handleSubmit}
        disabled={isSubmitting}
      >
        {isSubmitting ? <ActivityIndicator color="#fff" /> : (
          <Text className="text-white font-bold text-lg text-center">Finish</Text>
        )}
      </TouchableOpacity>

      <AlertComponent />
    </View>
  );
}
