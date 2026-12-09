/** Local notifications: handler, Android channel and the alarm notification itself. */
import * as Notifications from 'expo-notifications';
import { AndroidImportance, AndroidNotificationVisibility } from 'expo-notifications';
import { Platform } from 'react-native';

import { isExpoGo } from '@/lib/env';
import { palette } from '@/theme/tokens';
import type { GeoAlarm } from '@/types/alarm';

import { ALARM_CHANNEL_ID, notificationId } from './constants';
import { loadSettings } from './storage';
import { TONES, resolveTone, toneChannelId, type Tone } from './tones';

/** Custom sounds are bundled only in dev/production builds. */
const soundFor = (tone: Tone) => (isExpoGo ? 'default' : tone.filename);

export interface AlarmNotificationData extends Record<string, unknown> {
  alarmId: string;
  kind: 'alarm' | 'snooze';
  firedAt: number;
  /** The app was in the foreground and is ringing in-app (don't double the sound). */
  inApp: boolean;
}

export function isAlarmData(d: unknown): d is AlarmNotificationData {
  return !!d && typeof d === 'object' && typeof (d as { alarmId?: unknown }).alarmId === 'string';
}

/**
 * @param onSnoozeReminder called when a snooze reminder arrives while the app
 *   is open — the engine rings in-app instead of showing a banner.
 */
export function setNotificationHandler(onSnoozeReminder: (alarmId: string) => void) {
  Notifications.setNotificationHandler({
    handleNotification: async (n) => {
      const data = n.request.content.data;
      const isReminder = isAlarmData(data) && data.kind === 'snooze';
      if (isReminder) onSnoozeReminder(data.alarmId);
      const inApp = isAlarmData(data) && (data.inApp || isReminder);
      return {
        // While the full-screen ringing UI is up the banner/sound would be redundant.
        shouldShowBanner: !inApp,
        shouldShowList: true,
        shouldPlaySound: !inApp,
        shouldSetBadge: false,
        priority: Notifications.AndroidNotificationPriority.MAX,
      };
    },
  });
}

const channelBase = {
  description: 'Suena cuando llegas (o sales) de un lugar marcado.',
  importance: AndroidImportance.MAX,
  bypassDnd: true,
  enableVibrate: true,
  vibrationPattern: [0, 700, 500, 700, 500, 700],
  lockscreenVisibility: AndroidNotificationVisibility.PUBLIC,
  lightColor: palette.coral,
} satisfies Omit<Notifications.NotificationChannelInput, 'name'>;

/**
 * Android channel sounds are immutable once a channel exists, so every tone
 * gets its own channel (`alarm_<id>`). The legacy `alarm` channel is kept for
 * notifications already scheduled on it.
 */
export async function ensureAlarmChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(ALARM_CHANNEL_ID, {
    ...channelBase,
    name: 'Alarmas de llegada',
    sound: isExpoGo ? 'default' : 'alarm.wav',
  });
  await Promise.all(
    TONES.map((tone) =>
      Notifications.setNotificationChannelAsync(toneChannelId(tone.id), {
        ...channelBase,
        name: `Alarma · ${tone.name}`,
        sound: soundFor(tone),
      }),
    ),
  );
}

/** Tone the alarm rings with (its own, or the global setting). */
async function toneOf(alarm: GeoAlarm): Promise<Tone> {
  const settings = await loadSettings();
  return resolveTone(alarm.tone, settings.tone);
}

function bodyFor(alarm: GeoAlarm) {
  const parts = [alarm.address, alarm.note].filter((s): s is string => !!s && s.trim().length > 0);
  if (parts.length) return parts.join(' · ');
  return alarm.triggerOn === 'exit' ? 'Saliste del área que marcaste.' : 'Estás dentro del área que marcaste.';
}

export const alarmTitle = (alarm: GeoAlarm) =>
  alarm.triggerOn === 'exit'
    ? `Saliste de ${alarm.name}`
    : `Llegaste a ${alarm.name}`;

const baseContent = (
  alarm: GeoAlarm,
  tone: Tone,
  data: AlarmNotificationData,
): Notifications.NotificationContentInput => ({
  title: alarmTitle(alarm),
  body: bodyFor(alarm),
  data,
  sound: soundFor(tone),
  priority: Notifications.AndroidNotificationPriority.MAX,
  vibrate: alarm.vibrate ? [0, 700, 500, 700] : undefined,
  color: palette[alarm.color],
  interruptionLevel: 'timeSensitive',
  sticky: false,
});

/** Show the alarm notification right now. */
export async function presentAlarmNotification(alarm: GeoAlarm, inApp: boolean) {
  const tone = await toneOf(alarm);
  await Notifications.scheduleNotificationAsync({
    identifier: notificationId(alarm.id),
    content: baseContent(alarm, tone, { alarmId: alarm.id, kind: 'alarm', firedAt: Date.now(), inApp }),
    trigger: Platform.OS === 'android' ? { channelId: toneChannelId(tone.id) } : null,
  });
}

/**
 * Reminder delivered when a snooze ends — the fallback when no location fix
 * arrives at that moment (e.g. phone stationary in a pocket). Shares the
 * alarm's identifier so an in-app re-ring replaces it instead of duplicating.
 */
export async function scheduleSnoozeReminder(alarm: GeoAlarm, minutes: number) {
  const seconds = Math.max(1, Math.round(minutes * 60));
  const tone = await toneOf(alarm);
  await Notifications.scheduleNotificationAsync({
    identifier: notificationId(alarm.id),
    content: {
      ...baseContent(alarm, tone, {
        alarmId: alarm.id,
        kind: 'snooze',
        firedAt: Date.now() + seconds * 1000,
        inApp: false,
      }),
      title: `Recordatorio · ${alarm.name}`,
      body: `Recordatorio pospuesto ${minutes} min · ${bodyFor(alarm)}`,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds,
      repeats: false,
      ...(Platform.OS === 'android' ? { channelId: toneChannelId(tone.id) } : {}),
    },
  });
}

export async function cancelSnoozeReminder(alarmId: string) {
  await Notifications.cancelScheduledNotificationAsync(notificationId(alarmId)).catch(() => {});
}
