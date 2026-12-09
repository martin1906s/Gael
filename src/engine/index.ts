/**
 * Avísame alarm engine — public API.
 *
 * Importing this module (the root layout does) also registers the background
 * TaskManager tasks as a side effect, which must happen at top level on every
 * JS launch, including headless background launches.
 */
import './tasks';

import { setAudioModeAsync } from 'expo-audio';
import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useAlarms } from '@/store/alarms';

import { RING_TIMEOUT_MS } from './constants';
import { requestOneOffFix, scheduleSync, syncMonitoring } from './monitor';
import { cancelSnoozeReminder, ensureAlarmChannel, isAlarmData, scheduleSnoozeReminder, setNotificationHandler } from './notify';
import { consumeSnooze, serialized } from './process';
import { startRinging, stopRinging } from './ringing';
import { useEngineStore } from './status';
import { loadSnoozes, saveSnoozes } from './storage';

export { getPermissionState, requestPermissions } from './monitor';
export { previewTone, stopPreview, stopRinging } from './ringing';
export { DEFAULT_TONE, TONES, getTone, isToneId, resolveTone, toneChannelId } from './tones';
export type { Tone, ToneId } from './tones';
export { useEngineStatus } from './status';
export type { EngineLocation, EngineMode, PermissionState } from './status';

const findAlarm = (id: string) => useAlarms.getState().alarms.find((a) => a.id === id);

/** Ring (or just show) an alarm the user opened from a notification. */
function openFromNotification(alarmId: string, firedAt: number) {
  const alarm = findAlarm(alarmId);
  if (!alarm) return;
  const ringing = useEngineStore.getState().ringing;
  if (ringing?.alarmId === alarmId) {
    useAlarms.getState().setRinging(alarmId);
    return;
  }
  // Still within the ringing window → ring for real; otherwise just show the screen.
  if (Date.now() - firedAt < RING_TIMEOUT_MS) startRinging(alarm).catch((e) => console.warn('[engine] ring', e));
  else useAlarms.getState().setRinging(alarmId);
}

const handledResponses = new Set<string>();

function handleResponse(res: Notifications.NotificationResponse) {
  const req = res.notification.request;
  const key = `${req.identifier}:${res.notification.date}`;
  if (handledResponses.has(key)) return;
  handledResponses.add(key);
  const data = req.content.data;
  if (!isAlarmData(data)) return;
  if (data.kind === 'snooze') consumeSnooze(data.alarmId).catch(() => {});
  openFromNotification(data.alarmId, typeof data.firedAt === 'number' ? data.firedAt : res.notification.date);
}

/** Snooze reminder delivered while the app is open → ring in-app. */
function onSnoozeReminder(alarmId: string) {
  consumeSnooze(alarmId)
    .then((wasSnoozed) => {
      const alarm = findAlarm(alarmId);
      if (wasSnoozed && alarm) return startRinging(alarm);
    })
    .catch((e) => console.warn('[engine] snooze reminder', e));
}

let initPromise: Promise<void> | null = null;

/** Idempotent. Call once after the alarms store has hydrated. */
export function initEngine(): Promise<void> {
  initPromise ??= doInit().catch((e) => {
    initPromise = null; // allow a retry
    throw e;
  });
  return initPromise;
}

async function doInit() {
  setNotificationHandler(onSnoozeReminder);
  await ensureAlarmChannel().catch((e) => console.warn('[engine] channel', e));
  await setAudioModeAsync({
    playsInSilentMode: true,
    shouldPlayInBackground: true,
    interruptionMode: 'doNotMix',
  }).catch((e) => console.warn('[engine] audio mode', e));

  Notifications.addNotificationResponseReceivedListener(handleResponse);
  // App cold-started by tapping an alarm notification.
  const last = await Notifications.getLastNotificationResponseAsync().catch(() => null);
  if (last) {
    handleResponse(last);
    Notifications.clearLastNotificationResponseAsync().catch(() => {});
  }

  useAlarms.subscribe((s, prev) => {
    if (s.alarms !== prev.alarms) scheduleSync();
  });
  // Permissions may have been changed in system settings while we were away.
  AppState.addEventListener('change', (state: string) => {
    if (state === 'active') scheduleSync(0);
  });

  await syncMonitoring();
}

/** Stop ringing and suppress the alarm for `minutes`, then remind (ring) again. */
export async function snoozeAlarm(id: string, minutes: number): Promise<void> {
  await stopRinging();
  const alarm = findAlarm(id);
  if (!alarm) return;
  await serialized(async () => {
    const snoozes = await loadSnoozes();
    // A little past the reminder so evaluate() keeps suppressing until it lands.
    snoozes[id] = Date.now() + minutes * 60_000 + 30_000;
    await saveSnoozes(snoozes);
  });
  await cancelSnoozeReminder(id);
  await scheduleSnoozeReminder(alarm, minutes);
}

/** Ring an alarm right now (real sound, vibration and ringing screen) to test it. */
export async function previewAlarm(id: string): Promise<void> {
  const alarm = findAlarm(id);
  if (!alarm) return;
  await startRinging(alarm, { preview: true });
}

/**
 * Latest known location (or null). Kicks off a one-off foreground fix if the
 * engine has none yet — never prompts for permission.
 */
export function useCurrentLocation() {
  const location = useEngineStore((s) => s.location);
  useEffect(() => {
    if (!useEngineStore.getState().location) requestOneOffFix();
  }, []);
  return location;
}
