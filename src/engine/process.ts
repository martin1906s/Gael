/**
 * The trigger pipeline shared by every location source:
 * observation → evaluate() → persist states → fire alarms.
 *
 * Runs serialized (one at a time) so the foreground watcher and a background
 * task delivering at the same moment can't both read "outside" and double-fire.
 */
import { AppState } from 'react-native';

import type { GeoAlarm } from '@/types/alarm';

import {
  evaluateFix,
  evaluateRegionEvent,
  type EvaluateInput,
  type EvaluateResult,
  type Fix,
  type RegionState,
} from './evaluate';
import { cancelSnoozeReminder, presentAlarmNotification } from './notify';
import { startRinging } from './ringing';
import {
  loadAlarms,
  loadRegionStates,
  loadSettings,
  loadSnoozes,
  recordTrigger,
  saveRegionStates,
  saveSnoozes,
} from './storage';

let queue: Promise<unknown> = Promise.resolve();

/** Run `job` after every previously queued job, never concurrently. */
export function serialized<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(job, job);
  queue = run.catch(() => {});
  return run;
}

async function buildInput(): Promise<EvaluateInput> {
  const [alarms, settings, states, snoozes] = await Promise.all([
    loadAlarms(),
    loadSettings(),
    loadRegionStates(),
    loadSnoozes(),
  ]);
  return { alarms, states, snoozes, now: Date.now(), cooldownMinutes: settings.cooldownMinutes };
}

async function apply(result: EvaluateResult, at: { latitude: number; longitude: number }) {
  if (!result.changed) return;
  await Promise.all([saveRegionStates(result.states), saveSnoozes(result.snoozes)]);
  await Promise.all(result.cancelledSnoozes.map(cancelSnoozeReminder));
  for (const { alarm } of result.fire) {
    await recordTrigger(alarm.id, at);
    await fireAlarm(alarm);
  }
}

/** Notify, and ring in-app when the app is in the foreground. */
export async function fireAlarm(alarm: GeoAlarm) {
  const inApp = AppState.currentState === 'active';
  await presentAlarmNotification(alarm, inApp).catch((e) => console.warn('[engine] notify', e));
  if (inApp) await startRinging(alarm);
}

export function processFix(fix: Fix): Promise<void> {
  return serialized(async () => {
    const input = await buildInput();
    await apply(evaluateFix(input, fix), fix);
  });
}

/** A snooze reminder was delivered: the snooze is over. Returns false if it was already cleared. */
export function consumeSnooze(alarmId: string): Promise<boolean> {
  return serialized(async () => {
    const snoozes = await loadSnoozes();
    if (!(alarmId in snoozes)) return false;
    delete snoozes[alarmId];
    await saveSnoozes(snoozes);
    return true;
  });
}

export function processRegionEvent(alarmId: string, state: RegionState, fallbackAt?: Fix): Promise<void> {
  return serialized(async () => {
    const input = await buildInput();
    const alarm = input.alarms.find((a) => a.id === alarmId);
    if (!alarm) return;
    await apply(evaluateRegionEvent(input, alarmId, state), fallbackAt ?? alarm);
  });
}
