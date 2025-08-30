import React, { useEffect } from 'react';
import { View, Text, ScrollView, Dimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LineChart, PieChart } from 'react-native-chart-kit';
import { useStickersStore } from '../store';

const screenWidth = Dimensions.get('window').width;

const chartConfig = {
  backgroundColor: '#FFFFFF',
  backgroundGradientFrom: '#FFFFFF',
  backgroundGradientTo: '#FFFFFF',
  decimalPlaces: 0,
  color: (opacity = 1) => `rgba(249, 115, 22, ${opacity})`, // Orange
  labelColor: (opacity = 1) => `rgba(75, 85, 99, ${opacity})`, // Gray
  style: {
    borderRadius: 16,
  },
  propsForDots: {
    r: '6',
    strokeWidth: '2',
    stroke: '#F97316',
  },
};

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

  const lineData = {
    labels: scanHistory.map((item) => {
      const date = new Date(item.date);
      return `${date.getMonth() + 1}/${date.getDate()}`;
    }),
    datasets: [
      {
        data: scanHistory.map((item) => item.count),
        color: (opacity = 1) => `rgba(249, 115, 22, ${opacity})`,
        strokeWidth: 3,
      },
    ],
  };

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

      {/* Scan History Chart */}
      {scanHistory.length > 0 && (
        <View className="px-4 mb-6">
          <View className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
            <Text className="text-lg font-bold text-gray-900 mb-4">Scan Activity (7 days)</Text>
            <LineChart
              data={lineData}
              width={screenWidth - 80}
              height={200}
              chartConfig={chartConfig}
              bezier
              style={{
                marginVertical: 8,
                borderRadius: 16,
              }}
            />
          </View>
        </View>
      )}

      {/* Categories Distribution */}
      {pieData.length > 0 && (
        <View className="px-4 mb-6">
          <View className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
            <Text className="text-lg font-bold text-gray-900 mb-4">Categories Distribution</Text>
            <PieChart
              data={pieData}
              width={screenWidth - 80}
              height={200}
              chartConfig={chartConfig}
              accessor="population"
              backgroundColor="transparent"
              paddingLeft="15"
              style={{
                marginVertical: 8,
                borderRadius: 16,
              }}
            />
          </View>
        </View>
      )}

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
