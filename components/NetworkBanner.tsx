import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, Linking, Platform } from 'react-native';
import NetInfo, { NetInfoState } from '@react-native-community/netinfo';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { db } from '../config/firebase';
import { enableNetwork } from 'firebase/firestore';

export default function NetworkBanner() {
  const insets = useSafeAreaInsets();
  const [net, setNet] = useState<NetInfoState | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const sub = NetInfo.addEventListener(state => {
      setNet(state);
      // Re-show banner on state changes
      setDismissed(false);
    });
    return () => sub();
  }, []);

  const online = !!net?.isConnected && !!net?.isInternetReachable;
  if (online || dismissed) return null;

  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', top: insets.top + 4, left: 0, right: 0, zIndex: 9999 }}>
      <View className="mx-3 rounded-2xl bg-red-50 border border-red-200 px-3 py-2 flex-row items-center">
        <Ionicons name="cloud-offline" size={16} color="#DC2626" />
        <Text className="text-red-700 text-xs ml-2 flex-1">
          No internet connection. Some actions won't work. Check data/Wi‑Fi or try again.
        </Text>
        <TouchableOpacity onPress={() => { try { enableNetwork(db); } catch {} }} className="px-2 py-1 bg-red-100 rounded-lg ml-2">
          <Text className="text-red-700 text-[11px]">Retry</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => { Linking.openSettings?.(); }} className="px-2 py-1 bg-red-100 rounded-lg ml-2">
          <Text className="text-red-700 text-[11px]">Settings</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setDismissed(true)} className="ml-1 px-2 py-1">
          <Ionicons name="close" size={14} color="#DC2626" />
        </TouchableOpacity>
      </View>
    </View>
  );
}
