import React, { useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, ScrollView, TextInput } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../store';
import { signOut } from 'firebase/auth';
import { auth } from '../config/firebase';
import { useCustomAlert } from '../components/CustomAlert';

export default function ProfileScreen() {
  const { user, userProfile, logout } = useAuthStore();
  const [isEditing, setIsEditing] = useState(false);
  const [displayName, setDisplayName] = useState(userProfile?.displayName || '');
  const { showAlert, AlertComponent } = useCustomAlert();

  const handleDisplayNameChange = useCallback((text: string) => {
    setDisplayName(text);
  }, []);

  const handleLogout = async () => {
    showAlert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            try {
              await signOut(auth);
              logout();
            } catch (error) {
              console.error('Logout error:', error);
            }
          },
        },
      ]
    );
  };

  const handleSaveProfile = () => {
    // Here you would typically update the profile in Firebase
    setIsEditing(false);
    console.log('Save profile:', { displayName });
  };

  const ProfileSection = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <View className="bg-white rounded-2xl p-6 mb-4 shadow-sm border border-gray-100">
      <Text className="text-lg font-bold text-gray-900 mb-4">{title}</Text>
      {children}
    </View>
  );

  const ProfileField = ({ 
    icon, 
    label, 
    value, 
    editable = false,
    onChangeText 
  }: {
    icon: string;
    label: string;
    value: string;
    editable?: boolean;
    onChangeText?: (text: string) => void;
  }) => (
    <View className="flex-row items-center py-3">
      <View className="w-10 h-10 bg-orange-100 rounded-lg mr-4 items-center justify-center">
        <Ionicons name={icon as any} size={20} color="#F97316" />
      </View>
      <View className="flex-1">
        <Text className="text-sm text-gray-500 mb-1">{label}</Text>
        {editable && isEditing ? (
          <TextInput
            value={value}
            onChangeText={onChangeText}
            className="text-base font-medium text-gray-900 border-b border-orange-200 pb-1"
            placeholder={`Enter ${label.toLowerCase()}`}
            autoFocus={false}
            blurOnSubmit={false}
            returnKeyType="done"
          />
        ) : (
          <Text className="text-base font-medium text-gray-900">{value || 'Not set'}</Text>
        )}
      </View>
    </View>
  );

  const ActionButton = ({ 
    icon, 
    title, 
    subtitle, 
    onPress, 
    color = 'text-gray-700',
    bgColor = 'bg-gray-50' 
  }: {
    icon: string;
    title: string;
    subtitle: string;
    onPress: () => void;
    color?: string;
    bgColor?: string;
  }) => (
    <TouchableOpacity 
      className={`${bgColor} rounded-2xl p-4 mb-3`}
      onPress={onPress}
    >
      <View className="flex-row items-center">
        <View className="w-12 h-12 bg-white rounded-xl mr-4 items-center justify-center">
          <Ionicons name={icon as any} size={24} color={color === 'text-red-600' ? '#DC2626' : '#4B5563'} />
        </View>
        <View className="flex-1">
          <Text className={`font-semibold ${color}`}>{title}</Text>
          <Text className="text-sm text-gray-500">{subtitle}</Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
      </View>
    </TouchableOpacity>
  );

  return (
    <ScrollView className="flex-1 bg-gray-50" showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View className="bg-white px-6 pt-6 pb-8 rounded-b-3xl shadow-sm mb-6">
        <View className="items-center">
          <View className="w-24 h-24 bg-orange-100 rounded-full items-center justify-center mb-4">
            <Ionicons name="person" size={40} color="#F97316" />
          </View>
          <Text className="text-xl font-bold text-gray-900 mb-1">
            {userProfile?.displayName || 'User'}
          </Text>
          <Text className="text-gray-500">{user?.email}</Text>
          
          <TouchableOpacity 
            className="mt-4 bg-orange-500 px-6 py-3 rounded-2xl"
            onPress={() => setIsEditing(!isEditing)}
          >
            <Text className="text-white font-semibold">
              {isEditing ? 'Cancel' : 'Edit Profile'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <View className="px-6">
        {/* Profile Information */}
        <ProfileSection title="Profile Information">
          <ProfileField
            icon="person-outline"
            label="Display Name"
            value={displayName}
            editable={true}
            onChangeText={handleDisplayNameChange}
          />
          <ProfileField
            icon="mail-outline"
            label="Email"
            value={user?.email || ''}
          />
          <ProfileField
            icon="calendar-outline"
            label="Member Since"
            value={userProfile?.createdAt ? new Date(userProfile.createdAt).toLocaleDateString() : ''}
          />
          
          {isEditing && (
            <TouchableOpacity 
              className="bg-orange-500 py-3 rounded-xl mt-4"
              onPress={handleSaveProfile}
            >
              <Text className="text-white font-semibold text-center">Save Changes</Text>
            </TouchableOpacity>
          )}
        </ProfileSection>

        {/* Settings */}
        <ProfileSection title="Settings">
          <ActionButton
            icon="notifications-outline"
            title="Notifications"
            subtitle="Manage notification preferences"
            onPress={() => console.log('Notifications')}
          />
          <ActionButton
            icon="shield-outline"
            title="Privacy & Security"
            subtitle="Manage your privacy settings"
            onPress={() => console.log('Privacy')}
          />
          <ActionButton
            icon="help-circle-outline"
            title="Help & Support"
            subtitle="Get help and contact support"
            onPress={() => console.log('Help')}
          />
        </ProfileSection>

        {/* Account Actions */}
        <ProfileSection title="Account">
          <ActionButton
            icon="download-outline"
            title="Export Data"
            subtitle="Download your data"
            onPress={() => console.log('Export data')}
          />
          <ActionButton
            icon="log-out-outline"
            title="Logout"
            subtitle="Sign out of your account"
            onPress={handleLogout}
            color="text-red-600"
            bgColor="bg-red-50"
          />
        </ProfileSection>
      </View>
      
      <View className="h-20" />
      <AlertComponent />
    </ScrollView>
  );
}
