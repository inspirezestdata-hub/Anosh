import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

export const ANOSH_NOTIFICATION_CHANNEL_ID = 'anosh_orders';
const EAS_PROJECT_ID = '691c4623-9201-423c-b2a9-678eb8b5e2f0';

let handlerConfigured = false;

/**
 * Configures foreground notification presentation once for native platforms.
 */
export function ensureNotificationHandler(): void {
  if (handlerConfigured || Platform.OS === 'web') return;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
      }),
    });
    handlerConfigured = true;
  } catch {
    // Safe fallback if native notification module is unavailable
  }
}

ensureNotificationHandler();

/**
 * Ensures the Android notification channel exists with sound & high priority.
 */
export async function ensureOrderNotificationChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync(ANOSH_NOTIFICATION_CHANNEL_ID, {
      name: 'Order & Delivery Updates',
      description: 'Live Cash on Delivery order milestones and Anosh Support alerts',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 220, 140, 220],
      lightColor: '#D80A0D',
      sound: 'default',
      enableLights: true,
      enableVibrate: true,
      showBadge: true,
    });
  } catch {
    // Ignore channel setup failures on unsupported environments
  }
}

export interface PushRegistrationResult {
  granted: boolean;
  status: string;
  fcmToken: string | null;
  expoToken: string | null;
  platform: string;
}

/**
 * Registers the current device for push notifications, creating the Android
 * channel and retrieving native FCM/APNs and Expo push tokens when permitted.
 */
export async function registerForPushNotificationsAsync(
  promptUser = true,
): Promise<PushRegistrationResult> {
  if (Platform.OS === 'web') {
    return {
      granted: false,
      status: 'unsupported',
      fcmToken: null,
      expoToken: null,
      platform: 'web',
    };
  }

  ensureNotificationHandler();
  await ensureOrderNotificationChannel();

  try {
    const existing = await Notifications.getPermissionsAsync();
    let finalStatus = existing.status;

    if (finalStatus !== 'granted' && promptUser) {
      const requested = await Notifications.requestPermissionsAsync();
      finalStatus = requested.status;
    }

    if (finalStatus !== 'granted') {
      return {
        granted: false,
        status: String(finalStatus),
        fcmToken: null,
        expoToken: null,
        platform: Platform.OS,
      };
    }

    let fcmToken: string | null = null;
    try {
      const deviceToken = await Notifications.getDevicePushTokenAsync();
      if (typeof deviceToken?.data === 'string' && deviceToken.data.trim()) {
        fcmToken = deviceToken.data.trim();
      }
    } catch {
      // Emulator or device without Google Play Services may omit native token
    }

    let expoToken: string | null = null;
    try {
      const expoTokenRes = await Notifications.getExpoPushTokenAsync({
        projectId: EAS_PROJECT_ID,
      });
      if (typeof expoTokenRes?.data === 'string' && expoTokenRes.data.trim()) {
        expoToken = expoTokenRes.data.trim();
      }
    } catch {
      // Expo push token optional when native FCM token is present
    }

    return {
      granted: true,
      status: 'granted',
      fcmToken,
      expoToken,
      platform: Platform.OS,
    };
  } catch {
    return {
      granted: false,
      status: 'error',
      fcmToken: null,
      expoToken: null,
      platform: Platform.OS,
    };
  }
}

/**
 * Triggers an immediate OS notification tray alert if permission is granted.
 */
export async function presentLocalOrderNotification(input: {
  title: string;
  body: string;
  data?: Record<string, unknown>;
}): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    ensureNotificationHandler();
    const perm = await Notifications.getPermissionsAsync();
    if (perm.status !== 'granted') return false;

    await ensureOrderNotificationChannel();
    await Notifications.scheduleNotificationAsync({
      content: {
        title: input.title,
        body: input.body,
        sound: 'default',
        data: input.data ?? {},
        ...(Platform.OS === 'android'
          ? {
              channelId: ANOSH_NOTIFICATION_CHANNEL_ID,
              color: '#9E1B2A',
            }
          : {}),
      },
      trigger: null,
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Syncs app launcher icon unread badge count safely across platforms.
 */
export async function syncAppNotificationBadge(count: number): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Notifications.setBadgeCountAsync(Math.max(0, Math.floor(count)));
  } catch {
    // Not all Android OEM launchers allow programmatic badges
  }
}
