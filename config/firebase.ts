import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import { getAuth, Auth, initializeAuth } from 'firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getFirestore, initializeFirestore, enableNetwork, disableNetwork } from 'firebase/firestore';
import NetInfo from '@react-native-community/netinfo';
import { debugEnvVars, validateFirebaseConfig } from '../utils/envDebug';

// Debug environment variables in development
if (__DEV__) {
  debugEnvVars();
  validateFirebaseConfig();
}

// Collect & validate environment variables
const rawConfig: Record<string, string | undefined> = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
  measurementId: process.env.EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID, // web only (optional)
};

// Identify missing or placeholder values
const placeholderTokens = ['your_api_key_here', 'your_project_id', 'your_sender_id', 'your_app_id', 'your_measurement_id'];
const missing = Object.entries(rawConfig)
  .filter(([k, v]) => !v || v.trim() === '' || placeholderTokens.includes(v.trim()))
  .map(([k]) => k);

if (missing.length && __DEV__) {
  console.warn('\u26A0\uFE0F Firebase config issue: Missing or placeholder values for:', missing);
  console.warn('Make sure you created .env from .env.example and restarted Expo (full restart, not fast refresh).');
}

// Attempt to synthesize authDomain if missing but projectId present (common omission in RN projects)
if ((!rawConfig.authDomain || rawConfig.authDomain.trim() === '') && rawConfig.projectId) {
  const synthesized = `${rawConfig.projectId}.firebaseapp.com`;
  rawConfig.authDomain = synthesized;
  if (__DEV__) {
    console.warn(`ℹ️ authDomain was missing. Using synthesized domain: ${synthesized}`);
  }
}

// Build final config excluding undefined / empty optional keys
const firebaseConfig: Record<string, string> = Object.fromEntries(
  Object.entries(rawConfig).filter(([_, v]) => !!v && v.trim() !== '')
) as Record<string, string>;

// Enforce required keys early (these are needed for Auth; measurementId is optional)
const requiredKeys: Array<keyof typeof firebaseConfig> = ['apiKey', 'appId', 'projectId', 'authDomain'];
const missingRequired = requiredKeys.filter(k => !firebaseConfig[k]);
if (missingRequired.length) {
  const msg = `Firebase critical config missing: ${missingRequired.join(', ')}. ` +
    'Ensure .env contains EXPO_PUBLIC_FIREBASE_* variables and restart Expo (not just fast refresh).';
  console.error(msg);
  throw new Error(msg);
}

let app: FirebaseApp;
try {
  if (!getApps().length) {
    app = initializeApp(firebaseConfig);
  } else {
    app = getApps()[0];
  }
  if (__DEV__) {
    console.log('🔥 Firebase initialized (app name):', app.name);
  }
} catch (e: any) {
  console.error('Failed to initialize Firebase app:', e?.message || e);
  // Provide actionable hints for common causes of auth/configuration-not-found
  console.info(`Troubleshooting steps:\n` +
    `1. Confirm all EXPO_PUBLIC_FIREBASE_* vars are set & NOT placeholders.\n` +
    `2. After editing .env, stop Expo completely then run 'expo start' again.\n` +
    `3. Verify Firebase project has Email/Password provider enabled (for auth).\n` +
    `4. Ensure there are no extra quotes around values in .env.\n` +
    `5. If using EAS build, add these vars to 'extra' or use Secrets.`);
  throw e; // rethrow so caller knows initialization failed
}

// Initialize Firebase Auth (single attempt)
let auth: Auth;
try {
  const rnAuth: any = require('firebase/auth');
  const getReactNativePersistenceFn = rnAuth.getReactNativePersistence || rnAuth['getReactNativePersistence'];

  // Only call initializeAuth if persistence helper exists and no existing auth instance
  let needInit = false;
  try {
    getAuth(app); // will succeed if already initialized
  } catch {
    needInit = true;
  }

  if (needInit && getReactNativePersistenceFn) {
    auth = initializeAuth(app, {
      persistence: getReactNativePersistenceFn(AsyncStorage),
    });
    if (__DEV__) console.log('🔐 Auth initialized with AsyncStorage persistence');
  } else {
    auth = getAuth(app);
    if (__DEV__) console.log('♻️ Using existing Auth (or memory persistence if helper missing)');
  }

  const critical = ['apiKey','appId','authDomain'];
  const missingCritical = critical.filter(k => !(firebaseConfig as any)[k]);
  if (missingCritical.length) {
    console.warn('⚠️ Potential cause of auth/configuration-not-found. Missing:', missingCritical);
  }
} catch (e: any) {
  console.error('Auth bootstrap error:', e?.message || e);
  throw e;
}
export { auth, firebaseConfig };

// Initialize Firestore with RN-friendly transport options
try {
  // Avoid double-initialization; initializeFirestore returns existing if already set
  initializeFirestore(app, {
    // RN often needs long polling; auto-detect prefers WebChannel but falls back as needed
    experimentalAutoDetectLongPolling: true as any,
    // Disable fetch streams on RN to avoid undici/fetch stream quirks
    useFetchStreams: false as any,
  } as any);
} catch {}

export const db = getFirestore(app);

// Keep Firestore network state in sync with device connectivity to prevent 'client is offline'
try {
  NetInfo.addEventListener(state => {
    const online = !!state.isConnected && !!state.isInternetReachable;
    if (online) enableNetwork(db).catch(() => {});
    else disableNetwork(db).catch(() => {});
  });
} catch {}

export default app;
