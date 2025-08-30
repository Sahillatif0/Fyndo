import React, { useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { onAuthStateChanged } from 'firebase/auth';

import { AppNavigator } from './navigation/AppNavigator';
import AuthScreen from './screens/auth/AuthScreen';
import { useAuthStore } from './store';
import { auth } from './config/firebase';
import './utils/authPersistence'; // Initialize auth persistence
import './global.css';

export default function App() {
  const { user, setUser, setUserProfile, setLoading } = useAuthStore();

  // For demo purposes, create a demo user if no Firebase user exists
  useEffect(() => {
    const timer = setTimeout(() => {
      if (!user) {
        // Create a demo user for testing
        const demoUser = {
          uid: 'demo-user',
          email: 'demo@fyndo.app',
          displayName: 'Demo User',
          photoURL: undefined,
          preferredContact: 'email' as const,
          createdAt: new Date(),
        };
        setUserProfile(demoUser);
        // Mock a user object for the auth store
        setUser({ uid: 'demo-user', email: 'demo@fyndo.app' } as any);
      }
      setLoading(false);
    }, 1000);

    return () => clearTimeout(timer);
  }, [user, setUser, setUserProfile, setLoading]);

  if (!user) {
    return (
      <SafeAreaProvider>
        <AuthScreen />
        <StatusBar style="dark" />
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <NavigationContainer>
        <AppNavigator />
        <StatusBar style="auto" />
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
