import React, { useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StatusBar } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { TabParamList } from '../types/navigation';
import { useAuthStore, useStickersStore } from '../store';
import { addDemoData } from '../utils/demoData';

type HomeScreenNavigationProp = BottomTabNavigationProp<TabParamList, 'Home'>;

export default function HomeScreen() {
  const navigation = useNavigation<HomeScreenNavigationProp>();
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
      className={`${color} rounded-2xl p-4 shadow-sm border border-black/5 min-h-[80px] mr-2`}
      onPress={onPress}
    >
      <View className="flex-row items-center justify-between ">
        <View className="flex-1 pr-3 justify-center">
          <Text className="text-white font-bold text-base mb-1" numberOfLines={1}>{title}</Text>
          <Text className="text-white/80 text-sm leading-4" numberOfLines={2}>{subtitle}</Text>
        </View>
        <View className="w-10 h-10 bg-white/20 rounded-xl items-center justify-center">
          <Ionicons name={icon as any} size={20} color="white" />
        </View>
      </View>
    </TouchableOpacity>
  );

  const RecentItemCard = ({ item }: { item: any }) => (
    <TouchableOpacity 
      className="bg-white rounded-2xl p-5 mr-4 shadow-sm border border-gray-100 w-52"
      activeOpacity={0.7}
    >
      <View className="flex-row items-center mb-4">
        <View className={`w-12 h-12 rounded-xl mr-3 items-center justify-center ${
          item.isLost ? 'bg-red-100' : 'bg-green-100'
        }`}>
          <Ionicons 
            name={item.isLost ? 'alert-circle' : 'shield-checkmark'} 
            size={22} 
            color={item.isLost ? '#EF4444' : '#10B981'} 
          />
        </View>
        <View className="flex-1">
          <Text className="font-bold text-gray-900 text-base" numberOfLines={1}>{item.itemName}</Text>
          <Text className="text-sm text-gray-500">{item.category}</Text>
        </View>
        {item.isLost && (
          <View className="w-3 h-3 bg-red-500 rounded-full" />
        )}
      </View>
      <Text className="text-sm text-gray-600 leading-5" numberOfLines={2}>
        {item.itemDescription}
      </Text>
      {item.isLost && (
        <View className="mt-3 pt-3 border-t border-gray-100">
          <Text className="text-xs text-red-600 font-medium" numberOfLines={1}>
            📍 Lost: {item.lostLocation}
          </Text>
        </View>
      )}
      <View className="mt-3 pt-3 border-t border-gray-100">
        <Text className="text-xs text-gray-400">
          QR ID: {item.qrId}
        </Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <View className="flex-1 bg-gray-50">
      <StatusBar barStyle="dark-content" backgroundColor="#F9FAFB" />
      
      {/* Header */}
      <View className="bg-white px-6 pt-16 pb-6 rounded-b-3xl shadow-sm border-b border-gray-100">
        <View className="flex-row items-center justify-between mb-6">
          <View className="flex-1 pr-4">
            <Text className="text-sm text-gray-500 mb-1">Welcome back,</Text>
            <Text className="text-2xl font-bold text-gray-900" numberOfLines={1}>
              {userProfile?.displayName || user?.email?.split('@')[0] || 'Fyndo User'}
            </Text>
          </View>
          <TouchableOpacity className="w-12 h-12 bg-orange-100 rounded-full items-center justify-center shadow-sm">
            <Ionicons name="notifications-outline" size={22} color="#F97316" />
          </TouchableOpacity>
        </View>

        {/* Stats Overview */}
        <View className="flex-row justify-between space-x-3 gap-2">
          <View className="flex-1 bg-green-50 rounded-2xl p-4 border border-green-100 shadow-sm">
            <View className="flex-row items-center justify-between mb-2">
              <Text className="text-2xl font-bold text-green-600">{safeItems.length}</Text>
              <View className="w-8 h-8 bg-green-100 rounded-full items-center justify-center">
                <Ionicons name="shield-checkmark" size={16} color="#10B981" />
              </View>
            </View>
            <Text className="text-sm text-green-600 font-medium">Items Safe</Text>
          </View>
          <View className="flex-1 bg-red-50 rounded-2xl p-4 border border-red-100 shadow-sm">
            <View className="flex-row items-center justify-between mb-2">
              <Text className="text-2xl font-bold text-red-600">{lostItems.length}</Text>
              <View className="w-8 h-8 bg-red-100 rounded-full items-center justify-center">
                <Ionicons name="alert-circle" size={16} color="#EF4444" />
              </View>
            </View>
            <Text className="text-sm text-red-600 font-medium">Items Lost</Text>
          </View>
          <View className="flex-1 bg-orange-50 rounded-2xl p-4 border border-orange-100 shadow-sm">
            <View className="flex-row items-center justify-between mb-2">
              <Text className="text-2xl font-bold text-orange-600">{stickers.length}</Text>
              <View className="w-8 h-8 bg-orange-100 rounded-full items-center justify-center">
                <Ionicons name="pricetag" size={16} color="#F97316" />
              </View>
            </View>
            <Text className="text-sm text-orange-600 font-medium">Total Items</Text>
          </View>
        </View>
      </View>

      <ScrollView className="flex-1 px-6 pt-6" showsVerticalScrollIndicator={false}>
        {/* Quick Actions */}
        <View className="flex-row items-center justify-between mb-4">
          <Text className="text-xl font-bold text-gray-900">Quick Actions</Text>
          <Text className="text-sm text-gray-500">Get started</Text>
        </View>
        
        <View className="space-y-3 mb-6">
          <QuickAction
            icon="qr-code-outline"
            title="Scan QR Sticker"
            subtitle="Register items or help return found ones"
            onPress={() => navigation.navigate('Scan')}
          />
          
          <View className="flex-row space-x-3 mt-3">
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
          <View className="mb-6">
            <View className="flex-row items-center justify-between mb-4">
              <View>
                <Text className="text-xl font-bold text-gray-900">Your Items</Text>
                <Text className="text-sm text-gray-500">{stickers.length} item{stickers.length > 1 ? 's' : ''} registered</Text>
              </View>
              <TouchableOpacity 
                className="flex-row items-center"
                onPress={() => navigation.navigate('My Items' as never)}
              >
                <Text className="text-orange-500 font-semibold mr-1">See all</Text>
                <Ionicons name="chevron-forward" size={16} color="#F97316" />
              </TouchableOpacity>
            </View>
            
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="pl-1">
              {stickers.slice(0, 5).map((item, index) => (
                <RecentItemCard key={index} item={item} />
              ))}
              {stickers.length > 5 && (
                <TouchableOpacity 
                  className="bg-gray-100 rounded-2xl p-5 w-32 items-center justify-center border border-gray-200"
                  onPress={() => navigation.navigate('My Items' as never)}
                >
                  <Ionicons name="add" size={24} color="#6B7280" />
                  <Text className="text-sm text-gray-600 font-medium mt-2">See More</Text>
                  <Text className="text-xs text-gray-500">+{stickers.length - 5} items</Text>
                </TouchableOpacity>
              )}
            </ScrollView>
          </View>
        )}

        {/* Lost Items Alert */}
        {lostItems.length > 0 && (
          <View className="bg-gradient-to-r from-red-50 to-orange-50 border border-red-200 rounded-3xl p-6 mb-8">
            <View className="flex-row items-center mb-4">
              <View className="w-12 h-12 bg-red-100 rounded-full items-center justify-center mr-3">
                <Ionicons name="alert-circle" size={24} color="#EF4444" />
              </View>
              <View className="flex-1">
                <Text className="text-lg font-bold text-red-700">Lost Items Alert</Text>
                <Text className="text-sm text-red-600">Requires attention</Text>
              </View>
            </View>
            <Text className="text-red-700 mb-5 leading-5">
              You have {lostItems.length} lost item{lostItems.length > 1 ? 's' : ''}. Keep hope! 
              Someone might find {lostItems.length > 1 ? 'them' : 'it'} and contact you through Fyndo.
            </Text>
            <TouchableOpacity 
              className="bg-red-500 py-4 rounded-2xl flex-row items-center justify-center"
              onPress={() => navigation.navigate('My Items' as never)}
            >
              <Ionicons name="search-outline" size={20} color="white" />
              <Text className="text-white font-semibold text-center ml-2">View Lost Items</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Getting Started */}
        {stickers.length === 0 && (
          <View className="bg-white rounded-3xl p-8 items-center shadow-sm border border-gray-100 mx-2">
            <View className="w-24 h-24 bg-orange-100 rounded-full items-center justify-center mb-6">
              <Ionicons name="shield-checkmark-outline" size={36} color="#F97316" />
            </View>
            <Text className="text-xl font-bold text-gray-900 mb-3 text-center">Protect Your Belongings</Text>
            <Text className="text-gray-500 text-center mb-8 leading-6 px-4">
              Get Fyndo QR stickers and scan them to register your valuable items. 
              Never worry about losing them again!
            </Text>
            <TouchableOpacity 
              className="bg-orange-500 px-8 py-4 rounded-2xl flex-row items-center"
              onPress={() => navigation.navigate('Scan' as never)}
            >
              <Ionicons name="qr-code-outline" size={20} color="white" />
              <Text className="text-white font-semibold ml-2">Register First Item</Text>
            </TouchableOpacity>
            
            <View className="flex-row mt-8 space-x-8">
              <View className="items-center">
                <View className="w-12 h-12 bg-blue-100 rounded-full items-center justify-center mb-2">
                  <Text className="text-blue-600 font-bold">1</Text>
                </View>
                <Text className="text-xs text-gray-500 text-center">Scan QR</Text>
              </View>
              <View className="items-center">
                <View className="w-12 h-12 bg-green-100 rounded-full items-center justify-center mb-2">
                  <Text className="text-green-600 font-bold">2</Text>
                </View>
                <Text className="text-xs text-gray-500 text-center">Register</Text>
              </View>
              <View className="items-center">
                <View className="w-12 h-12 bg-purple-100 rounded-full items-center justify-center mb-2">
                  <Text className="text-purple-600 font-bold">3</Text>
                </View>
                <Text className="text-xs text-gray-500 text-center">Protected</Text>
              </View>
            </View>
          </View>
        )}
        
        <View className="h-24" />
      </ScrollView>

      {/* Floating Action Button */}
      <TouchableOpacity 
        className="absolute bottom-8 right-6 w-16 h-16 bg-orange-500 rounded-full items-center justify-center shadow-xl border-4 border-white"
        onPress={() => navigation.navigate('Scan' as never)}
        activeOpacity={0.8}
      >
        <Ionicons name="qr-code" size={26} color="white" />
      </TouchableOpacity>
    </View>
  );
}
