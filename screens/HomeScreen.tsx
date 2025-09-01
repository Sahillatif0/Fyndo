import React, { useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StatusBar, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { TabParamList } from '../types/navigation';
import { useAuthStore, useStickersStore } from '../store';
import { addDemoData } from '../utils/demoData';
import { useResponsive } from '../hooks/useResponsive';

type HomeScreenNavigationProp = BottomTabNavigationProp<TabParamList, 'Home'>;

export default function HomeScreen() {
  const navigation = useNavigation<HomeScreenNavigationProp>();
  const { isSmallPhone, scale } = useResponsive();
  const { width } = useWindowDimensions();
  const { userProfile, user } = useAuthStore();
  const { stickers } = useStickersStore();

  // Add demo data if no stickers exist
  useEffect(() => {
    if (stickers.length === 0) {
      addDemoData();
    }
  }, [stickers.length]);

  const lostItems = stickers.filter(s => s.isLost);
  const safeItems = stickers.filter(s => !s.isLost);

  const QuickAction = ({ icon, title, subtitle, onPress, color = "bg-orange-500" }: {
    icon: string;
    title: string;
    subtitle: string;
    onPress: () => void;
    color?: string;
  }) => (
    <TouchableOpacity 
      className={`${color} rounded-2xl shadow-sm border border-black/5`}
      onPress={onPress}
    >
      <View className="flex-row items-center justify-between" style={{ padding: scale(12), minHeight: scale(80) }}>
        <View className="flex-1 justify-center" style={{ paddingRight: scale(8) }}>
          <Text className="text-white font-bold" style={{ fontSize: scale(isSmallPhone ? 14 : 16), marginBottom: scale(2) }} numberOfLines={1}>{title}</Text>
          <Text className="text-white/80" style={{ fontSize: scale(isSmallPhone ? 11 : 13), lineHeight: scale(isSmallPhone ? 14 : 16) }} numberOfLines={2}>{subtitle}</Text>
        </View>
        <View className="bg-white/20 rounded-xl items-center justify-center" style={{ width: scale(40), height: scale(40) }}>
          <Ionicons name={icon as any} size={scale(20)} color="white" />
        </View>
      </View>
    </TouchableOpacity>
  );

  const RecentItemCard = ({ item }: { item: any }) => (
    <TouchableOpacity 
      className="bg-white rounded-2xl mr-4 shadow-sm border border-gray-100"
      activeOpacity={0.7}
      onPress={() => { (navigation as any).navigate('ItemDetail', { stickerId: item.id }); }}
      style={{ padding: scale(16), width: isSmallPhone ? scale(180) : scale(208) }}
    >
      <View className="flex-row items-center mb-4">
        <View className={`rounded-xl mr-3 items-center justify-center ${item.isLost ? 'bg-red-100' : 'bg-green-100'}`} style={{ width: scale(48), height: scale(48) }}>
          <Ionicons name={item.isLost ? 'alert-circle' : 'shield-checkmark'} size={scale(22)} color={item.isLost ? '#EF4444' : '#10B981'} />
        </View>
        <View className="flex-1">
          <Text className="font-bold text-gray-900" style={{ fontSize: scale(14) }} numberOfLines={1}>{item.itemName}</Text>
          <Text className="text-gray-500" style={{ fontSize: scale(12) }}>{item.category}</Text>
        </View>
        {item.isLost && (
          <View className="bg-red-500 rounded-full" style={{ width: scale(10), height: scale(10) }} />
        )}
      </View>
      <Text className="text-gray-600" style={{ fontSize: scale(12), lineHeight: scale(16) }} numberOfLines={2}>{item.itemDescription}</Text>
  {/* lostLocation removed */}
      <View className="mt-3 pt-3 border-t border-gray-100">
        <Text className="text-gray-400" style={{ fontSize: scale(10) }}>QR ID: {item.qrId}</Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <View className="flex-1 bg-gray-50">
      <StatusBar barStyle="dark-content" backgroundColor="#F9FAFB" />
      
      {/* Header */}
      <View className="bg-white rounded-b-3xl shadow-sm border-b border-gray-100" style={{ paddingHorizontal: scale(24), paddingTop: scale( isSmallPhone ? 48 : 64), paddingBottom: scale(24) }}>
        <View className="flex-row items-center justify-between" style={{ marginBottom: scale(24) }}>
          <View className="flex-1" style={{ paddingRight: scale(12) }}>
            <Text className="text-gray-500" style={{ fontSize: scale(12), marginBottom: scale(4) }}>Welcome back,</Text>
            <Text className="font-bold text-gray-900" style={{ fontSize: scale(isSmallPhone ? 20 : 24) }} numberOfLines={1}>{userProfile?.displayName || user?.email?.split('@')[0] || 'Fyndo User'}</Text>
          </View>
          <TouchableOpacity className="bg-orange-100 rounded-full items-center justify-center shadow-sm" style={{ width: scale(48), height: scale(48) }}>
            <Ionicons name="notifications-outline" size={scale(22)} color="#F97316" />
          </TouchableOpacity>
        </View>
        <View className="flex-row" style={{ gap: scale(12) }}>
          {[{
            count: safeItems.length, color: 'green', label: 'Items Safe', icon: 'shield-checkmark'
          }, { count: lostItems.length, color: 'red', label: 'Items Lost', icon: 'alert-circle' }, { count: stickers.length, color: 'orange', label: 'Total Items', icon: 'pricetag' }].map(card => (
            <View key={card.label} className={`flex-1 rounded-2xl border shadow-sm bg-${card.color}-50 border-${card.color}-200`} style={{ padding: scale(16) }}>
              <View className="flex-row items-center justify-between" style={{ marginBottom: scale(8) }}>
                <Text className={`font-bold text-${card.color}-600`} style={{ fontSize: scale(20) }}>{card.count}</Text>
                <View className={`rounded-full items-center justify-center bg-${card.color}-100`} style={{ width: scale(32), height: scale(32) }}>
                  <Ionicons name={card.icon as any} size={scale(16)} color={card.color === 'green' ? '#10B981' : card.color === 'red' ? '#EF4444' : '#F97316'} />
                </View>
              </View>
              <Text className={`font-medium text-${card.color}-600`} style={{ fontSize: scale(12) }}>{card.label}</Text>
            </View>
          ))}
        </View>
      </View>

  <ScrollView className="flex-1" contentContainerStyle={{ paddingHorizontal: scale(24), paddingTop: scale(24) }} showsVerticalScrollIndicator={false}>
        {/* Quick Actions */}
        <View className="flex-row items-center justify-between" style={{ marginBottom: scale(16) }}>
          <Text className="font-bold text-gray-900" style={{ fontSize: scale(18) }}>Quick Actions</Text>
          <Text className="text-gray-500" style={{ fontSize: scale(12) }}>Get started</Text>
        </View>

        <View style={{ gap: scale(12), marginBottom: scale(24) }}>
          <QuickAction
            icon="qr-code-outline"
            title="Scan QR Sticker"
            subtitle="Register items or help return found ones"
            onPress={() => navigation.navigate('Scan')}
          />
          
          <View className="flex-row" style={{ gap: scale(12), marginTop: scale(0) }}>
            <View className="flex-1">
              <QuickAction
                icon="add-circle-outline"
                title="Register Item"
                subtitle="Protect your belongings"
                color="bg-emerald-500"
                onPress={() => navigation.navigate('Scan')}
              />
            </View>
            <View className="flex-1">
              <QuickAction
                icon="list-outline"
                title="My Items"
                subtitle="View and manage items"
                color="bg-purple-500"
                onPress={() => navigation.navigate('My Items')}
              />
            </View>
          </View>
        </View>

        {/* Recent Items */}
        {stickers.length > 0 && (
          <View style={{ marginBottom: scale(24) }}>
            <View className="flex-row items-center justify-between" style={{ marginBottom: scale(16) }}>
              <View>
                <Text className="font-bold text-gray-900" style={{ fontSize: scale(18) }}>Your Items</Text>
                <Text className="text-gray-500" style={{ fontSize: scale(12) }}>{stickers.length} item{stickers.length > 1 ? 's' : ''} registered</Text>
              </View>
              <TouchableOpacity className="flex-row items-center" onPress={() => navigation.navigate('My Items' as never)}>
                <Text className="text-orange-500 font-semibold" style={{ marginRight: scale(4), fontSize: scale(12) }}>See all</Text>
                <Ionicons name="chevron-forward" size={scale(14)} color="#F97316" />
              </TouchableOpacity>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingLeft: scale(4) }}>
              {stickers.slice(0, 5).map((item, index) => <RecentItemCard key={index} item={item} />)}
              {stickers.length > 5 && (
                <TouchableOpacity className="bg-gray-100 rounded-2xl items-center justify-center border border-gray-200" style={{ padding: scale(20), width: scale(128) }} onPress={() => navigation.navigate('My Items' as never)}>
                  <Ionicons name="add" size={scale(24)} color="#6B7280" />
                  <Text className="text-gray-600 font-medium" style={{ fontSize: scale(12), marginTop: scale(8) }}>See More</Text>
                  <Text className="text-gray-500" style={{ fontSize: scale(10) }}>+{stickers.length - 5} items</Text>
                </TouchableOpacity>
              )}
            </ScrollView>
          </View>
        )}

        {/* Lost Items Alert */}
        {lostItems.length > 0 && (
          <View className="border border-red-200 rounded-3xl" style={{ padding: scale(20), marginBottom: scale(32), backgroundColor: '#FEF2F2' }}>
            <View className="flex-row items-center" style={{ marginBottom: scale(16) }}>
              <View className="bg-red-100 rounded-full items-center justify-center" style={{ width: scale(48), height: scale(48), marginRight: scale(12) }}>
                <Ionicons name="alert-circle" size={scale(24)} color="#EF4444" />
              </View>
              <View className="flex-1">
                <Text className="font-bold text-red-700" style={{ fontSize: scale(16) }}>Lost Items Alert</Text>
                <Text className="text-red-600" style={{ fontSize: scale(12) }}>Requires attention</Text>
              </View>
            </View>
            <Text className="text-red-700" style={{ fontSize: scale(12), lineHeight: scale(18), marginBottom: scale(20) }}>
              You have {lostItems.length} lost item{lostItems.length > 1 ? 's' : ''}. Keep hope! Someone might find {lostItems.length > 1 ? 'them' : 'it'} and contact you through Fyndo.
            </Text>
            <TouchableOpacity className="bg-red-500 rounded-2xl flex-row items-center justify-center" style={{ paddingVertical: scale(14) }} onPress={() => navigation.navigate('My Items' as never)}>
              <Ionicons name="search-outline" size={scale(20)} color="white" />
              <Text className="text-white font-semibold text-center" style={{ marginLeft: scale(8), fontSize: scale(13) }}>View Lost Items</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Getting Started */}
        {stickers.length === 0 && (
          <View className="bg-white rounded-3xl items-center shadow-sm border border-gray-100" style={{ padding: scale(32), marginHorizontal: scale(4) }}>
            <View className="bg-orange-100 rounded-full items-center justify-center" style={{ width: scale(96), height: scale(96), marginBottom: scale(24) }}>
              <Ionicons name="shield-checkmark-outline" size={scale(36)} color="#F97316" />
            </View>
            <Text className="font-bold text-gray-900 text-center" style={{ fontSize: scale(20), marginBottom: scale(12) }}>Protect Your Belongings</Text>
            <Text className="text-gray-500 text-center" style={{ fontSize: scale(12), lineHeight: scale(18), marginBottom: scale(32), paddingHorizontal: scale(12) }}>Get Fyndo QR stickers and scan them to register your valuable items. Never worry about losing them again!</Text>
            <TouchableOpacity className="bg-orange-500 rounded-2xl flex-row items-center" style={{ paddingHorizontal: scale(32), paddingVertical: scale(16) }} onPress={() => navigation.navigate('Scan' as never)}>
              <Ionicons name="qr-code-outline" size={scale(20)} color="white" />
              <Text className="text-white font-semibold" style={{ marginLeft: scale(8), fontSize: scale(14) }}>Register First Item</Text>
            </TouchableOpacity>
            <View className="flex-row" style={{ marginTop: scale(32), columnGap: scale(32) }}>
              {[{n:1,c:'blue',t:'Scan QR'},{n:2,c:'green',t:'Register'},{n:3,c:'purple',t:'Protected'}].map(step => (
                <View key={step.n} className="items-center">
                  <View className={`rounded-full items-center justify-center bg-${step.c}-100`} style={{ width: scale(48), height: scale(48), marginBottom: scale(8) }}>
                    <Text className={`font-bold text-${step.c}-600`} style={{ fontSize: scale(14) }}>{step.n}</Text>
                  </View>
                  <Text className="text-gray-500 text-center" style={{ fontSize: scale(10) }}>{step.t}</Text>
                </View>
              ))}
            </View>
          </View>
        )}
        
  <View style={{ height: scale(96) }} />
      </ScrollView>

      {/* Floating Action Button */}
      <TouchableOpacity className="bg-orange-500 rounded-full items-center justify-center shadow-xl border-4 border-white" style={{ position: 'absolute', bottom: scale(32), right: scale(24), width: scale(64), height: scale(64) }} onPress={() => navigation.navigate('Scan' as never)} activeOpacity={0.8}>
        <Ionicons name="qr-code" size={scale(26)} color="white" />
      </TouchableOpacity>
    </View>
  );
}
