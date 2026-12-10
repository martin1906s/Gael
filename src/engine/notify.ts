/** Local notifications: handler, Android channel and the alarm notification itself. */
import * as Notifications from 'expo-notifications';
import {
  AndroidAudioContentType,
  AndroidAudioUsage,
  AndroidImportance,
  AndroidNotificationVisibility,
} from 'expo-notifications';
import { Platform } from 'react-native';

import { isExpoGo } from '@/lib/env';
import { palette } from '@/theme/tokens';
import type { GeoAlarm } from '@/types/alarm';

import {
  ALARM_CATEGORY_ID,
  ALARM_CHANNEL_ID,
  APPROACH_CHANNEL_ID,
  RINGING_CHANNEL_ID,
  STOP_ACTION_ID,
  LEGACY_ALARM_CHANNEL_ID,
  PROGRESS_CHANNEL_ID,
  PROGRESS_NOTIFICATION_ID,
  approachNotificationId,
  notificationId,
} from './constants';
import { loadSettings } from './storage';
import { TONES, legacyToneChannelId, resolveTone, toneChannelId, type Tone } from './tones';

/** Custom sounds are bundled only in dev/production builds. */
const soundFor = (tone: Tone) => (isExpoGo ? 'default' : tone.filename);

export interface AlarmNotificationData extends Record<string, unknown> {
  alarmId: string;
  kind: 'alarm' | 'snooze' | 'approach' | 'progress';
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
      if (data?.kind === 'progress') {
        return {
          shouldShowBanner: false,
          shouldShowList: true,
          shouldPlaySound: false,
          shouldSetBadge: false,
        };
      }
      if (data?.kind === 'approach') {
        return {
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: true,
          shouldSetBadge: false,
        };
      }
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
  enableVibrate: true,
  vibrationPattern: [0, 700, 500, 700, 500, 700],
  lockscreenVisibility: AndroidNotificationVisibility.PUBLIC,
  lightColor: palette.coral,
} satisfies Omit<Notifications.NotificationChannelInput, 'name'>;

const overrideChannel = {
  ...channelBase,
  bypassDnd: true,
  audioAttributes: {
    usage: AndroidAudioUsage.ALARM,
    contentType: AndroidAudioContentType.SONIFICATION,
  },
} satisfies Omit<Notifications.NotificationChannelInput, 'name'>;

/**
 * Android channel sounds and attributes are immutable once a channel exists, so
 * every tone gets its own channels: `alarm_v2_<id>` (alarm audio stream, bypasses
 * Do Not Disturb) and `alarm_soft_<id>` (regular notification, for when the user
 * turns the override off). Pre-v2 channels are deleted.
 */
export async function ensureAlarmChannel() {
  if (Platform.OS !== 'android') return;
  await Promise.all([
    Notifications.deleteNotificationChannelAsync(LEGACY_ALARM_CHANNEL_ID),
    ...TONES.map((tone) => Notifications.deleteNotificationChannelAsync(legacyToneChannelId(tone.id))),
  ]).catch(() => {});
  await Notifications.setNotificationChannelAsync(ALARM_CHANNEL_ID, {
    ...overrideChannel,
    name: 'Alarmas de llegada',
    sound: isExpoGo ? 'default' : 'alarm.wav',
  });
  await Promise.all(
    TONES.flatMap((tone) => [
      Notifications.setNotificationChannelAsync(toneChannelId(tone.id, true), {
        ...overrideChannel,
        name: `Alarma · ${tone.name}`,
        sound: soundFor(tone),
      }),
      Notifications.setNotificationChannelAsync(toneChannelId(tone.id, false), {
        ...channelBase,
        name: `Alarma suave · ${tone.name}`,
        sound: soundFor(tone),
      }),
    ]),
  );
  await Notifications.setNotificationChannelAsync(RINGING_CHANNEL_ID, {
    ...channelBase,
    name: 'Alarma sonando',
    description: 'La alarma mientras suena. El tono lo reproduce Gael.',
    sound: null,
    bypassDnd: true,
  });
  await Notifications.setNotificationCategoryAsync(ALARM_CATEGORY_ID, [
    { identifier: STOP_ACTION_ID, buttonTitle: 'Detener', options: { opensAppToForeground: false } },
  ]).catch(() => {});
  await Notifications.setNotificationChannelAsync(APPROACH_CHANNEL_ID, {
    name: 'Aviso de cercanía',
    description: 'Un aviso suave antes de llegar.',
    importance: AndroidImportance.HIGH,
    sound: isExpoGo ? 'default' : 'chime.wav',
    enableVibrate: false,
    lockscreenVisibility: AndroidNotificationVisibility.PUBLIC,
  });
  await Notifications.setNotificationChannelAsync(PROGRESS_CHANNEL_ID, {
    name: 'Progreso del trayecto',
    description: 'Distancia al destino más cercano.',
    importance: AndroidImportance.LOW,
    sound: null,
    enableVibrate: false,
    showBadge: false,
    lockscreenVisibility: AndroidNotificationVisibility.PUBLIC,
  });
}

/** Tone the alarm rings with (its own, or the global setting). */
async function toneOf(alarm: GeoAlarm): Promise<Tone> {
  const settings = await loadSettings();
  return resolveTone(alarm.tone, settings.tone);
}

function bodyFor(alarm: GeoAlarm) {
  const note = alarm.note?.trim();
  if (note) return note;
  if (alarm.address?.trim()) return alarm.address.trim();
  return alarm.triggerOn === 'exit' ? 'Saliste del área que marcaste.' : 'Estás dentro del área que marcaste.';
}

export const alarmTitle = (alarm: GeoAlarm) =>
  alarm.triggerOn === 'exit'
    ? `Saliste de ${alarm.name}`
    : `Llegaste a ${alarm.name}`;

const alarmChannel = async (tone: Tone) =>
  toneChannelId(tone.id, (await loadSettings()).overrideSilent);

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

/** Channels/category exist once per process (headless launches never ran initEngine). */
let channelsReady: Promise<void> | null = null;
export function ensureChannelsOnce(): Promise<void> {
  channelsReady ??= ensureAlarmChannel().catch((e) => {
    channelsReady = null;
    console.warn('[engine] channel', e);
  });
  return channelsReady;
}

/**
 * Show the alarm notification right now.
 * @param inApp the app plays the looping tone itself: post on the silent ringing
 *   channel (with "Detener") instead of the tone's sounding channel.
 */
export async function presentAlarmNotification(alarm: GeoAlarm, inApp: boolean) {
  await ensureChannelsOnce();
  const tone = await toneOf(alarm);
  const channelId =
    Platform.OS === 'android' ? (inApp ? RINGING_CHANNEL_ID : await alarmChannel(tone)) : null;
  const content = baseContent(alarm, tone, { alarmId: alarm.id, kind: 'alarm', firedAt: Date.now(), inApp });
  await Notifications.scheduleNotificationAsync({
    identifier: notificationId(alarm.id),
    content: {
      ...content,
      ...(inApp ? { sound: false, sticky: true, categoryIdentifier: ALARM_CATEGORY_ID } : {}),
    },
    trigger: channelId ? { channelId } : null,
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
  const channelId = Platform.OS === 'android' ? await alarmChannel(tone) : null;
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
      ...(channelId ? { channelId } : {}),
    },
  });
}

export async function cancelSnoozeReminder(alarmId: string) {
  await Notifications.cancelScheduledNotificationAsync(notificationId(alarmId)).catch(() => {});
}

/** Soft heads-up chime shown shortly before arriving (not the loud alarm). */
export async function presentApproachNotification(alarm: GeoAlarm, body: string) {
  await Notifications.scheduleNotificationAsync({
    identifier: approachNotificationId(alarm.id),
    content: {
      title: `Casi llegas a ${alarm.name}`,
      body,
      data: { kind: 'approach', alarmId: alarm.id },
      sound: isExpoGo ? 'default' : 'chime.wav',
      priority: Notifications.AndroidNotificationPriority.HIGH,
      color: palette[alarm.color],
      interruptionLevel: 'active',
    },
    trigger: Platform.OS === 'android' ? { channelId: APPROACH_CHANNEL_ID } : null,
  });
}

/** The single ongoing "distance to destination" notification (Android only). */
export async function presentProgressNotification(title: string, body: string) {
  if (Platform.OS !== 'android') return;
  await Notifications.scheduleNotificationAsync({
    identifier: PROGRESS_NOTIFICATION_ID,
    content: {
      title,
      body,
      data: { kind: 'progress' },
      sound: false,
      priority: Notifications.AndroidNotificationPriority.LOW,
      color: palette.sky,
      sticky: true,
      autoDismiss: false,
    },
    trigger: { channelId: PROGRESS_CHANNEL_ID },
  });
}

export async function dismissProgressNotification() {
  await Notifications.dismissNotificationAsync(PROGRESS_NOTIFICATION_ID).catch(() => {});
}
