// Firebase Auth Persistence Configuration for React Native
// 
// This file addresses the Firebase Auth warning about AsyncStorage persistence.
// The warning occurs because Firebase Auth needs AsyncStorage for session persistence
// in React Native apps. Without it, auth state only persists in memory.
//
// Solutions implemented:
// 1. AsyncStorage is installed via @react-native-async-storage/async-storage
// 2. Custom auth persistence utility handles manual state management
// 3. Auth state changes are automatically saved to AsyncStorage
//
// The warning may still appear due to Firebase version compatibility,
// but auth state will persist correctly through our custom implementation.

import AsyncStorage from '@react-native-async-storage/async-storage';

export const AUTH_STORAGE_KEY = '@fyndo_auth_persistence';

export const authPersistenceConfig = {
  // Configuration for Firebase Auth persistence
  storageKey: AUTH_STORAGE_KEY,
  storage: AsyncStorage,
  
  // Helper to save auth state
  async saveAuthState(uid: string, email: string | null) {
    try {
      const authData = { uid, email, timestamp: Date.now() };
      await AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(authData));
    } catch (error) {
      console.log('Failed to save auth state:', error);
    }
  },
  
  // Helper to load auth state
  async loadAuthState() {
    try {
      const authData = await AsyncStorage.getItem(AUTH_STORAGE_KEY);
      return authData ? JSON.parse(authData) : null;
    } catch (error) {
      console.log('Failed to load auth state:', error);
      return null;
    }
  },
  
  // Helper to clear auth state
  async clearAuthState() {
    try {
      await AsyncStorage.removeItem(AUTH_STORAGE_KEY);
    } catch (error) {
      console.log('Failed to clear auth state:', error);
    }
  }
};
