import React, { useState } from 'react';
import { View, Text, ScrollView, Image, TouchableOpacity, TextInput, ActivityIndicator } from 'react-native';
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
  try { await setDoc(doc(db, 'items', sticker.id), { ...sticker, ...fields, images: localImages, updatedAt: new Date() }, { merge: true }); } catch (e) { console.warn('item firestore update failed', e); }
      showAlert('Saved', 'Item updated successfully', [
        { text: 'OK', onPress: () => setIsEditing(false) }
      ]);
    } catch (e) {
      showAlert('Error', 'Failed to update item');
    } finally {
      setSaving(false);
    }
  };

  const InfoRow = ({ label, value }: { label: string; value?: string }) => (
    <View style={{ marginBottom: scale(12) }}>
      <Text className="uppercase tracking-wide text-gray-400 font-semibold" style={{ fontSize: scale(10) }}>{label}</Text>
      <Text className="text-gray-800" style={{ fontSize: scale(14), marginTop: scale(4) }}>{value || '—'}</Text>
    </View>
  );

  return (
    <View className="flex-1 bg-gray-50">
      <View className="bg-white border-b border-gray-100 flex-row items-center" style={{ paddingHorizontal: scale(24), paddingTop: scale(48), paddingBottom: scale(12) }}>
        <TouchableOpacity onPress={() => navigation.goBack()} className="bg-gray-100 rounded-full items-center justify-center" style={{ width: scale(40), height: scale(40), marginRight: scale(12) }}>
          <Ionicons name="arrow-back" size={scale(20)} color="#374151" />
        </TouchableOpacity>
        <Text className="font-bold text-gray-900 flex-1" style={{ fontSize: scale(20) }} numberOfLines={1}>{sticker.itemName}</Text>
        {!isEditing && (
          <View className="flex-row items-center">
            <TouchableOpacity onPress={() => setIsEditing(true)} className="flex-row items-center mr-3">
              <Ionicons name="create-outline" size={scale(20)} color="#F97316" />
              <Text className="text-orange-500 font-semibold" style={{ marginLeft: scale(4), fontSize: scale(12) }}>Edit</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => {
              showAlert('Delete Item', `Are you sure you want to permanently delete "${sticker.itemName}"? This cannot be undone.`, [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Delete', style: 'destructive', onPress: async () => {
                    try {
                      // Optimistic local removal
                      deleteSticker(sticker.id);
                      try { await deleteDoc(doc(db, 'items', sticker.id)); } catch (e) { console.warn('remote delete failed', e); }
                      push({ type: 'success', text: 'Item deleted' });
                      navigation.goBack();
                    } catch (e) {
                      push({ type: 'error', text: 'Delete failed' });
                    }
                  } }
              ]);
            }} className="flex-row items-center">
              <Ionicons name="trash-outline" size={scale(20)} color="#DC2626" />
            </TouchableOpacity>
          </View>
        )}
      </View>

      <ScrollView className="flex-1" contentContainerStyle={{ paddingHorizontal: scale(24), paddingTop: scale(24) }} showsVerticalScrollIndicator={false}>
        {/* Images */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: scale(24) }} contentContainerStyle={{ paddingRight: scale(4) }}>
          <View className="flex-row items-center" style={{ paddingRight: scale(4) }}>
            {localImages.map((uri, idx) => (
              <View key={idx} className="relative" style={{ marginRight: scale(12) }}>
                <Image source={{ uri }} style={{ width: scale(128), height: scale(128), borderRadius: scale(20) }} />
                {isEditing && (
                  <TouchableOpacity onPress={() => setLocalImages(imgs => imgs.filter((_, i) => i !== idx))} className="bg-black/60 rounded-full items-center justify-center" style={{ position: 'absolute', top: -scale(8), right: -scale(8), width: scale(24), height: scale(24) }}>
                    <Ionicons name="close" size={scale(14)} color="#fff" />
                  </TouchableOpacity>
                )}
              </View>
            ))}
            {isEditing && localImages.length < 6 && (
              <TouchableOpacity onPress={pickImage} className="border-2 border-dashed border-gray-300 items-center justify-center bg-white" style={{ width: scale(128), height: scale(128), marginRight: scale(12), borderRadius: scale(20) }}>
                <Ionicons name="image-outline" size={scale(24)} color="#9CA3AF" />
                <Text className="text-gray-500" style={{ fontSize: scale(10), marginTop: scale(4) }}>Gallery</Text>
              </TouchableOpacity>
            )}
            {isEditing && localImages.length < 6 && (
              <TouchableOpacity onPress={takePhoto} className="border-2 border-dashed border-gray-300 items-center justify-center bg-white" style={{ width: scale(128), height: scale(128), borderRadius: scale(20) }}>
                <Ionicons name="camera-outline" size={scale(24)} color="#9CA3AF" />
                <Text className="text-gray-500" style={{ fontSize: scale(10), marginTop: scale(4) }}>Camera</Text>
              </TouchableOpacity>
            )}
          </View>
        </ScrollView>

        {/* Details */}
        {!isEditing && (
          <View>
            <InfoRow label="QR ID" value={sticker.qrId} />
            <InfoRow label="Category" value={sticker.category} />
            <InfoRow label="Description" value={sticker.itemDescription} />
            <InfoRow label="Owner Notes" value={sticker.ownerNotes} />
            <InfoRow label="Status" value={sticker.isLost ? 'Lost' : 'Safe'} />
            <InfoRow label="Created" value={sticker.createdAt.toLocaleDateString()} />
            <TouchableOpacity className={`flex-row items-center justify-center rounded-2xl ${sticker.isLost ? 'bg-green-600' : 'bg-red-600'}`} style={{ marginTop: scale(16), paddingHorizontal: scale(16), paddingVertical: scale(14) }}
              onPress={() => {
                if (sticker.isLost) {
                  markAsFound(sticker.id);
                  push({ type: 'success', text: 'Marked as found' });
                  try { setDoc(doc(db, 'items', sticker.id), { isLost: false, updatedAt: new Date() }, { merge: true }); } catch {}
                } else {
                  // prompt for location using CustomAlert
                  showAlert('Report Lost', 'Provide last seen location', [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Confirm', onPress: () => {
                        const loc = 'Unknown'; // could be enhanced with an input modal variant later
                        markAsLost(sticker.id, new Date());
                        push({ type: 'info', text: 'Item marked lost' });
                        try { setDoc(doc(db, 'items', sticker.id), { isLost: true, lostDate: new Date(), updatedAt: new Date() }, { merge: true }); } catch {}
                      }
                    }
                  ]);
                }
              }}
            >
              <Ionicons name={sticker.isLost ? 'checkmark-circle' : 'alert-circle'} size={scale(20)} color="#fff" />
              <Text className="text-white font-semibold" style={{ marginLeft: scale(6), fontSize: scale(13) }}>{sticker.isLost ? 'Mark as Found' : 'Mark as Lost'}</Text>
            </TouchableOpacity>
            <View style={{ height: scale(40) }} />
          </View>
        )}

        {/* Edit Form */}
        {isEditing && (
          <View style={{ marginBottom: scale(40) }}>
            <Text className="font-semibold text-gray-600" style={{ fontSize: scale(12), marginBottom: scale(6) }}>Item Name</Text>
            <TextInput value={fields.itemName} onChangeText={t => setFields(f => ({ ...f, itemName: t }))} className="bg-white rounded-2xl border border-gray-200" style={{ paddingHorizontal: scale(16), paddingVertical: scale(12), marginBottom: scale(16), fontSize: scale(14) }} />
            <Text className="font-semibold text-gray-600" style={{ fontSize: scale(12), marginBottom: scale(6) }}>Category</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: scale(16) }}>
              {categories.map(c => (
                <TouchableOpacity key={c} onPress={() => setFields(f => ({ ...f, category: c }))} className={`${fields.category === c ? 'bg-orange-500' : 'bg-white border border-gray-200'} rounded-full`} style={{ paddingHorizontal: scale(16), paddingVertical: scale(8), marginRight: scale(8) }}>
                  <Text className={fields.category === c ? 'text-white font-semibold' : 'text-gray-600'} style={{ fontSize: scale(12) }}>{c}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <Text className="font-semibold text-gray-600" style={{ fontSize: scale(12), marginBottom: scale(6) }}>Description</Text>
            <TextInput multiline numberOfLines={4} value={fields.itemDescription} onChangeText={t => setFields(f => ({ ...f, itemDescription: t }))} className="bg-white rounded-2xl border border-gray-200" style={{ paddingHorizontal: scale(16), paddingVertical: scale(12), marginBottom: scale(16), fontSize: scale(14), textAlignVertical: 'top', minHeight: scale(120) }} />
            <Text className="font-semibold text-gray-600" style={{ fontSize: scale(12), marginBottom: scale(6) }}>Owner Notes</Text>
            <TextInput multiline numberOfLines={3} value={fields.ownerNotes} onChangeText={t => setFields(f => ({ ...f, ownerNotes: t }))} className="bg-white rounded-2xl border border-gray-200" style={{ paddingHorizontal: scale(16), paddingVertical: scale(12), fontSize: scale(14), textAlignVertical: 'top', minHeight: scale(100) }} />
          </View>
        )}
      </ScrollView>

      {/* Bottom Bar */}
      <View className="bg-white border-t border-gray-100 flex-row items-center" style={{ paddingHorizontal: scale(24), paddingVertical: scale(16) }}>
        {isEditing ? (
          <>
            <TouchableOpacity onPress={() => { setIsEditing(false); setFields({ itemName: sticker.itemName, itemDescription: sticker.itemDescription, category: sticker.category, ownerNotes: sticker.ownerNotes }); setLocalImages(sticker.images); }} className="flex-1 rounded-2xl bg-gray-200 items-center" style={{ paddingVertical: scale(14), marginRight: scale(12) }}>
              <Text className="font-semibold text-gray-700" style={{ fontSize: scale(13) }}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity disabled={saving} onPress={saveChanges} className={`flex-1 rounded-2xl ${saving ? 'bg-orange-300' : 'bg-orange-500' } items-center`} style={{ paddingVertical: scale(14) }}>
              {saving ? <ActivityIndicator color="#fff" /> : <Text className="font-semibold text-white" style={{ fontSize: scale(13) }}>Save</Text>}
            </TouchableOpacity>
          </>
        ) : (
          <TouchableOpacity onPress={() => navigation.goBack()} className="flex-1 rounded-2xl bg-orange-500 items-center" style={{ paddingVertical: scale(14) }}>
            <Text className="font-semibold text-white" style={{ fontSize: scale(14) }}>Close</Text>
          </TouchableOpacity>
        )}
      </View>
      <AlertComponent />
    </View>
  );
}
