import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { CameraView, Camera } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '../types/navigation';
import { useScanStore, useStickersStore } from '../store';
import { useCustomAlert } from '../components/CustomAlert';

type ScanScreenNavigationProp = StackNavigationProp<RootStackParamList>;

export default function ScanScreen() {
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [scanned, setScanned] = useState(false);
  const [cameraKey, setCameraKey] = useState(0); // Add camera key state
  const [cameraReady, setCameraReady] = useState(true); // Add camera ready state
  const navigation = useNavigation<ScanScreenNavigationProp>();
  const { setScannedQR, setItemInfo, setOwnerInfo } = useScanStore();
  const { stickers } = useStickersStore();
  const { showAlert, AlertComponent } = useCustomAlert();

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

  const handleBarCodeScanned = ({ data }: { data: string }) => {
    setScanned(true);
    setScannedQR(data);

    // Check if this QR code is registered in our system
    const foundSticker = stickers.find(sticker => sticker.qrCode === data);
    
    if (foundSticker) {
      // Found a registered item!
      setItemInfo(foundSticker);
      
      showAlert(
        foundSticker.isLost ? '🎉 Found Lost Item!' : '📱 Item Found',
        foundSticker.isLost 
          ? `You found "${foundSticker.itemName}"! The owner is looking for this item.`
          : `This is "${foundSticker.itemName}" and it's registered in Fyndo.`,
        [
          {
            text: 'Contact Owner',
            onPress: () => {
              // Navigate to contact owner screen
              navigation.navigate('Chat', {
                itemName: foundSticker.itemName,
                ownerName: foundSticker.ownerName,
                qrId: foundSticker.qrId
              });
              resetScanner();
            },
          },
          {
            text: 'Scan Again',
            onPress: () => resetScanner(),
          },
        ]
      );
    } else {
      // QR code not found in system - check if it's a Fyndo sticker
      const isFyndoSticker = data.includes('FYNDO-') || data.includes('fyndo.app') || data.length >= 8;
      
      if (isFyndoSticker) {
        // This looks like a Fyndo sticker that needs registration
        showAlert(
          '🏷️ Register Your Item',
          'This is an unregistered Fyndo sticker. Register your item to protect it from getting lost.',
          [
            {
              text: 'Register My Item',
              onPress: () => {
                navigation.navigate('RegisterItem', { qrCode: data });
                resetScanner();
              },
            },
            {
              text: 'Cancel',
              onPress: () => resetScanner(),
            },
          ]
        );
      } else {
        // Not a Fyndo sticker
        showAlert(
          'Not a Fyndo Sticker',
          'This QR code is not from Fyndo. Please scan a Fyndo QR sticker to register your items.',
          [
            {
              text: 'Scan Again',
              onPress: () => resetScanner(),
            },
          ]
        );
      }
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

  return (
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
      <View className="flex-1 items-center justify-center">
        {/* Header */}
        <View className="absolute top-16 left-0 right-0 px-6">
          <View className="flex-row items-center justify-center">
            <Text className="text-white font-bold text-lg">
              {scanned ? 'Scanning Paused' : 'Scan QR Sticker'}
            </Text>
          </View>
          <Text className="text-white/80 text-center mt-2">
            {scanned 
              ? 'Tap "Scan Again" to continue scanning'
              : 'Register your items or help return found ones'
            }
          </Text>
        </View>

        {/* Scanning Frame */}
        <View className={`w-64 h-64 relative ${scanned ? 'opacity-50' : ''}`}>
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

        {/* Instructions */}
        <View className="absolute bottom-32 left-0 right-0 px-8">
          <View className="bg-black/50 rounded-2xl p-6 items-center">
            <Text className="text-white font-semibold text-lg mb-2">
              Found something? Scan its QR code
            </Text>
            <Text className="text-white/80 text-center">
              If it's registered in Fyndo, you can contact the owner and be a hero!
            </Text>
          </View>
        </View>

        {/* Help button and Scan Again button */}
        <View className="absolute bottom-16 left-0 right-0 px-8">
          <View className="flex-row space-x-4">
            <TouchableOpacity 
              className="flex-1 bg-white/90 rounded-2xl py-4 px-6 flex-row items-center justify-center"
              onPress={() => {
                showAlert(
                  'How it works',
                  '1. Scan the QR code on a lost item\n2. If registered, you\'ll see owner info\n3. Contact them to return the item\n4. Be a hero! 🦸‍♀️'
                );
              }}
            >
              <Ionicons name="help-circle-outline" size={20} color="#F97316" />
              <Text className="text-orange-500 font-semibold ml-2">How it works</Text>
            </TouchableOpacity>
            
            {scanned && (
              <TouchableOpacity 
                className="bg-orange-500 rounded-2xl py-4 px-6 flex-row items-center justify-center"
                onPress={resetScanner}
              >
                <Ionicons name="qr-code" size={20} color="white" />
                <Text className="text-white font-semibold ml-2">Scan Again</Text>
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
              Checking if this item is registered...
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
  );
}
