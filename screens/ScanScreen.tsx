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
      const isOwner = !!user && stickers.some(s => s.qrCode === data); // current user owns since we found in their list
      showAlert(
        local.isLost ? '🎉 Found Lost Item!' : '📱 Item Found',
        local.isLost
          ? `You found "${local.itemName}"! The owner is looking for this item.`
          : `This is "${local.itemName}" and it's registered in Fyndo.`,
        [
          !isOwner && {
            text: 'Contact Owner',
            onPress: () => {
              navigation.navigate('Chat', {
                itemName: local.itemName,
                ownerName: local.ownerName,
                qrId: local.qrId,
                ownerUid: owner?.uid || 'unknown'
              });
              resetScanner();
            },
          },
          isOwner && {
            text: 'View Item',
            onPress: () => {
              navigation.navigate('ItemDetail', { id: local.id });
              resetScanner();
            }
          },
          {
            text: 'Scan Again',
            onPress: () => resetScanner(),
          },
        ].filter(Boolean) as any
      );
      return;
    }

    // Remote lookup
    const { item, owner, ownerUid } = await lookupItemInFirestore(data);
    if (item) {
      setItemInfo(item);
      if (owner) setOwnerInfo(owner);
      setLookupState('found');
      const isOwner = !!user && ownerUid === user.uid;
      showAlert(
        item.isLost ? '🎉 Found Lost Item!' : '📱 Item Found',
        item.isLost
          ? `You found "${item.itemName}"! The owner is looking for this item.`
          : `This is "${item.itemName}" and it's registered in Fyndo.`,
        [
          !isOwner && {
            text: 'Contact Owner',
            onPress: () => {
              navigation.navigate('Chat', {
                itemName: item.itemName,
                ownerName: owner?.displayName || item.ownerName,
                qrId: item.qrId,
                ownerUid: ownerUid || owner?.uid || 'unknown'
              });
              resetScanner();
            },
          },
          isOwner && {
            text: 'Add To My Items', // Because local cache missed it (maybe just logged in elsewhere earlier)
            onPress: () => {
              navigation.navigate('My Items');
              resetScanner();
            }
          },
          {
            text: 'Scan Again',
            onPress: () => resetScanner(),
          },
        ].filter(Boolean) as any
      );
      return;
    }

    setLookupState('not-found');
    // Not found anywhere: decide if it looks like a Fyndo sticker
    const isFyndoSticker = data.includes('FYNDO-') || data.includes('fyndo.app') || data.length >= 8;
    if (isFyndoSticker) {
      showAlert(
        '🏷️ Register Your Item',
        'This sticker is not yet registered. Register it now to enable recovery if lost.',
        [
          {
            text: 'Register My Item',
            onPress: () => {
              navigation.navigate('RegisterItem', { qrCode: data });
              resetScanner();
            },
          },
          { text: 'Scan Again', onPress: () => resetScanner() },
        ]
      );
    } else {
      showAlert(
        'Not a Fyndo Sticker',
        'This QR code does not match a registered Fyndo sticker.',
        [ { text: 'Scan Again', onPress: () => resetScanner() } ]
      );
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
        <View className="absolute inset-0 bg-black/50 items-center justify-center">
          <View className="bg-white rounded-2xl p-8 mx-8 items-center">
            <View className="w-16 h-16 bg-orange-100 rounded-full items-center justify-center mb-4">
              <Ionicons name="qr-code" size={32} color="#F97316" />
            </View>
            <Text className="text-xl font-bold text-gray-900 mb-2">QR Code Scanned!</Text>
            <Text className="text-gray-500 text-center mb-6">
              {lookupState === 'searching' && 'Checking if this item is registered...'}
              {lookupState === 'not-found' && 'Not registered yet.'}
              {lookupState === 'error' && 'Lookup failed. You can try again.'}
              {lookupState === 'found' && 'Item registered.'}
            </Text>
            <TouchableOpacity 
              className="bg-orange-500 px-6 py-3 rounded-xl"
              onPress={resetScanner}
            >
              <Text className="text-white font-semibold">Scan Another</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
      <AlertComponent />
  </View>
  </KeyboardAvoidingView>
  );
}
