import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, Image, TouchableOpacity, TextInput, ActivityIndicator, KeyboardAvoidingView, Platform, Keyboard } from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { RootStackParamList } from '../types/navigation';
import { useStickersStore } from '../store';
import { doc, setDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../config/firebase';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useCustomAlert } from '../components/CustomAlert';
import { useToasts } from '../components/Toast';
import { useResponsive } from '../hooks/useResponsive';
import { LinearGradient } from 'expo-linear-gradient';
import { queueSet } from '../utils/offlineQueue';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Route params for viewing/editing an item
// We'll pass stickerId

interface EditableFields {
  itemName: string;
  itemDescription: string;
  category: string;
  ownerNotes?: string;
}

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

export default function ItemDetailScreen() {
  const insets = useSafeAreaInsets();
  const route = useRoute<RouteProp<RootStackParamList, 'ItemDetail'>>();
  const navigation = useNavigation();
  const { updateSticker, stickers, markAsLost, markAsFound, deleteSticker } = useStickersStore();
  const { showAlert, AlertComponent } = useCustomAlert();
  const { push } = useToasts();
  const { scale, isSmallPhone } = useResponsive();
  const { stickerId } = route.params as any;
  const sticker = stickers.find(s => s.id === stickerId);

  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [localImages, setLocalImages] = useState<string[]>(sticker?.images || []);
  const [fields, setFields] = useState<EditableFields>({
    itemName: sticker?.itemName || '',
    itemDescription: sticker?.itemDescription || '',
    category: sticker?.category || categories[0],
    ownerNotes: sticker?.ownerNotes || ''
  });
  const [kbHeight, setKbHeight] = useState(0);
  const needsExtraLift = Platform.OS === 'android' && (typeof Platform.Version === 'number' ? Platform.Version <= 30 : true);

  useEffect(() => {
    if (!needsExtraLift) return;
    const showSub = Keyboard.addListener('keyboardDidShow', e => setKbHeight(e.endCoordinates?.height || 0));
    const hideSub = Keyboard.addListener('keyboardDidHide', () => setKbHeight(0));
    return () => { showSub.remove(); hideSub.remove(); };
  }, [needsExtraLift]);

  if (!sticker) {
    return (
      <View className="flex-1 items-center justify-center bg-gray-50">
        <Text className="text-gray-500">Item not found</Text>
      </View>
    );
  }

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      showAlert('Permission', 'Grant gallery permission to add images.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({ base64: true, quality: 0.5 });
    if (!res.canceled && res.assets?.length) {
      const base64 = res.assets[0].base64;
      if (base64) {
        const dataUri = `data:${res.assets[0].mimeType || 'image/jpeg'};base64,${base64}`;
        setLocalImages(imgs => [...imgs, dataUri]);
      }
    }
  };

  const takePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      showAlert('Permission', 'Grant camera permission to take a photo.');
      return;
    }
    const res = await ImagePicker.launchCameraAsync({ base64: true, quality: 0.5 });
    if (!res.canceled && res.assets?.length) {
      const base64 = res.assets[0].base64;
      if (base64) {
        const dataUri = `data:${res.assets[0].mimeType || 'image/jpeg'};base64,${base64}`;
        setLocalImages(imgs => [...imgs, dataUri]);
      }
    }
  };

  const saveChanges = async () => {
    if (!fields.itemName.trim()) {
      showAlert('Validation', 'Item name required');
      return;
    }
    if (!fields.itemDescription.trim()) {
      showAlert('Validation', 'Description required');
      return;
    }
    setSaving(true);
    try {
  updateSticker(sticker.id, {
        itemName: fields.itemName.trim(),
        itemDescription: fields.itemDescription.trim(),
        category: fields.category,
        ownerNotes: fields.ownerNotes?.trim(),
        images: localImages,
      });
  const payload = { ...sticker, ...fields, images: localImages, updatedAt: new Date() };
  try { await setDoc(doc(db, 'items', sticker.id), payload, { merge: true }); } catch (e) { console.warn('item firestore update failed (queued)', e); queueSet('items', sticker.id, payload, true); push({ type: 'info', text: 'Saved offline' }); }
      showAlert('Saved', 'Item updated successfully', [
        { text: 'OK', onPress: () => setIsEditing(false) }
      ]);
    } catch (e) {
      showAlert('Error', 'Failed to update item');
    } finally {
      setSaving(false);
    }
  };

  const InfoCard = ({ icon, label, value, color = "#374151" }: { icon: string; label: string; value?: string; color?: string }) => (
    <View className="bg-white rounded-2xl p-4 mb-3 shadow-sm border border-gray-100">
      <View className="flex-row items-center mb-2">
        <View className="w-8 h-8 rounded-lg bg-gray-100 items-center justify-center mr-3">
          <Ionicons name={icon as any} size={16} color={color} />
        </View>
        <Text className="font-medium text-gray-600" style={{ fontSize: scale(13) }}>{label}</Text>
      </View>
      <Text className="text-gray-900 font-medium" style={{ fontSize: scale(15), lineHeight: scale(22) }}>
        {value || '—'}
      </Text>
    </View>
  );

  const StatusBadge = ({ isLost }: { isLost: boolean }) => (
    <View className={`flex-row items-center px-3 py-1 rounded-full ${isLost ? 'bg-red-100' : 'bg-green-100'}`}>
      <View className={`w-2 h-2 rounded-full mr-2 ${isLost ? 'bg-red-500' : 'bg-green-500'}`} />
      <Text className={`text-xs font-semibold ${isLost ? 'text-red-700' : 'text-green-700'}`}>
        {isLost ? 'Lost Item' : 'Safe & Sound'}
      </Text>
    </View>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? (insets.top || 0) + 12 : 0}>
    <View className="flex-1 bg-gray-50">
      {/* Enhanced Header with gradient */}
      <View className="bg-white border-b border-gray-100" style={{ paddingHorizontal: scale(20), paddingTop: scale(48), paddingBottom: scale(16) }}>
        <View className="flex-row items-center mb-3">
          <TouchableOpacity onPress={() => navigation.goBack()} className="bg-gray-100 rounded-full items-center justify-center mr-4" style={{ width: scale(40), height: scale(40) }}>
            <Ionicons name="arrow-back" size={scale(20)} color="#374151" />
          </TouchableOpacity>
          <View className="flex-1">
            <Text className="font-bold text-gray-900" style={{ fontSize: scale(20) }} numberOfLines={1}>
              {sticker.itemName}
            </Text>
            <Text className="text-gray-500 text-sm mt-1">QR ID: {sticker.qrId}</Text>
          </View>
          {!isEditing && (
            <View className="flex-row items-center">
              <TouchableOpacity onPress={() => setIsEditing(true)} className="bg-orange-50 rounded-full p-2 mr-2">
                <Ionicons name="create-outline" size={scale(18)} color="#F97316" />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => {
                showAlert('Delete Item', `Are you sure you want to permanently delete "${sticker.itemName}"? This cannot be undone.`, [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Delete', style: 'destructive', onPress: async () => {
                      try {
                        deleteSticker(sticker.id);
                        try { await deleteDoc(doc(db, 'items', sticker.id)); } catch (e) { console.warn('remote delete failed', e); }
                        push({ type: 'success', text: 'Item deleted' });
                        navigation.goBack();
                      } catch (e) {
                        push({ type: 'error', text: 'Delete failed' });
                      }
                    } }
                ]);
              }} className="bg-red-50 rounded-full p-2">
                <Ionicons name="trash-outline" size={scale(18)} color="#DC2626" />
              </TouchableOpacity>
            </View>
          )}
        </View>
        <View className="flex-row items-center justify-between">
          <StatusBadge isLost={sticker.isLost} />
          <Text className="text-xs text-gray-400">
            Created {sticker.createdAt.toLocaleDateString()}
          </Text>
        </View>
      </View>

      <ScrollView className="flex-1" contentContainerStyle={{ paddingHorizontal: scale(24), paddingTop: scale(24) }} showsVerticalScrollIndicator={false}>
        {/* Enhanced Images Section */}
        <View className="mb-6">
          <Text className="text-lg font-bold text-gray-900 mb-4">Photos</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingRight: scale(4) }}>
            <View className="flex-row items-center" style={{ paddingRight: scale(4) }}>
              {localImages.map((uri, idx) => (
                <View key={idx} className="relative mr-4">
                  <Image source={{ uri }} className="bg-gray-200" style={{ width: scale(140), height: scale(140), borderRadius: scale(16) }} />
                  {isEditing && (
                    <TouchableOpacity onPress={() => setLocalImages(imgs => imgs.filter((_, i) => i !== idx))} className="bg-red-500 rounded-full items-center justify-center shadow-md" style={{ position: 'absolute', top: -scale(8), right: -scale(8), width: scale(28), height: scale(28) }}>
                      <Ionicons name="close" size={scale(16)} color="#fff" />
                    </TouchableOpacity>
                  )}
                </View>
              ))}
              {isEditing && localImages.length < 6 && (
                <>
                  <TouchableOpacity onPress={pickImage} className="border-2 border-dashed border-gray-300 items-center justify-center bg-white mr-4 shadow-sm" style={{ width: scale(140), height: scale(140), borderRadius: scale(16) }}>
                    <Ionicons name="image-outline" size={scale(32)} color="#9CA3AF" />
                    <Text className="text-gray-500 font-medium mt-2" style={{ fontSize: scale(12) }}>Gallery</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={takePhoto} className="border-2 border-dashed border-gray-300 items-center justify-center bg-white shadow-sm" style={{ width: scale(140), height: scale(140), borderRadius: scale(16) }}>
                    <Ionicons name="camera-outline" size={scale(32)} color="#9CA3AF" />
                    <Text className="text-gray-500 font-medium mt-2" style={{ fontSize: scale(12) }}>Camera</Text>
                  </TouchableOpacity>
                </>
              )}
              {!isEditing && localImages.length === 0 && (
                <View className="border border-gray-200 items-center justify-center bg-gray-50" style={{ width: scale(140), height: scale(140), borderRadius: scale(16) }}>
                  <Ionicons name="image-outline" size={scale(32)} color="#9CA3AF" />
                  <Text className="text-gray-400 mt-2" style={{ fontSize: scale(12) }}>No photos</Text>
                </View>
              )}
            </View>
          </ScrollView>
        </View>

        {/* Details */}
        {!isEditing && (
          <View>
            <Text className="text-lg font-bold text-gray-900 mb-4">Item Details</Text>
            <InfoCard icon="pricetag-outline" label="Category" value={sticker.category} color="#8B5CF6" />
            <InfoCard icon="document-text-outline" label="Description" value={sticker.itemDescription} color="#3B82F6" />
            <InfoCard icon="clipboard-outline" label="Owner Notes" value={sticker.ownerNotes} color="#10B981" />
            
            {/* Action Button with Gradient */}
            <TouchableOpacity 
              style={{ 
                marginTop: scale(24),
                borderRadius: scale(16),
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.15,
                shadowRadius: 8,
                elevation: 6
              }}
              onPress={async () => {
                if (sticker.isLost) {
                  markAsFound(sticker.id);
                  push({ type: 'success', text: 'Marked as found' });
                  const foundPayload = { isLost: false, updatedAt: new Date() };
                  try { await setDoc(doc(db, 'items', sticker.id), foundPayload, { merge: true }); } catch { await queueSet('items', sticker.id, foundPayload, true); }
                } else {
                  showAlert('Report Lost', 'Provide last seen location', [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Confirm', onPress: async () => {
                        const loc = 'Unknown';
                        markAsLost(sticker.id, new Date());
                        push({ type: 'info', text: 'Item marked lost' });
                        const lostPayload = { isLost: true, lostDate: new Date(), updatedAt: new Date() };
                        try { await setDoc(doc(db, 'items', sticker.id), lostPayload, { merge: true }); } catch { await queueSet('items', sticker.id, lostPayload, true); }
                      }
                    }
                  ]);
                }
              }}
            >
              <LinearGradient
                colors={sticker.isLost ? ['#10B981', '#059669'] : ['#EF4444', '#DC2626']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingHorizontal: scale(20),
                  paddingVertical: scale(16),
                  borderRadius: scale(16),
                }}
              >
                <Ionicons name={sticker.isLost ? 'checkmark-circle' : 'alert-circle'} size={scale(24)} color="#fff" />
                <Text className="text-white font-bold ml-3" style={{ fontSize: scale(16) }}>
                  {sticker.isLost ? 'Mark as Found' : 'Mark as Lost'}
                </Text>
              </LinearGradient>
            </TouchableOpacity>
            <View style={{ height: scale(40) }} />
          </View>
        )}

        {/* Enhanced Edit Form */}
        {isEditing && (
          <View style={{ marginBottom: scale(40) }}>
            <Text className="text-lg font-bold text-gray-900 mb-6">Edit Item Details</Text>
            
            <View className="bg-white rounded-2xl p-4 mb-4 shadow-sm border border-gray-100">
              <Text className="font-semibold text-gray-700 mb-3" style={{ fontSize: scale(14) }}>Item Name</Text>
              <TextInput 
                value={fields.itemName} 
                onChangeText={t => setFields(f => ({ ...f, itemName: t }))} 
                className="bg-gray-50 rounded-xl border border-gray-200 px-4 py-3" 
                style={{ fontSize: scale(15) }}
                placeholder="Enter item name"
                placeholderTextColor="#9CA3AF"
              />
            </View>

            <View className="bg-white rounded-2xl p-4 mb-4 shadow-sm border border-gray-100">
              <Text className="font-semibold text-gray-700 mb-3" style={{ fontSize: scale(14) }}>Category</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View className="flex-row">
                  {categories.map(c => (
                    <TouchableOpacity 
                      key={c} 
                      onPress={() => setFields(f => ({ ...f, category: c }))} 
                      className={`${fields.category === c ? 'bg-orange-500 shadow-md' : 'bg-gray-100 border border-gray-200'} rounded-full mr-3`} 
                      style={{ paddingHorizontal: scale(16), paddingVertical: scale(10) }}
                    >
                      <Text className={`${fields.category === c ? 'text-white font-semibold' : 'text-gray-600 font-medium'}`} style={{ fontSize: scale(13) }}>
                        {c}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>
            </View>

            <View className="bg-white rounded-2xl p-4 mb-4 shadow-sm border border-gray-100">
              <Text className="font-semibold text-gray-700 mb-3" style={{ fontSize: scale(14) }}>Description</Text>
              <TextInput 
                multiline 
                numberOfLines={4} 
                value={fields.itemDescription} 
                onChangeText={t => setFields(f => ({ ...f, itemDescription: t }))} 
                className="bg-gray-50 rounded-xl border border-gray-200 px-4 py-3" 
                style={{ fontSize: scale(15), textAlignVertical: 'top', minHeight: scale(120) }}
                placeholder="Describe your item..."
                placeholderTextColor="#9CA3AF"
              />
            </View>

            <View className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
              <Text className="font-semibold text-gray-700 mb-3" style={{ fontSize: scale(14) }}>Owner Notes</Text>
              <TextInput 
                multiline 
                numberOfLines={3} 
                value={fields.ownerNotes} 
                onChangeText={t => setFields(f => ({ ...f, ownerNotes: t }))} 
                className="bg-gray-50 rounded-xl border border-gray-200 px-4 py-3" 
                style={{ fontSize: scale(15), textAlignVertical: 'top', minHeight: scale(100) }}
                placeholder="Additional notes..."
                placeholderTextColor="#9CA3AF"
              />
            </View>
          </View>
        )}
      </ScrollView>

      {/* Enhanced Bottom Bar */}
      <View className="bg-white border-t border-gray-100 shadow-lg" style={{ paddingHorizontal: scale(20), paddingVertical: scale(20), paddingBottom: scale(28) }}>
        {isEditing ? (
          <View className="flex-row items-center space-x-3">
            <TouchableOpacity 
              onPress={() => { 
                setIsEditing(false); 
                setFields({ 
                  itemName: sticker.itemName, 
                  itemDescription: sticker.itemDescription, 
                  category: sticker.category, 
                  ownerNotes: sticker.ownerNotes 
                }); 
                setLocalImages(sticker.images); 
              }} 
              className="flex-1 rounded-2xl bg-gray-100 items-center py-4 mr-3"
            >
              <Text className="font-semibold text-gray-700" style={{ fontSize: scale(16) }}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              disabled={saving} 
              onPress={saveChanges} 
              style={{ flex: 1, borderRadius: scale(16) }}
            >
              <LinearGradient
                colors={saving ? ['#FB923C', '#F97316'] : ['#F97316', '#EA580C']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={{
                  alignItems: 'center',
                  paddingVertical: scale(16),
                  borderRadius: scale(16),
                  flexDirection: 'row',
                  justifyContent: 'center'
                }}
              >
                {saving ? (
                  <View className="flex-row items-center">
                    <ActivityIndicator color="#fff" size="small" />
                    <Text className="font-semibold text-white ml-2" style={{ fontSize: scale(16) }}>Saving...</Text>
                  </View>
                ) : (
                  <Text className="font-semibold text-white" style={{ fontSize: scale(16) }}>Save Changes</Text>
                )}
              </LinearGradient>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity 
            onPress={() => navigation.goBack()} 
            style={{ borderRadius: scale(16) }}
          >
            <LinearGradient
              colors={['#F97316', '#EA580C']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{
                alignItems: 'center',
                paddingVertical: scale(16),
                borderRadius: scale(16),
              }}
            >
              <Text className="font-semibold text-white" style={{ fontSize: scale(16) }}>Done</Text>
            </LinearGradient>
          </TouchableOpacity>
        )}
      </View>
      <AlertComponent />
      {/* Legacy Android spacer */}
  {needsExtraLift && kbHeight > 0 && (
        <View style={{ height: Math.max(0, kbHeight - (insets.bottom || 0)) }} />
      )}
    </View>
    </KeyboardAvoidingView>
  );
}
