import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import Constants from 'expo-constants';

Notifications.setNotificationHandler({
  // shouldShowAlert deprecated in latest expo-notifications; banner/list cover iOS UI, Android shows by default
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,   // iOS: show heads-up/banner
    shouldShowList: true,     // iOS: appear in Notification Center list
  }),
});

let warnedNoProject = false;
let warnedInvalidProject = false;

function detectProjectId(): string | null {
  // Try multiple locations depending on runtime (Expo Go / standalone / EAS build)
  const c: any = Constants;
  return (
    c?.expoConfig?.extra?.eas?.projectId ||
    c?.easConfig?.projectId ||
    c?.manifest2?.extra?.eas?.projectId ||
    c?.manifest?.extra?.eas?.projectId ||
    process.env.EXPO_PROJECT_ID ||
    null
  );
}
export async function registerForPushNotificationsAsync(): Promise<string | null> {
  if (!Device.isDevice) {
    console.log('[notifications] Must use physical device for Push Notifications');
    return null;
  }
  const settings = await Notifications.getPermissionsAsync();
  let finalStatus = settings.status;
  if (finalStatus !== 'granted') {
    const request = await Notifications.requestPermissionsAsync();
    finalStatus = request.status;
  }
  if (finalStatus !== 'granted') {
    console.log('[notifications] Failed to get push token permission');
    return null;
  }
  try {
  if (__DEV__) console.log('[notifications] Permissions granted, attempting to fetch push token');
  const projectId = detectProjectId();
    const uuidRegex = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-5][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$/;
    if (!projectId) {
      if (!warnedNoProject) {
        console.warn('[notifications] No EAS projectId detected. Skipping remote push token. Local notifications still work. Run "npx eas init" to enable push tokens.');
        warnedNoProject = true;
      }
      return null;
    } else if (!uuidRegex.test(projectId)) {
      if (!warnedInvalidProject) {
        console.warn('[notifications] Ignoring invalid EAS projectId value. Replace placeholder with a real UUID from EAS project settings or remove extra.eas.projectId to silence this.');
        warnedInvalidProject = true;
      }
      return null;
    }
  if (__DEV__) console.log('[notifications] Detected EAS projectId', projectId);
  const tokenData = await Notifications.getExpoPushTokenAsync({ projectId });
  if (__DEV__) console.log('[notifications] Retrieved push token', tokenData.data);
  return tokenData.data;
  } catch (e) {
    console.warn('[notifications] getExpoPushTokenAsync error', e);
    return null;
  }
}

export function configureAndroidChannel() {
  if (Platform.OS === 'android') {
    Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#FF231F7C',
  }).catch((err: unknown) => console.warn('[notifications] channel error', err));
  }
}

export async function sendLocalMessageNotification(opts: { title?: string; body?: string; data?: any }) {
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: opts.title ?? 'New Message',
        body: opts.body ?? 'You have a new message',
        data: opts.data,
        sound: 'default',
      },
      trigger: null,
    });
  } catch (e) {
    console.warn('[notifications] schedule error', e);
  }
}

// Lightweight client-side remote push (prototype). In production move this server-side / Cloud Function.
export async function sendRemotePush(token: string, payload: { title?: string; body?: string; data?: any }) {
  if (!token) return;
  try {
    const res = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        to: token,
        sound: 'default',
        title: payload.title || 'New message',
        body: payload.body || '',
        data: payload.data || {}
      })
    });
    if (!res.ok) {
      const text = await res.text();
      console.warn('[notifications] remote push failed', res.status, text);
    }
  } catch (e) {
    console.warn('[notifications] remote push error', e);
  }
}

// Explicit named export aggregation (helps if metro cached stale module shape)
export const _reexports = { sendRemotePush };

export function addNotificationListeners(onReceived?: (n: Notifications.Notification) => void, onResponse?: (r: Notifications.NotificationResponse) => void) {
  const sub1 = Notifications.addNotificationReceivedListener((n: Notifications.Notification) => onReceived?.(n));
  const sub2 = Notifications.addNotificationResponseReceivedListener((r: Notifications.NotificationResponse) => onResponse?.(r));
  return () => {
    sub1.remove();
    sub2.remove();
  };
}

export async function clearBadgeCount() {
  try {
    await Notifications.setBadgeCountAsync(0);
  } catch {}
}
