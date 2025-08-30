import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StatusBar } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../../config/firebase';
import { useAuthStore } from '../../store';
import { useCustomAlert } from '../../components/CustomAlert';

export default function AuthScreen() {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  
  const { setUser, setUserProfile } = useAuthStore();
  const { showAlert, AlertComponent } = useCustomAlert();

  const handleDemoMode = () => {
    // Set up demo user
    const demoUser = {
      uid: 'demo-user',
      email: 'demo@fyndo.app',
      displayName: 'Demo User',
      photoURL: undefined,
      createdAt: new Date(),
      preferredContact: 'email' as 'email' | 'phone',
    };
    setUserProfile(demoUser);
    setUser({ uid: 'demo-user', email: 'demo@fyndo.app' } as any);
  };

  const handleAuth = async () => {
    if (!email || !password) {
      showAlert('Error', 'Please fill in all fields');
      return;
    }

    if (!isLogin && password !== confirmPassword) {
      showAlert('Error', 'Passwords do not match');
      return;
    }

    setIsLoading(true);

    try {
      if (isLogin) {
        await signInWithEmailAndPassword(auth, email, password);
      } else {
        await createUserWithEmailAndPassword(auth, email, password);
      }
    } catch (error: any) {
      let errorMessage = 'An error occurred';
      
      switch (error.code) {
        case 'auth/user-not-found':
          errorMessage = 'No account found with this email';
          break;
        case 'auth/wrong-password':
          errorMessage = 'Incorrect password';
          break;
        case 'auth/email-already-in-use':
          errorMessage = 'Email is already registered';
          break;
        case 'auth/weak-password':
          errorMessage = 'Password should be at least 6 characters';
          break;
        case 'auth/invalid-email':
          errorMessage = 'Invalid email address';
          break;
        default:
          errorMessage = error.message;
      }
      
      showAlert('Error', errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const InputField = ({ 
    icon, 
    placeholder, 
    value, 
    onChangeText, 
    secureTextEntry = false,
    showPasswordToggle = false 
  }: {
    icon: string;
    placeholder: string;
    value: string;
    onChangeText: (text: string) => void;
    secureTextEntry?: boolean;
    showPasswordToggle?: boolean;
  }) => (
    <View className="bg-white rounded-2xl border border-gray-100 flex-row items-center px-4 py-4 mb-4">
      <Ionicons name={icon as any} size={20} color="#9CA3AF" />
      <TextInput
        placeholder={placeholder}
        placeholderTextColor="#9CA3AF"
        value={value}
        onChangeText={onChangeText}
        secureTextEntry={secureTextEntry && !showPassword}
        className="flex-1 ml-3 text-gray-900 font-medium"
        autoCapitalize="none"
      />
      {showPasswordToggle && (
        <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
          <Ionicons 
            name={showPassword ? 'eye-outline' : 'eye-off-outline'} 
            size={20} 
            color="#9CA3AF" 
          />
        </TouchableOpacity>
      )}
    </View>
  );

  return (
    <View className="flex-1 bg-orange-50">
      <StatusBar barStyle="dark-content" backgroundColor="#FFF7ED" />
      
      {/* Header with Pet Theme */}
      <View className="items-center pt-16 pb-8">
        <View className="w-32 h-32 bg-orange-200 rounded-full items-center justify-center mb-6">
          <Text className="text-6xl">🐾</Text>
        </View>
        <Text className="text-3xl font-bold text-gray-900 mb-2">
          {isLogin ? 'Welcome Back!' : 'Join Fyndo'}
        </Text>
        <Text className="text-gray-600 text-center px-8">
          {isLogin 
            ? 'Start your meaningful journey of care, connection, and responsibility.'
            : 'Begin a meaningful journey of care, connection, and responsibility.'
          }
        </Text>
      </View>

      {/* Form */}
      <View className="flex-1 bg-white rounded-t-3xl px-6 pt-8">
        <Text className="text-2xl font-bold text-gray-900 mb-8 text-center">
          {isLogin ? 'Sign In' : 'Create Account'}
        </Text>

        <InputField
          icon="mail-outline"
          placeholder="Email address"
          value={email}
          onChangeText={setEmail}
        />

        <InputField
          icon="lock-closed-outline"
          placeholder="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry={true}
          showPasswordToggle={true}
        />

        {!isLogin && (
          <InputField
            icon="lock-closed-outline"
            placeholder="Confirm password"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry={true}
          />
        )}

        <TouchableOpacity
          className={`bg-orange-500 rounded-2xl py-4 mb-6 ${isLoading ? 'opacity-50' : ''}`}
          onPress={handleAuth}
          disabled={isLoading}
        >
          <Text className="text-white font-bold text-lg text-center">
            {isLoading ? 'Please wait...' : (isLogin ? 'Sign In' : 'Create Account')}
          </Text>
        </TouchableOpacity>

        {isLogin && (
          <TouchableOpacity className="mb-6">
            <Text className="text-orange-500 font-medium text-center">
              Forgot Password?
            </Text>
          </TouchableOpacity>
        )}

        <View className="flex-row justify-center items-center">
          <Text className="text-gray-500">
            {isLogin ? "Don't have an account? " : "Already have an account? "}
          </Text>
          <TouchableOpacity onPress={() => setIsLogin(!isLogin)}>
            <Text className="text-orange-500 font-semibold">
              {isLogin ? 'Sign Up' : 'Sign In'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Demo Mode Button */}
        <TouchableOpacity
          className="mt-8 bg-gray-100 rounded-2xl py-4 border border-gray-200"
          onPress={handleDemoMode}
        >
          <Text className="text-gray-700 font-semibold text-center">
            🐾 Try Demo Mode
          </Text>
        </TouchableOpacity>
      </View>
      <AlertComponent />
    </View>
  );
}
