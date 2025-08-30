import AsyncStorage from '@react-native-async-storage/async-storage';
import { User } from 'firebase/auth';
import { auth } from '../config/firebase';
import { authPersistenceConfig } from '../config/authPersistence';

const AUTH_USER_KEY = '@fyndo_auth_user';

export class AuthPersistence {
  static async saveUser(user: User | null): Promise<void> {
    try {
      if (user) {
        const userData = {
          uid: user.uid,
          email: user.email,
          displayName: user.displayName,
          photoURL: user.photoURL,
        };
        await AsyncStorage.setItem(AUTH_USER_KEY, JSON.stringify(userData));
        
        // Also save using the auth persistence config
        await authPersistenceConfig.saveAuthState(user.uid, user.email);
      } else {
        await AsyncStorage.removeItem(AUTH_USER_KEY);
        await authPersistenceConfig.clearAuthState();
      }
    } catch (error) {
      console.log('Error saving user to AsyncStorage:', error);
    }
  }

  static async loadUser(): Promise<any | null> {
    try {
      const userData = await AsyncStorage.getItem(AUTH_USER_KEY);
      return userData ? JSON.parse(userData) : null;
    } catch (error) {
      console.log('Error loading user from AsyncStorage:', error);
      return null;
    }
  }

  static async clearUser(): Promise<void> {
    try {
      await AsyncStorage.removeItem(AUTH_USER_KEY);
      await authPersistenceConfig.clearAuthState();
    } catch (error) {
      console.log('Error clearing user from AsyncStorage:', error);
    }
  }
}

// Set up auth state persistence listener
auth.onAuthStateChanged((user: User | null) => {
  AuthPersistence.saveUser(user);
});
