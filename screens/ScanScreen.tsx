import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, KeyboardAvoidingView, Platform, Dimensions, ScrollView } from 'react-native';
import { CameraView, Camera } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { RootStackParamList } from '../types/navigation';
import { useScanStore, useStickersStore, useAuthStore, RegisteredSticker, UserProfile } from '../store';
import { useCustomAlert } from '../components/CustomAlert';
import { db } from '../config/firebase';
import { collection, query, where, getDocs, doc, getDoc } from 'firebase/firestore';

type ScanScreenNavigationProp = any; // Simplify for now; can refine with union of stack + tab

export default function ScanScreen() {
  const { width, height } = Dimensions.get('window');
  const isSmallHeight = height < 700; // small phone heuristic
  const isVerySmall = height < 620;
  const frameSize = Math.min(width * 0.75, isVerySmall ? 200 : isSmallHeight ? 230 : 260);
  const headerTopPad = isSmallHeight ? 8 : 16;
  const horizontalPadding = 24;
  const instructionsMaxHeight = isVerySmall ? 160 : isSmallHeight ? 200 : 230;
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [scanned, setScanned] = useState(false);
  const [cameraKey, setCameraKey] = useState(0); // camera remount key
  const [cameraReady, setCameraReady] = useState(true); // camera ready flag
  const [showManual, setShowManual] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const navigation = useNavigation<ScanScreenNavigationProp>();
  const { setScannedQR, setItemInfo, setOwnerInfo } = useScanStore();
  const { stickers } = useStickersStore();
  const { user, userProfile } = useAuthStore();
  const { showAlert, AlertComponent } = useCustomAlert();
  const [lookupState, setLookupState] = useState<'idle' | 'searching' | 'found' | 'not-found' | 'error'>('idle');
  const [foundItem, setFoundItem] = useState<RegisteredSticker | null>(null);
  const [foundOwner, setFoundOwner] = useState<UserProfile | null>(null);
  const [foundIsOwner, setFoundIsOwner] = useState(false);

  // Helper: remote lookup by qrCode
  const lookupItemInFirestore = async (qrValue: string): Promise<{ item: RegisteredSticker | null; owner: UserProfile | null; ownerUid?: string; raw?: any; } > => {
    try {
      // Items are stored in 'items' collection with field qrCode (per RegisterItemScreen)
      const q = query(collection(db, 'items'), where('qrCode', '==', qrValue));
      const snap = await getDocs(q);
      console.log('Firestore lookup result:', snap);
      if (snap.empty) return { item: null, owner: null };
      const d = snap.docs[0];
      const data: any = d.data();
      const item: RegisteredSticker = {
        id: d.id,
        qrCode: data.qrCode || qrValue,
        qrId: data.qrId || '',
        itemName: data.itemName || '',
        itemDescription: data.itemDescription || '',
        category: data.category || 'Other',
        ownerName: data.ownerName || '',
        ownerNotes: data.ownerNotes || '',
        isLost: !!data.isLost,
        lostDate: data.lostDate?.toDate ? data.lostDate.toDate() : data.lostDate || undefined,
        images: Array.isArray(data.images) ? data.images : [],
        createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : (data.createdAt || new Date()),
        updatedAt: data.updatedAt?.toDate ? data.updatedAt.toDate() : (data.updatedAt || new Date()),
      };
      // Owner profile fetch
      let owner: UserProfile | null = null;
      if (data.uid) {
        try {
          const us = await getDoc(doc(db, 'users', data.uid));
          if (us.exists()) {
            const udata: any = us.data();
            owner = {
              uid: data.uid,
              email: udata.email || '',
              displayName: udata.displayName,
              phoneNumber: udata.phoneNumber,
              preferredContact: udata.preferredContact || 'email',
              photoURL: udata.photoURL || udata.photoData,
              createdAt: udata.createdAt?.toDate ? udata.createdAt.toDate() : new Date(),
            };
          }
        } catch (e) {
          // ignore owner fetch error
        }
      }
  return { item, owner, ownerUid: data.uid };
    } catch (e) {
      console.warn('Remote lookup failed', e);
      return { item: null, owner: null, raw: e };
    }
  };

  useEffect(() => {
    const getBarCodeScannerPermissions = async () => {
      const { status } = await Camera.requestCameraPermissionsAsync();
      setHasPermission(status === 'granted');
    };

    getBarCodeScannerPermissions();
  }, []);

  // Reset scanner when screen comes into focus
  useFocusEffect(
    React.useCallback(() => {
      setScanned(false);
      setCameraKey(prev => prev + 1); // Force camera remount
      return () => {
        // Optional cleanup when screen loses focus
      };
    }, [])
  );

  // Auto-reset scanner after 10 seconds of being paused
  useEffect(() => {
    if (scanned) {
      const timeout = setTimeout(() => {
        setScanned(false);
        setCameraKey(prev => prev + 1); // Force camera remount
      }, 10000); // 10 seconds

      return () => clearTimeout(timeout);
    }
  }, [scanned]);

  // Function to reset scanner manually
  const resetScanner = React.useCallback(() => {
    setScanned(false);
    setCameraReady(false);
    // Small delay to ensure camera properly resets
    setTimeout(() => {
      setCameraKey(prev => prev + 1); // Force camera remount
      setCameraReady(true);
    }, 200);
  }, []);

  const handleBarCodeScanned = async ({ data }: { data: string }) => {
    setScanned(true);
    setScannedQR(data);
    setLookupState('searching');

    // First: local cache
    const local = stickers.find(s => s.qrCode === data);
    if (local) {
      setItemInfo(local);
      setLookupState('found');
      setFoundItem(local);
      const isOwner = !!user && stickers.some(s => s.qrCode === data); // current user owns since we found in their list
      setFoundOwner(null);
      setFoundIsOwner(isOwner);
      return;
    }

    // Remote lookup
    const { item, owner, ownerUid } = await lookupItemInFirestore(data);
    if (item) {
      setItemInfo(item);
      if (owner) setOwnerInfo(owner);
      setLookupState('found');
      setFoundItem(item);
      setFoundOwner(owner || null);
      const isOwner = !!user && ownerUid === user.uid;
      setFoundIsOwner(isOwner);
      return;
    }

    setLookupState('not-found');
    // Not found anywhere: decide if it looks like a Fyndo sticker
    const isFyndoSticker = data.includes('FYNDO-') || data.includes('fyndo.app') || data.length >= 8;
    if (!isFyndoSticker) {
      // treat as not found non-fyndo
      setFoundItem(null);
    }
  };

  if (hasPermission === null) {
    return (
      <View className="flex-1 bg-gray-50 items-center justify-center">
        <Text className="text-lg text-gray-600">Requesting camera permission...</Text>
      </View>
    );
  }

  if (hasPermission === false) {
    return (
      <View className="flex-1 bg-gray-50 items-center justify-center px-8">
        <View className="w-24 h-24 bg-orange-100 rounded-full items-center justify-center mb-6">
          <Ionicons name="camera-outline" size={32} color="#F97316" />
        </View>
        <Text className="text-xl font-bold text-gray-900 mb-4 text-center">
          Camera Permission Required
        </Text>
        <Text className="text-gray-500 text-center mb-8">
          Please allow camera access to scan QR codes and help reunite lost items with their owners.
        </Text>
        <TouchableOpacity 
          className="bg-orange-500 px-8 py-4 rounded-2xl"
          onPress={() => {
            Camera.requestCameraPermissionsAsync().then(({ status }) => {
              setHasPermission(status === 'granted');
            });
          }}
        >
          <Text className="text-white font-semibold">Allow Camera Access</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const handleManualRegister = () => {
    const code = manualCode.trim();
    if (!code) return;
    setScannedQR(code);
    navigation.navigate('RegisterItem', { qrCode: code });
    setManualCode('');
    setShowManual(false);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <View className="flex-1">
      {cameraReady && (
        <CameraView
          key={`camera-${cameraKey}`}
          onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
          style={StyleSheet.absoluteFillObject}
          barcodeScannerSettings={{
            barcodeTypes: ["qr", "pdf417"],
          }}
        />
      )}
      
      {/* Overlay */}
      <View style={{ flex: 1, paddingHorizontal: horizontalPadding, paddingTop: headerTopPad + 40, paddingBottom: 12 }}>
        {/* Header */}
        <View className="items-center mb-4">
          <Text className="text-white font-bold" style={{ fontSize: isSmallHeight ? 18 : 20 }}>
            {scanned ? 'Scanning Paused' : 'Scan QR Sticker'}
          </Text>
          <Text className="text-white/80 text-center mt-2" style={{ fontSize: isSmallHeight ? 12 : 14 }}>
            {scanned
              ? 'Tap "Scan Again" to continue scanning'
              : 'Register your items or help return found ones'
            }
          </Text>
        </View>

        {/* Scanning Frame centered */}
        <View style={{ flexGrow: 1 }} className="items-center justify-center">
          <View className={`relative ${scanned ? 'opacity-50' : ''}`} style={{ width: frameSize, height: frameSize }}>
            <View className="absolute inset-0 border-2 border-white rounded-3xl opacity-50" />

            {/* Corner decorations */}
            <View className={`absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 rounded-tl-xl ${scanned ? 'border-gray-400' : 'border-orange-500'}`} />
            <View className={`absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 rounded-tr-xl ${scanned ? 'border-gray-400' : 'border-orange-500'}`} />
            <View className={`absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 rounded-bl-xl ${scanned ? 'border-gray-400' : 'border-orange-500'}`} />
            <View className={`absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 rounded-br-xl ${scanned ? 'border-gray-400' : 'border-orange-500'}`} />

            {/* Center crosshair */}
            <View className="absolute inset-0 items-center justify-center">
              <View className="w-8 h-8">
                <View className={`absolute top-4 left-0 right-0 h-0.5 ${scanned ? 'bg-gray-400' : 'bg-orange-500'}`} />
                <View className={`absolute left-4 top-0 bottom-0 w-0.5 ${scanned ? 'bg-gray-400' : 'bg-orange-500'}`} />
              </View>
            </View>

            {/* Scanning paused overlay */}
            {scanned && (
              <View className="absolute inset-0 bg-black/30 rounded-3xl items-center justify-center">
                <Ionicons name="pause-circle" size={48} color="white" />
                <Text className="text-white font-semibold mt-2">Scanning Paused</Text>
              </View>
            )}
          </View>
        </View>

        {/* Instructions (placed after frame so they never overlap) */}
        {!scanned && (
          <View className="mt-4" style={{ maxHeight: instructionsMaxHeight }}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View className="bg-black/55 rounded-2xl p-4">
                <Text className="text-white font-semibold text-center mb-2" style={{ fontSize:  isSmallHeight ? 14 : 16 }}>Two Ways to Use the Scanner</Text>
                <View className="mb-3">
                  <Text className="text-orange-300 font-semibold" style={{ fontSize: isSmallHeight ? 12 : 13 }}>1. Register New Sticker</Text>
                  <Text className="text-white/80 mt-1" style={{ fontSize: 11, lineHeight: 14 }}>Scan an unused Fyndo QR (or enter code manually) to register your item for protection.</Text>
                </View>
                <View>
                  <Text className="text-green-300 font-semibold" style={{ fontSize: isSmallHeight ? 12 : 13 }}>2. Found an Item?</Text>
                  <Text className="text-white/80 mt-1" style={{ fontSize: 11, lineHeight: 14 }}>Scan the QR on a found item to contact its owner and help return it.</Text>
                </View>
                <View className="flex-row mt-3 justify-center">
                  <TouchableOpacity
                    className="bg-orange-500 px-4 py-2 rounded-xl mr-2"
                    onPress={() => setShowManual(v => !v)}
                  >
                    <Text className="text-white font-semibold" style={{ fontSize: 11 }}>{showManual ? 'Hide Manual' : 'Enter Code'}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    className="bg-green-500 px-4 py-2 rounded-xl"
                    onPress={() => showAlert('How to Register', 'Peel & stick your Fyndo QR on the item, then scan it or enter its code to register.')}> 
                    <Text className="text-white font-semibold" style={{ fontSize: 11 }}>Help</Text>
                  </TouchableOpacity>
                </View>
                {showManual && (
                  <View className="mt-3">
                    <TextInput
                      value={manualCode}
                      onChangeText={setManualCode}
                      placeholder="Enter QR Code / ID"
                      placeholderTextColor="#ddd"
                      autoCapitalize="characters"
                      style={{ fontSize: 12, paddingVertical: 6 }}
                      className="bg-white/10 border border-white/20 rounded-xl px-3 text-white"
                    />
                    <TouchableOpacity
                      disabled={!manualCode.trim()}
                      onPress={handleManualRegister}
                      className={`mt-2 px-3 py-2 rounded-xl ${manualCode.trim() ? 'bg-orange-500' : 'bg-gray-500/40'}`}
                    >
                      <Text className="text-white font-semibold text-center" style={{ fontSize: 11 }}>Register This Code</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            </ScrollView>
          </View>
        )}

        {/* Bottom action buttons (no absolute positioning) */}
        <View className="mt-4">
          <View className="flex-row space-x-4">
            <TouchableOpacity
              className="flex-1 bg-white/90 rounded-2xl py-4 px-6 flex-row items-center justify-center"
              onPress={() => {
                showAlert(
                  'How it works',
                  'Register: Scan a fresh Fyndo QR or enter its code to add your item.\nFound item: Scan to contact owner if registered.'
                );
              }}
            >
              <Ionicons name="help-circle-outline" size={20} color="#F97316" />
              <Text className="text-orange-500 font-semibold ml-2" style={{ fontSize: isSmallHeight ? 12 : 14 }}>How it works</Text>
            </TouchableOpacity>
            {scanned && (
              <TouchableOpacity
                className="bg-orange-500 rounded-2xl py-4 px-6 flex-row items-center justify-center"
                onPress={resetScanner}
              >
                <Ionicons name="qr-code" size={20} color="white" />
                <Text className="text-white font-semibold ml-2" style={{ fontSize: isSmallHeight ? 12 : 14 }}>Scan Again</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>

      {scanned && (
        <View className="absolute inset-0 bg-black/60 items-center justify-end">
          <View className="w-full bg-white rounded-t-3xl px-6 pt-6 pb-10" style={{ maxHeight: '85%' }}>
            <View className="items-center mb-5">
              <View className="w-14 h-1.5 bg-gray-300 rounded-full mb-4" />
              <Text className="text-lg font-bold text-gray-900">
                {lookupState === 'searching' && 'Looking up item...'}
                {lookupState === 'found' && (foundItem?.itemName || 'Item Found')}
                {lookupState === 'not-found' && 'Unregistered Sticker'}
                {lookupState === 'error' && 'Lookup Error'}
              </Text>
              <Text className="text-gray-500 text-center mt-2 text-sm px-2">
                {lookupState === 'searching' && 'Checking Fyndo database for registration info.'}
                {lookupState === 'found' && (foundItem?.isLost ? 'This item is marked lost. Please help return it.' : 'Registered item.')}
                {lookupState === 'not-found' && 'This QR is not registered yet. You can register it now.'}
                {lookupState === 'error' && 'There was a problem looking up this code.'}
              </Text>
            </View>

            {lookupState === 'found' && foundItem && (
              <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
                <View className="bg-gray-50 rounded-2xl p-4 mb-4 border border-gray-100">
                  <View className="flex-row items-center mb-3">
                    <View className={`px-3 py-1 rounded-full ${foundItem.isLost ? 'bg-red-100' : 'bg-green-100'}`}>
                      <Text className={`text-xs font-semibold ${foundItem.isLost ? 'text-red-700' : 'text-green-700'}`}>{foundItem.isLost ? 'Lost' : 'Safe'}</Text>
                    </View>
                    <Text className="text-xs text-gray-400 ml-3">QR: {foundItem.qrId || '—'}</Text>
                  </View>
                  <Text className="text-sm font-semibold text-gray-700 mb-1">Description</Text>
                  <Text className="text-gray-800 text-sm leading-5 mb-3">{foundItem.itemDescription || '—'}</Text>
                  {foundItem.ownerNotes ? (
                    <View className="mt-2">
                      <Text className="text-sm font-semibold text-gray-700 mb-1">Owner Notes</Text>
                      <Text className="text-gray-700 text-sm leading-5">{foundItem.ownerNotes}</Text>
                    </View>
                  ) : null}
                </View>
              </ScrollView>
            )}

            {lookupState === 'not-found' && (
              <View className="bg-orange-50 border border-orange-200 rounded-2xl p-4 mb-6">
                <Text className="text-sm text-orange-700 leading-5">Register this sticker to protect your item and enable recovery if lost.</Text>
              </View>
            )}

            {/* Actions */}
            <View>
              {lookupState === 'searching' && (
                <TouchableOpacity disabled className="bg-gray-200 rounded-2xl py-4 items-center mb-3">
                  <Text className="text-gray-500 font-semibold">Searching...</Text>
                </TouchableOpacity>
              )}
              {lookupState === 'found' && foundItem && (
                <>
                  {foundIsOwner ? (
                    <TouchableOpacity
                      className="bg-orange-500 rounded-2xl py-4 items-center mb-3"
                      onPress={() => {
                        (navigation as any).navigate('ItemDetail', { stickerId: foundItem.id });
                        resetScanner();
                      }}
                    >
                      <Text className="text-white font-semibold">View Item</Text>
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity
                      className="bg-orange-500 rounded-2xl py-4 items-center mb-3"
                      onPress={() => {
                        (navigation as any).navigate('ItemPublic', { itemId: foundItem.id, ownerUid: foundOwner?.uid });
                        resetScanner();
                      }}
                    >
                      <Text className="text-white font-semibold">Check Item</Text>
                    </TouchableOpacity>
                  )}
                  {!foundIsOwner && (
                    <TouchableOpacity
                      className="bg-gray-900 rounded-2xl py-4 items-center mb-3"
                      onPress={() => {
                        // Guard: require a valid owner uid, otherwise warn
                        if (!foundOwner?.uid) {
                          showAlert('Unavailable', 'Owner info not available yet. Try again.');
                          return;
                        }
                        // Navigate to Chat with ownerUid; the room id is derived from participants and will reuse any existing conversation
                        (navigation as any).navigate('Chat', {
                          itemName: foundItem.itemName,
                          ownerName: foundOwner?.displayName || foundItem.ownerName,
                          qrId: foundItem.qrId,
                          ownerUid: foundOwner.uid,
                          itemId: foundItem.id
                        });
                        resetScanner();
                      }}
                    >
                      <Text className="text-white font-semibold">Contact Owner</Text>
                    </TouchableOpacity>
                  )}
                </>
              )}
              {lookupState === 'not-found' && (
                <TouchableOpacity
                  className="bg-orange-500 rounded-2xl py-4 items-center mb-3"
                  onPress={() => {
                    (navigation as any).navigate('RegisterItem', { qrCode: manualCode || '' });
                    resetScanner();
                  }}
                >
                  <Text className="text-white font-semibold">Register This Sticker</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                className="bg-white border border-gray-300 rounded-2xl py-4 items-center"
                onPress={resetScanner}
              >
                <Text className="text-gray-700 font-semibold">Scan Again</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}
      <AlertComponent />
  </View>
  </KeyboardAvoidingView>
  );
}
