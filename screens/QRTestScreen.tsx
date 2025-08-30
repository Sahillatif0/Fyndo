import React from 'react';
import { View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '../types/navigation';
import { testQRCodes } from '../utils/demoData';
import { useCustomAlert } from '../components/CustomAlert';

type QRTestScreenNavigationProp = StackNavigationProp<RootStackParamList>;

export default function QRTestScreen() {
  const navigation = useNavigation<QRTestScreenNavigationProp>();
  const { showAlert, AlertComponent } = useCustomAlert();

  const simulateQRScan = (qrCode: string) => {
    showAlert(
      'QR Code Scanned',
      `Simulating scan of: ${qrCode}`,
      [
        {
          text: 'Test Registration',
          onPress: () => {
            navigation.navigate('RegisterItem', { qrCode });
          }
        },
        {
          text: 'Cancel',
          style: 'cancel'
        }
      ]
    );
  };

  return (
    <View className="flex-1 bg-gray-50">
      <View className="bg-white px-6 pt-12 pb-6">
        <Text className="text-2xl font-bold text-gray-900 mb-2">QR Test Tool</Text>
        <Text className="text-gray-500">Test the registration flow with demo QR codes</Text>
      </View>

      <ScrollView className="flex-1 px-6 pt-6">
        <Text className="text-lg font-bold text-gray-900 mb-4">Demo QR Codes</Text>
        
        {testQRCodes.map((qrCode, index) => (
          <TouchableOpacity
            key={index}
            className="bg-white rounded-2xl p-4 mb-3 shadow-sm border border-gray-100"
            onPress={() => simulateQRScan(qrCode)}
          >
            <View className="flex-row items-center">
              <View className="w-12 h-12 bg-orange-100 rounded-lg items-center justify-center mr-4">
                <Ionicons name="qr-code" size={24} color="#F97316" />
              </View>
              <View className="flex-1">
                <Text className="font-semibold text-gray-900">{qrCode}</Text>
                <Text className="text-sm text-gray-500">Tap to simulate scan</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>
      <AlertComponent />
    </View>
  );
}
