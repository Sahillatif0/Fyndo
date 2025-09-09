import React, { useEffect } from 'react';
import { View, Text, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useStickersStore } from '../store';

// Charts removed; stats kept minimal

export default function StatsScreen() {
  const { stickers } = useStickersStore();

  // Calculate statistics from stickers
  const totalStickers = stickers.length;
  const lostStickers = stickers.filter(sticker => sticker.isLost).length;
  const safeStickers = stickers.filter(sticker => !sticker.isLost).length;
  
  // Count categories
  const categoriesCount = stickers.reduce((acc, sticker) => {
    acc[sticker.category] = (acc[sticker.category] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  // Create mock scan history for the last 7 days (you can implement actual tracking later)
  const scanHistory = Array.from({ length: 7 }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - i));
    return {
      date: date.toISOString(),
      count: Math.floor(Math.random() * 5) // Mock data
    };
  });

  const pieData = Object.entries(categoriesCount).map(([category, count], index) => ({
    name: category,
    population: count,
    color: [
      '#F97316', // Orange
      '#EF4444', // Red
      '#10B981', // Green
      '#3B82F6', // Blue
      '#8B5CF6', // Purple
      '#F59E0B', // Amber
    ][index % 6],
    legendFontColor: '#4B5563',
    legendFontSize: 12,
  }));

  // lineData removed

  const StatCard = ({ icon, title, value, subtitle }: {
    icon: string;
    title: string;
    value: string;
    subtitle?: string;
  }) => (
    <View className="bg-white rounded-2xl p-6 mx-2 shadow-sm border border-gray-100 flex-1">
      <View className="flex-row items-center justify-between mb-4">
        <View className="w-12 h-12 bg-orange-100 rounded-xl items-center justify-center">
          <Ionicons name={icon as any} size={24} color="#F97316" />
        </View>
      </View>
      <Text className="text-2xl font-bold text-gray-900 mb-1">{value}</Text>
      <Text className="text-sm font-medium text-gray-900">{title}</Text>
      {subtitle && (
        <Text className="text-xs text-gray-500 mt-1">{subtitle}</Text>
      )}
    </View>
  );

  return (
    <ScrollView className="flex-1 bg-gray-50" showsVerticalScrollIndicator={false}>
      {/* Header Stats */}
      <View className="px-4 pt-6 pb-4">
        <Text className="text-2xl font-bold text-gray-900 mb-6">Your Statistics</Text>
        
        <View className="flex-row mb-6">
          <StatCard
            icon="cube"
            title="Items Registered"
            value={totalStickers.toString()}
            subtitle="Total registered"
          />
          <StatCard
            icon="trending-up"
            title="Categories"
            value={Object.keys(categoriesCount).length.toString()}
            subtitle="Different types"
          />
        </View>

        <View className="flex-row mb-6">
          <StatCard
            icon="shield-checkmark"
            title="Safe Items"
            value={safeStickers.toString()}
            subtitle="Not lost"
          />
          <StatCard
            icon="alert-circle"
            title="Lost Items"
            value={lostStickers.toString()}
            subtitle="Reported lost"
          />
        </View>
      </View>

      {/* Lightweight placeholders replacing heavy charts */}
      <View className="px-4 mb-6">
        <View className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
          <Text className="text-lg font-bold text-gray-900 mb-2">Scan Activity (7 days)</Text>
          <Text className="text-xs text-gray-500 mb-4">Charts removed for lighter build. Re-enable by adding react-native-chart-kit.</Text>
          <View className="h-24 rounded-xl bg-orange-50 border border-dashed border-orange-300 items-center justify-center">
            <Text className="text-orange-600 text-xs font-medium">Chart disabled</Text>
          </View>
        </View>
      </View>

      <View className="px-4 mb-6">
        <View className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
          <Text className="text-lg font-bold text-gray-900 mb-2">Categories Distribution</Text>
          <Text className="text-xs text-gray-500 mb-4">Pie chart removed for bundle size reduction.</Text>
          <View className="rounded-xl overflow-hidden">
            {pieData.slice(0,5).map(p => (
              <View key={p.name} className="flex-row items-center py-2 border-b border-gray-100 last:border-b-0">
                <View style={{ width:14, height:14, borderRadius:4, backgroundColor: p.color }} className="mr-3" />
                <Text className="flex-1 text-gray-700 text-sm">{p.name}</Text>
                <Text className="text-gray-500 text-xs">{p.population}</Text>
              </View>
            ))}
            {pieData.length === 0 && (
              <Text className="text-gray-400 text-center py-4 text-xs">No categories yet</Text>
            )}
          </View>
        </View>
      </View>

  {/* (Old pie chart section removed) */}

      {/* Empty State */}
      {totalStickers === 0 && (
        <View className="px-4">
          <View className="bg-white rounded-2xl p-8 shadow-sm border border-gray-100 items-center">
            <View className="w-16 h-16 bg-orange-100 rounded-full items-center justify-center mb-4">
              <Ionicons name="bar-chart-outline" size={32} color="#F97316" />
            </View>
            <Text className="text-lg font-bold text-gray-900 mb-2">No data yet</Text>
            <Text className="text-gray-500 text-center">
              Start scanning items to see your statistics here.
            </Text>
          </View>
        </View>
      )}
      
      <View className="h-20" />
    </ScrollView>
  );
}
