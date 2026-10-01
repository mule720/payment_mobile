/**
 * pushNotifications.ts — registers this device for Expo push and routes
 * incoming "Tap to Pay" pushes (notifications.tasks.deliver_notification,
 * data.type === 'TAP_SESSION_CREATED') straight into SoftPOSScreen with the
 * amount pre-filled, instead of making the cashier type it in by hand.
 *
 * Requires a development build (npx expo run:android) — Expo Go cannot
 * receive remote push notifications on Android as of SDK 53+, same
 * restriction nfc.ts already documents for NFC itself.
 */
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { apiClient } from './api';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

const REGISTER_PUSH_TOKEN = `
  mutation($token: String!, $platform: String!, $deviceName: String) {
    registerPushToken(token: $token, platform: $platform, deviceName: $deviceName) {
      ok
      error
    }
  }
`;

export interface TapSessionPush {
  sessionId: string;
  terminalId: string;
  amount: number;
  currency: string;
  purpose: string;
}

/** Device permission + Expo push token registration. Safe to call repeatedly. */
export async function registerForPushNotificationsAsync(): Promise<void> {
  try {
    const { status: existing } = await Notifications.getPermissionsAsync();
    let status = existing;
    if (existing !== 'granted') {
      const { status: requested } = await Notifications.requestPermissionsAsync();
      status = requested;
    }
    if (status !== 'granted') return;

    const tokenResponse = await Notifications.getExpoPushTokenAsync();
    const token = tokenResponse.data;
    if (!token) return;

    let deviceName = '';
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const Device = require('expo-device');
      deviceName = Device.deviceName || Device.modelName || '';
    } catch (_) {}

    await apiClient(REGISTER_PUSH_TOKEN, {
      token,
      platform: Platform.OS === 'ios' ? 'ios' : 'android',
      deviceName: deviceName || undefined,
    });
  } catch (_) {
    // Best-effort — a till without push working can still take manual-entry
    // taps; it just won't get the amount pre-filled.
  }
}

/** Parses a received notification's data payload into a TapSessionPush, or null if it isn't one. */
export function parseTapSessionPush(data: Record<string, any> | undefined | null): TapSessionPush | null {
  if (!data || !data.session_id || !data.terminal_id) return null;
  const amount = parseFloat(data.amount);
  if (!amount || amount <= 0) return null;
  return {
    sessionId: String(data.session_id),
    terminalId: String(data.terminal_id),
    amount,
    currency: String(data.currency || 'ZMW'),
    purpose: String(data.purpose || ''),
  };
}

/**
 * Wires the two Expo Notifications listeners: one for a tap received while
 * the app is foregrounded/backgrounded, one for the app being opened from a
 * killed state by tapping the notification. Both funnel into `onTapSession`,
 * which the caller uses to navigate into SoftPOS with the amount pre-filled.
 * Returns a cleanup function — call it on unmount.
 */
export function subscribeToTapSessionPushes(onTapSession: (session: TapSessionPush) => void): () => void {
  const receivedSub = Notifications.addNotificationReceivedListener(notification => {
    const parsed = parseTapSessionPush(notification.request.content.data as any);
    if (parsed) onTapSession(parsed);
  });
  const responseSub = Notifications.addNotificationResponseReceivedListener(response => {
    const parsed = parseTapSessionPush(response.notification.request.content.data as any);
    if (parsed) onTapSession(parsed);
  });

  // App opened cold from a notification tap — the response listener above
  // only fires for responses received *after* it's attached.
  Notifications.getLastNotificationResponseAsync().then(response => {
    if (!response) return;
    const parsed = parseTapSessionPush(response.notification.request.content.data as any);
    if (parsed) onTapSession(parsed);
  });

  return () => {
    receivedSub.remove();
    responseSub.remove();
  };
}
