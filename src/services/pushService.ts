// Push Notification Service
// Handles push notification registration, token management, and local notifications.
// Requires: expo-notifications, expo-device, expo-constants
// Install: npx expo install expo-notifications expo-device expo-constants

import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { supabase } from './supabase';

// ─── Configure notification handler ─────────────────────────────────────────
// Controls how notifications are presented when the app is in the foreground.

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

// ─── Notification categories ────────────────────────────────────────────────

export type NotificationType =
  | 'match_start'
  | 'goal_scored'
  | 'match_end'
  | 'transfer_deadline'
  | 'gameweek_results';

// ─── Register for push notifications ────────────────────────────────────────

/**
 * Registers for push notifications on a physical device, requests permissions,
 * retrieves the Expo push token, and saves it to the `profiles` table.
 *
 * @param userId - The authenticated user's ID (profiles.id)
 * @returns The Expo push token string, or null if registration failed
 */
export async function registerForPushNotifications(
  userId: string,
): Promise<string | null> {
  // Push notifications only work on physical devices
  if (!Device.isDevice) {
    console.warn('[Push] Must use a physical device for push notifications');
    return null;
  }

  // Check existing permission status
  const { status: existingStatus } =
    await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  // Request permission if not already granted
  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    console.warn('[Push] Push notification permission not granted');
    return null;
  }

  // Resolve the EAS project ID from expo-constants
  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ?? undefined;

  if (!projectId) {
    console.warn(
      '[Push] EAS projectId not found in app config. ' +
        'Add it to app.config.js under extra.eas.projectId, ' +
        'or run `eas project:init` to configure it.',
    );
    // Attempt without projectId — may work in Expo Go but will fail in production
  }

  // Get the Expo push token
  let token: string;
  try {
    const tokenData = await Notifications.getExpoPushTokenAsync({
      projectId,
    });
    token = tokenData.data;
  } catch (error) {
    console.warn('[Push] Failed to get Expo push token:', error);
    return null;
  }

  // Save the token to the profiles table
  const { error: updateError } = await supabase
    .from('profiles')
    .update({
      push_token: token,
      push_token_updated_at: new Date().toISOString(),
    })
    .eq('id', userId);

  if (updateError) {
    console.warn('[Push] Failed to save push token:', updateError.message);
  }

  // Set up Android notification channel
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Default',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#0055FF',
    });

    // Additional channel for match events
    await Notifications.setNotificationChannelAsync('match-events', {
      name: 'Match Events',
      description: 'Goals, match starts, and match results',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#0055FF',
    });

    // Channel for fantasy/gameweek results
    await Notifications.setNotificationChannelAsync('gameweek', {
      name: 'Gameweek Results',
      description: 'Fantasy points and gameweek summaries',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }

  console.log('[Push] Registered successfully, token:', token);
  return token;
}

// ─── Unregister push notifications ──────────────────────────────────────────

/**
 * Removes the push token from the user's profile (e.g. on sign out).
 *
 * @param userId - The authenticated user's ID
 */
export async function unregisterPushNotifications(
  userId: string,
): Promise<void> {
  const { error } = await supabase
    .from('profiles')
    .update({ push_token: null, push_token_updated_at: null })
    .eq('id', userId);

  if (error) {
    console.warn('[Push] Failed to remove push token:', error.message);
  }
}

// ─── Schedule local notification ────────────────────────────────────────────

/**
 * Schedules a local notification (useful for testing and reminders).
 *
 * @param title - Notification title
 * @param body  - Notification body text
 * @param delaySeconds - Seconds before the notification fires (default 1)
 * @returns The scheduled notification identifier
 */
export async function scheduleLocalNotification(
  title: string,
  body: string,
  delaySeconds: number = 1,
): Promise<string> {
  const identifier = await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: true,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: delaySeconds,
    },
  });

  return identifier;
}

// ─── Notification listeners (convenience wrappers) ──────────────────────────

/**
 * Adds a listener for notifications received while the app is foregrounded.
 * Returns a subscription that should be removed on cleanup.
 */
export function addNotificationReceivedListener(
  callback: (notification: Notifications.Notification) => void,
): Notifications.EventSubscription {
  return Notifications.addNotificationReceivedListener(callback);
}

/**
 * Adds a listener for when the user taps/interacts with a notification.
 * Returns a subscription that should be removed on cleanup.
 */
export function addNotificationResponseListener(
  callback: (response: Notifications.NotificationResponse) => void,
): Notifications.EventSubscription {
  return Notifications.addNotificationResponseReceivedListener(callback);
}

/**
 * Gets the last notification response (e.g. if app was opened from a notification).
 */
export async function getLastNotificationResponse(): Promise<Notifications.NotificationResponse | null> {
  return Notifications.getLastNotificationResponseAsync();
}
