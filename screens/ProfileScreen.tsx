import React, { useEffect, useState, useRef } from 'react';
import { View, Text, TouchableOpacity, ScrollView, TextInput, Platform, KeyboardAvoidingView, Image, ActivityIndicator, Keyboard } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../store';
import { signOut, updateProfile } from 'firebase/auth';
import { auth, db } from '../config/firebase';
import { doc, setDoc } from 'firebase/firestore';
import * as ImagePicker from 'expo-image-picker';
import { useCustomAlert } from '../components/CustomAlert';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { user, userProfile, logout } = useAuthStore();
  const [isEditing, setIsEditing] = useState(false);
  const [displayName, setDisplayName] = useState(userProfile?.displayName || '');
  const [phoneNumber, setPhoneNumber] = useState(userProfile?.phoneNumber || '');
  const [preferredContact, setPreferredContact] = useState<'email' | 'phone' | 'both'>(userProfile?.preferredContact || 'email');
  const [avatar, setAvatar] = useState<string | undefined>(userProfile?.photoURL);
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const editNameRef = useRef(displayName); // live editing buffer (no re-render per keystroke)
  const { showAlert, AlertComponent } = useCustomAlert();
  const [kbHeight, setKbHeight] = useState(0);
  const needsExtraLift = Platform.OS === 'android' && (typeof Platform.Version === 'number' ? Platform.Version <= 30 : true);

  useEffect(() => {
    if (!needsExtraLift) return;
    const showSub = Keyboard.addListener('keyboardDidShow', e => setKbHeight(e.endCoordinates?.height || 0));
    const hideSub = Keyboard.addListener('keyboardDidHide', () => setKbHeight(0));
    return () => { showSub.remove(); hideSub.remove(); };
  }, [needsExtraLift]);

  // const handleDisplayNameChange = useCallback((text: string) => {
  //   console.log('Display name change:', text);
  //   setDisplayName(text);
  // }, []);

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

  // Simplified image handler (manipulator removed to reduce native size)
  const processImage = async (uri: string, base64?: string, mimeType?: string) => {
    setIsProcessingImage(true);
    try {
      if (base64) {
        setAvatar(`data:${mimeType || 'image/jpeg'};base64,${base64}`);
      } else {
        setAvatar(uri); // fallback (will not embed base64)
      }
    } finally {
      setIsProcessingImage(false);
    }
  };

  const pickAvatar = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      showAlert('Permission needed', 'Gallery permission required to pick an avatar.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({ base64: true, allowsEditing: true, aspect: [1,1], quality: 0.5 });
    if (!res.canceled && res.assets?.length) {
      const asset = res.assets[0];
      await processImage(asset.uri, asset.base64 || undefined, asset.mimeType);
    }
  };

  const captureAvatar = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      showAlert('Permission needed', 'Camera permission required to take a photo.');
      return;
    }
    const res = await ImagePicker.launchCameraAsync({ base64: true, allowsEditing: true, aspect: [1,1], quality: 0.5 });
    if (!res.canceled && res.assets?.length) {
      const asset = res.assets[0];
      await processImage(asset.uri, asset.base64 || undefined, asset.mimeType);
    }
  };

  const handleSaveProfile = async () => {
    if (!user) return;
    const trimmed = (displayName || '').trim();
    if (!trimmed) {
      showAlert('Name required', 'Display name cannot be empty.');
      return;
    }
    setSaving(true);
    try {
      await updateProfile(user, { displayName: trimmed });
      const profileDoc = {
        uid: user.uid,
        email: user.email || '',
        displayName: trimmed,
        phoneNumber: phoneNumber.trim() || null,
        preferredContact,
        photoData: avatar || null,
        updatedAt: new Date(),
      };
      await setDoc(doc(db, 'users', user.uid), profileDoc, { merge: true });
      setIsEditing(false);
      showAlert('Success', 'Profile updated successfully');
    } catch (e: any) {
      console.error('Profile update error', e);
      showAlert('Error', e.message || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const ProfileSection = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <View className="bg-white rounded-2xl p-6 mb-4 shadow-sm border border-gray-100">
      <Text className="text-lg font-bold text-gray-900 mb-4">{title}</Text>
      {children}
    </View>
  );

  // Child component owns its own state so typing doesn't re-render parent (prevents keyboard blinking)
  const DisplayNameEditor = ({ initial }: { initial: string }) => {
    const [localValue, setLocalValue] = useState(initial);
    const inputRef = useRef<TextInput>(null);

    React.useEffect(() => {
      // focus only once when entering edit mode
      requestAnimationFrame(() => inputRef.current?.focus());
    }, []);

    const onChange = (text: string) => {
      setLocalValue(text); // re-render only this child
      editNameRef.current = text; // update buffer for parent
    };

    return (
      <TextInput
        ref={inputRef}
        value={localValue}
        onChangeText={onChange}
        placeholder="Enter display name"
        autoCorrect={false}
        autoCapitalize="words"
        returnKeyType="done"
        textContentType="name"
        className="text-base font-medium text-gray-900 border-b border-orange-200 pb-1"
        blurOnSubmit={false}
      />
    );
  };

  const ProfileField = ({ 
    icon, 
    label, 
    value, 
    editable = false,
    customInput
  }: {
    icon: string;
    label: string;
    value: string;
    editable?: boolean;
    customInput?: React.ReactNode;
  }) => (
    <View className="flex-row items-center py-3">
      <View className="w-10 h-10 bg-orange-100 rounded-lg mr-4 items-center justify-center">
        <Ionicons name={icon as any} size={20} color="#F97316" />
      </View>
      <View className="flex-1">
        <Text className="text-sm text-gray-500 mb-1">{label}</Text>
        {editable && isEditing ? (
          customInput ? customInput : (
            <TextInput
              value={value}
              onChangeText={(t)=>setDisplayName(t)}
              className="text-base font-medium text-gray-900 border-b border-orange-200 pb-1"
              placeholder={`Enter ${label.toLowerCase()}`}
              autoCorrect={false}
              returnKeyType="done"
              blurOnSubmit={false}
            />
          )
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
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? (insets.top || 0) + 12 : 0}>
    <ScrollView 
      className="flex-1 bg-gray-50" 
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="always"
      contentInsetAdjustmentBehavior="automatic"
    >
      {/* Header */}
      <View className="bg-white px-6 pt-6 pb-8 rounded-b-3xl shadow-sm mb-6">
        <View className="items-center">
          <TouchableOpacity onPress={() => isEditing && pickAvatar()} activeOpacity={isEditing ? 0.7 : 1}>
            {avatar ? (
              <Image source={{ uri: avatar }} className="w-24 h-24 rounded-full mb-4" />
            ) : (
              <View className="w-24 h-24 bg-orange-100 rounded-full items-center justify-center mb-4">
                <Ionicons name="person" size={40} color="#F97316" />
              </View>
            )}
            {isEditing && (
              <View className="absolute bottom-2 right-2 bg-orange-500 w-8 h-8 rounded-full items-center justify-center">
                <Ionicons name="camera" size={16} color="#fff" />
              </View>
            )}
          </TouchableOpacity>
          {isProcessingImage && <Text className="text-xs text-gray-500 mb-2">Processing image...</Text>}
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
          <View className="flex-row items-center py-3">
            <View className="w-10 h-10 bg-orange-100 rounded-lg mr-4 items-center justify-center">
              <Ionicons name="person-outline" size={20} color="#F97316" />
            </View>
            <View className="flex-1">
              <Text className="text-sm text-gray-500 mb-1">Display Name</Text>
              {isEditing ? (
                <DisplayNameEditor initial={displayName} />
              ) : (
                <Text className="text-base font-medium text-gray-900">{displayName || 'Not set'}</Text>
              )}
            </View>
          </View>
          <View className="flex-row items-center py-3">
            <View className="w-10 h-10 bg-orange-100 rounded-lg mr-4 items-center justify-center">
              <Ionicons name="call-outline" size={20} color="#F97316" />
            </View>
            <View className="flex-1">
              <Text className="text-sm text-gray-500 mb-1">Phone</Text>
              {isEditing ? (
                <TextInput
                  value={phoneNumber}
                  onChangeText={setPhoneNumber}
                  keyboardType="phone-pad"
                  className="text-base font-medium text-gray-900 border-b border-orange-200 pb-1"
                  placeholder="Enter phone number"
                />
              ) : (
                <Text className="text-base font-medium text-gray-900">{phoneNumber || 'Not set'}</Text>
              )}
            </View>
          </View>
          <View className="flex-row items-center py-3">
            <View className="w-10 h-10 bg-orange-100 rounded-lg mr-4 items-center justify-center">
              <Ionicons name="chatbubbles-outline" size={20} color="#F97316" />
            </View>
            <View className="flex-1">
              <Text className="text-sm text-gray-500 mb-1">Preferred Contact</Text>
              {isEditing ? (
                <View className="flex-row">
                  {(['email','phone','both'] as const).map(opt => (
                    <TouchableOpacity
                      key={opt}
                      onPress={() => setPreferredContact(opt)}
                      className={`px-3 py-1 rounded-full mr-2 border ${preferredContact===opt ? 'bg-orange-500 border-orange-500' : 'bg-gray-100 border-gray-200'}`}
                    >
                      <Text className={`text-xs font-semibold ${preferredContact===opt ? 'text-white' : 'text-gray-700'}`}>{opt.toUpperCase()}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              ) : (
                <Text className="text-base font-medium text-gray-900 capitalize">{preferredContact}</Text>
              )}
            </View>
          </View>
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
              className="bg-orange-500 py-3 rounded-xl mt-4 flex-row items-center justify-center"
              onPress={handleSaveProfile}
              disabled={saving}
            >
              {saving && <ActivityIndicator size="small" color="#fff" style={{ marginRight: 8 }} />}
              <Text className="text-white font-semibold text-center">{saving ? 'Saving...' : 'Save Changes'}</Text>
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
  {/* Legacy Android spacer */}
  {needsExtraLift && kbHeight > 0 && (
    <View style={{ height: Math.max(0, kbHeight - (insets.bottom || 0)) }} />
  )}
  </KeyboardAvoidingView>
  );
}
