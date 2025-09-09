import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StatusBar, Platform, ActivityIndicator, Keyboard } from 'react-native';
import { KeyboardAvoidingView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail, User } from 'firebase/auth';
import { auth, db } from '../../config/firebase';
import { doc, getDoc, setDoc, serverTimestamp, deleteDoc } from 'firebase/firestore';
import { useAuthStore } from '../../store';
import { useCustomAlert } from '../../components/CustomAlert';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
// Google Sign-In temporarily disabled
// import { GoogleSignin } from '@react-native-google-signin/google-signin';
// import { NativeModules } from 'react-native';

// Note: Hooks must be in component; configuration is done inside AuthScreen

// Stable input field component (outside AuthScreen so it never remounts on parent re-renders)
interface BaseInputProps {
  icon: string;
  placeholder: string;
  value: string;
  onChange: (text: string) => void;
  secure?: boolean;
  showToggle?: boolean;
  isVisible?: boolean; // for password visibility
  onToggle?: () => void;
  keyboardType?: 'default' | 'email-address';
  textContentType?: string;
  autoCapitalize?: 'none' | 'words' | 'sentences' | 'characters';
  maxLength?: number;
}

const FormInput: React.FC<BaseInputProps> = React.memo(({ icon, placeholder, value, onChange, secure, showToggle, isVisible, onToggle, keyboardType='default', textContentType='none', autoCapitalize='none', maxLength }) => {
  return (
    <View className="bg-white rounded-2xl border border-gray-100 flex-row items-center px-4 py-4 mb-4">
      <Ionicons name={icon as any} size={20} color="#9CA3AF" />
      <TextInput
        placeholder={placeholder}
        placeholderTextColor="#9CA3AF"
        value={value}
        onChangeText={onChange}
        secureTextEntry={secure && !isVisible}
        className="flex-1 ml-3 text-gray-900 font-medium"
        autoCapitalize={autoCapitalize}
        keyboardType={keyboardType}
        autoCorrect={false}
        textContentType={textContentType as any}
        blurOnSubmit={false}
        maxLength={maxLength}
      />
      {showToggle && (
        <TouchableOpacity onPress={onToggle} accessibilityRole="button" accessibilityLabel={isVisible ? 'Hide password' : 'Show password'}>
          <Ionicons 
            name={isVisible ? 'eye-outline' : 'eye-off-outline'} 
            size={20} 
            color="#9CA3AF" 
          />
        </TouchableOpacity>
      )}
    </View>
  );
});

export default function AuthScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const [kbHeight, setKbHeight] = useState(0); // legacy Android fallback
  const needsExtraLift = Platform.OS === 'android' && (typeof Platform.Version === 'number' ? Platform.Version <= 30 : true);
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  // Google Sign-In disabled; keep state placeholder for minimal changes
  const [googleBusy, setGoogleBusy] = useState(false);
  // OTP flow
  const [otpPhase, setOtpPhase] = useState<'none' | 'awaiting'>('none');
  const [otpInput, setOtpInput] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [pendingCredentials, setPendingCredentials] = useState<{ email: string; password: string } | null>(null);
  const [resetBusy, setResetBusy] = useState(false);

  const { setUser, setUserProfile } = useAuthStore();
  const { showAlert, AlertComponent } = useCustomAlert();

  // Google Sign-In disabled: configuration removed

  // const missingGoogleId = !process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;

  // Runtime env validation (DEV only)
  useEffect(() => {
    if (__DEV__) {
      const fields = {
        WEB: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
        ANDROID: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
        IOS: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID
      };
      console.log('[GoogleAuth][ENV]', fields);
    }
  }, []);

  // No expo-auth-session listener needed now.
  useEffect(() => {
    // Legacy Android keyboard fallback (API <= 30)
    if (!needsExtraLift) return;
    const showSub = Keyboard.addListener('keyboardDidShow', e => setKbHeight(e.endCoordinates?.height || 0));
    const hideSub = Keyboard.addListener('keyboardDidHide', () => setKbHeight(0));
    return () => { showSub.remove(); hideSub.remove(); };
  }, [needsExtraLift]);

  const ensureUserProfile = async (fbUser: User) => {
    try {
      const ref = doc(db, 'users', fbUser.uid);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        const profile = {
          uid: fbUser.uid,
            email: fbUser.email || '',
            displayName: fbUser.displayName || '',
            photoURL: fbUser.photoURL || null,
            createdAt: serverTimestamp(),
            preferredContact: 'email',
        };
        await setDoc(ref, profile, { merge: true });
        setUserProfile({ ...profile, createdAt: new Date() } as any);
      } else {
        const data: any = snap.data();
        setUserProfile({ ...data });
      }
      setUser({ uid: fbUser.uid, email: fbUser.email } as any);
    } catch (err: any) {
      // Non-fatal
      console.warn('ensureUserProfile error', err);
    }
  };

  const handleGoogle = () => {
    showAlert('Google Sign-In', 'Temporarily disabled.');
  };

  const generateOtp = () => Math.floor(100000 + Math.random() * 900000).toString();

  const emailKey = (addr: string) => addr.trim().toLowerCase();

  const sendOtp = async (targetEmail: string) => {
    const code = generateOtp();
    const key = emailKey(targetEmail);
    const ref = doc(db, 'emailOtps', key);
    const expiresAt = Date.now() + 10 * 60 * 1000; // 10 minutes
    await setDoc(ref, {
      email: key,
      code,
      expiresAt,
      createdAt: serverTimestamp(),
      attempts: 0,
    }, { merge: true });
    // In production, send an email using Cloud Functions/Extension.
    // For now, surface code in dev to unblock flow.
    if (__DEV__) {
      showAlert('DEV: OTP Code', `Use code: ${code}`);
    } else {
      showAlert('Verification Code Sent', 'Check your email for the 6-digit code.');
    }
  };

  const verifyOtp = async () => {
    const creds = pendingCredentials;
    if (!creds) return;
    if (!otpInput || otpInput.length !== 6) {
      showAlert('Invalid Code', 'Enter the 6-digit code.');
      return;
    }
    setIsLoading(true);
    try {
      const key = emailKey(creds.email);
      const ref = doc(db, 'emailOtps', key);
      const snap = await getDoc(ref);
      if (!snap.exists()) throw new Error('No code found. Please resend.');
      const data: any = snap.data();
      if (!data?.code || !data?.expiresAt) throw new Error('Invalid code.');
      if (Date.now() > Number(data.expiresAt)) throw new Error('Code expired. Resend a new one.');
      if (String(data.code) !== otpInput) throw new Error('Incorrect code.');
      // OK -> create account
      const cred = await createUserWithEmailAndPassword(auth, creds.email, creds.password);
      await ensureUserProfile(cred.user);
      await deleteDoc(ref);
      navigation?.navigate?.('CompleteProfile');
    } catch (e: any) {
      showAlert('Verification Failed', e.message || 'Could not verify code.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown(v => Math.max(0, v - 1)), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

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
  const trimmedEmail = email.trim();

  if (!trimmedEmail || !password) {
      showAlert('Error', 'Please fill in all fields');
      return;
    }

  if (!isLogin && password !== confirmPassword) {
      showAlert('Error', 'Passwords do not match');
      return;
    }

    // LOGIN FLOW
    if (isLogin) {
      setIsLoading(true);
      try {
        const cred = await signInWithEmailAndPassword(auth, trimmedEmail, password);
        await ensureUserProfile(cred.user);
      } catch (error: any) {
        let errorMessage = 'An error occurred';
        switch (error.code) {
          case 'auth/user-not-found':
            errorMessage = 'No account found with this email';
            break;
          case 'auth/wrong-password':
            errorMessage = 'Incorrect password';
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
      return;
    }

    // SIGNUP FLOW WITH EMAIL OTP
    if (otpPhase === 'none') {
      try {
        setPendingCredentials({ email: trimmedEmail, password });
        setOtpPhase('awaiting');
        setOtpInput('');
        setResendCooldown(45);
        await sendOtp(trimmedEmail);
      } catch (e: any) {
        showAlert('Error', e.message || 'Failed to start verification');
      }
      return;
    }
    if (otpPhase === 'awaiting') {
      await verifyOtp();
      return;
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? (insets.top || 0) + 12 : 0}
    >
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

        {otpPhase === 'none' && (
          <>
            <FormInput
              icon="mail-outline"
              placeholder="Email address"
              value={email}
              onChange={setEmail}
              keyboardType="email-address"
              textContentType="emailAddress"
              autoCapitalize="none"
            />

            <FormInput
              icon="lock-closed-outline"
              placeholder="Password"
              value={password}
              onChange={setPassword}
              secure={true}
              showToggle={true}
              isVisible={showPassword}
              onToggle={() => setShowPassword(p => !p)}
              textContentType="password"
              autoCapitalize="none"
            />

            {!isLogin && (
              <FormInput
                icon="lock-closed-outline"
                placeholder="Confirm password"
                value={confirmPassword}
                onChange={setConfirmPassword}
                secure={true}
                isVisible={showPassword}
                textContentType="password"
                autoCapitalize="none"
              />
            )}
          </>
        )}

        {!isLogin && otpPhase === 'awaiting' && (
          <>
            <View className="items-center mb-2">
              <Text className="text-gray-700 font-medium">Enter the 6-digit code sent to</Text>
              <Text className="text-gray-900 font-bold">{pendingCredentials?.email}</Text>
            </View>
            <FormInput
              icon="key-outline"
              placeholder="Enter verification code"
              value={otpInput}
              onChange={(t) => setOtpInput(t.replace(/[^0-9]/g, ''))}
              keyboardType="default"
              textContentType="oneTimeCode"
              autoCapitalize="none"
              maxLength={6}
            />
            <View className="flex-row justify-between items-center mb-4">
              <TouchableOpacity onPress={() => { setOtpPhase('none'); setPendingCredentials(null); setOtpInput(''); }}>
                <Text className="text-orange-500 font-semibold">Change email</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={resendCooldown > 0}
                onPress={async () => {
                  if (!pendingCredentials?.email) return;
                  await sendOtp(pendingCredentials.email);
                  setResendCooldown(45);
                }}
              >
                <Text className={`font-semibold ${resendCooldown>0 ? 'text-gray-400' : 'text-orange-500'}`}>
                  {resendCooldown>0 ? `Resend in ${resendCooldown}s` : 'Resend code'}
                </Text>
              </TouchableOpacity>
            </View>
          </>
        )}

        <TouchableOpacity
          className={`bg-orange-500 rounded-2xl py-4 mb-6 ${isLoading ? 'opacity-50' : ''}`}
          onPress={handleAuth}
          disabled={isLoading}
        >
          <Text className="text-white font-bold text-lg text-center">
            {isLoading
              ? 'Please wait...'
              : (isLogin
                  ? 'Sign In'
                  : (otpPhase === 'none' ? 'Send Code' : 'Verify Code')
                )}
          </Text>
        </TouchableOpacity>

        {/* Google Sign-In is disabled for now
        <TouchableOpacity disabled onPress={handleGoogle} className="flex-row items-center justify-center bg-white border border-gray-300 rounded-2xl py-3 mb-2 opacity-50">
          <Ionicons name="logo-google" size={20} color="#EA4335" />
          <Text className="ml-2 font-semibold text-gray-700">Google Sign-In disabled</Text>
        </TouchableOpacity>
        */}

  {isLogin && (
          <TouchableOpacity
            className="mb-6"
            disabled={resetBusy}
            onPress={async () => {
              const target = email.trim();
              if (!target) {
                showAlert('Reset Password', 'Enter your email first.');
                return;
              }
              try {
                setResetBusy(true);
                await sendPasswordResetEmail(auth, target);
                showAlert('Reset Email Sent', 'Check your inbox for reset instructions.');
              } catch (e: any) {
                showAlert('Error', e.message || 'Failed to send reset email');
              } finally {
                setResetBusy(false);
              }
            }}
          >
            <Text className={`font-medium text-center ${resetBusy ? 'text-gray-400' : 'text-orange-500'}`}>
              {resetBusy ? 'Sending...' : 'Forgot Password?'}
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
  {/* Legacy Android spacer to lift content above keyboard */}
  {needsExtraLift && kbHeight > 0 && (
        <View style={{ height: Math.max(0, kbHeight - (insets.bottom || 0)) }} />
      )}
      <AlertComponent />
    </View>
    </KeyboardAvoidingView>
  );
}
