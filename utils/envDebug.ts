// Environment variable debugging utility
// This file helps debug environment variable issues in development

export const debugEnvVars = () => {
  if (__DEV__) {
    console.log('🔧 Environment Variables Debug:');
    console.log('Firebase API Key:', process.env.EXPO_PUBLIC_FIREBASE_API_KEY ? '✅ Set' : '❌ Missing');
    console.log('Firebase Auth Domain:', process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ? '✅ Set' : '❌ Missing');
    console.log('Firebase Project ID:', process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID ? '✅ Set' : '❌ Missing');
    console.log('Firebase Storage Bucket:', process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET ? '✅ Set' : '❌ Missing');
    console.log('Firebase Messaging Sender ID:', process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ? '✅ Set' : '❌ Missing');
    console.log('Firebase App ID:', process.env.EXPO_PUBLIC_FIREBASE_APP_ID ? '✅ Set' : '❌ Missing');
    console.log('Firebase Measurement ID:', process.env.EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID ? '✅ Set' : '❌ Missing');
    
    // Show first few characters of each var for verification (without exposing full values)
    if (process.env.EXPO_PUBLIC_FIREBASE_API_KEY) {
      console.log('API Key preview:', process.env.EXPO_PUBLIC_FIREBASE_API_KEY.substring(0, 8) + '...');
    }
    if (process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID) {
      console.log('Project ID:', process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID);
    }
  }
};

export const validateFirebaseConfig = () => {
  const requiredVars = [
    'EXPO_PUBLIC_FIREBASE_API_KEY',
    'EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN',
    'EXPO_PUBLIC_FIREBASE_PROJECT_ID',
    'EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET',
    'EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID',
    'EXPO_PUBLIC_FIREBASE_APP_ID',
  ];

  const missing = requiredVars.filter(varName => !process.env[varName]);
  
  if (missing.length > 0) {
    console.error('❌ Missing Firebase environment variables:', missing);
    return false;
  }
  
  console.log('✅ All Firebase environment variables are configured');
  return true;
};
