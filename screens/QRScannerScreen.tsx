import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { BarCodeScanner } from 'expo-barcode-scanner';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useCustomAlert } from '../components/CustomAlert';

export default function QRScannerScreen() {
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [scanned, setScanned] = useState(false);
  const navigation = useNavigation();
  const { showAlert, AlertComponent } = useCustomAlert();

  useEffect(() => {
    const getBarCodeScannerPermissions = async () => {
      const { status } = await BarCodeScanner.requestPermissionsAsync();
      setHasPermission(status === 'granted');
    };

    getBarCodeScannerPermissions();
  }, []);

  const handleBarCodeScanned = ({ type, data }: { type: string; data: string }) => {
    setScanned(true);
    showAlert(
      'QR Code Scanned!',
      `Type: ${type}\nData: ${data}`,
      [
        {
          text: 'Register Item',
          onPress: () => {
            // Navigate to item details form with scanned data
            console.log('Navigate to ItemDetails with data:', data);
            navigation.goBack();
          },
        },
        {
          text: 'Scan Again',
          onPress: () => setScanned(false),
        },
      ]
    );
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
          Please allow camera access to scan QR codes and register your items.
        </Text>
        <TouchableOpacity 
          className="bg-orange-500 px-8 py-4 rounded-2xl"
          onPress={() => {
            // Re-request permissions
            BarCodeScanner.requestPermissionsAsync().then(({ status }) => {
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
      <BarCodeScanner
        onBarCodeScanned={scanned ? undefined : handleBarCodeScanned}
        style={StyleSheet.absoluteFillObject}
      />
      
      {/* Overlay */}
      <View className="flex-1 items-center justify-center">
        {/* Header */}
        <View className="absolute top-16 left-0 right-0 px-6">
          <View className="flex-row items-center justify-between">
            <TouchableOpacity 
              className="w-12 h-12 bg-black/20 rounded-full items-center justify-center"
              onPress={() => navigation.goBack()}
            >
              <Ionicons name="arrow-back" size={24} color="white" />
            </TouchableOpacity>
            <Text className="text-white font-bold text-lg">Scan QR Code</Text>
            <View className="w-12 h-12" />
          </View>
        </View>

        {/* Scanning Frame */}
        <View className="w-64 h-64 relative">
          <View className="absolute inset-0 border-2 border-white rounded-3xl opacity-50" />
          
          {/* Corner decorations */}
          <View className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-orange-500 rounded-tl-xl" />
          <View className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-orange-500 rounded-tr-xl" />
          <View className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-orange-500 rounded-bl-xl" />
          <View className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-orange-500 rounded-br-xl" />
          
          {/* Center crosshair */}
          <View className="absolute inset-0 items-center justify-center">
            <View className="w-8 h-8">
              <View className="absolute top-4 left-0 right-0 h-0.5 bg-orange-500" />
              <View className="absolute left-4 top-0 bottom-0 w-0.5 bg-orange-500" />
            </View>
          </View>
        </View>

        {/* Instructions */}
        <View className="absolute bottom-32 left-0 right-0 px-8">
          <View className="bg-black/50 rounded-2xl p-6 items-center">
            <Text className="text-white font-semibold text-lg mb-2">
              Position QR code in the frame
            </Text>
            <Text className="text-white/80 text-center">
              Hold your device steady and make sure the QR code is clearly visible
            </Text>
          </View>
        </View>

        {/* Manual entry option */}
        <View className="absolute bottom-16 left-0 right-0 px-8">
          <TouchableOpacity 
            className="bg-white/90 rounded-2xl py-4 px-6 flex-row items-center justify-center"
            onPress={() => {
              // Navigate to manual entry
              console.log('Navigate to manual entry');
              navigation.goBack();
            }}
          >
            <Ionicons name="create-outline" size={20} color="#F97316" />
            <Text className="text-orange-500 font-semibold ml-2">Enter manually</Text>
          </TouchableOpacity>
        </View>
      </View>

      {scanned && (
        <View className="absolute inset-0 bg-black/50 items-center justify-center">
          <View className="bg-white rounded-2xl p-8 mx-8 items-center">
            <View className="w-16 h-16 bg-green-100 rounded-full items-center justify-center mb-4">
              <Ionicons name="checkmark" size={32} color="#10B981" />
            </View>
            <Text className="text-xl font-bold text-gray-900 mb-2">Scanned!</Text>
            <Text className="text-gray-500 text-center mb-6">
              QR code has been successfully scanned. What would you like to do?
            </Text>
            <View className="flex-row space-x-4">
              <TouchableOpacity 
                className="bg-gray-100 px-6 py-3 rounded-xl"
                onPress={() => setScanned(false)}
              >
                <Text className="text-gray-700 font-semibold">Scan Again</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                className="bg-orange-500 px-6 py-3 rounded-xl"
                onPress={() => {
                  // Process the scanned data
                  console.log('Process scanned data');
                }}
              >
                <Text className="text-white font-semibold">Continue</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}
      <AlertComponent />
    </View>
  );
}
