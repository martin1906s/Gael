/**
 * The trigger pipeline shared by every location source:
 * observation → evaluate() → persist states → fire alarms.
 *
 * Runs serialized (one at a time) so the foreground watcher and a background
 * task delivering at the same moment can't both read "outside" and double-fire.
 */
import { AppState, Platform } from 'react-native';

import type { GeoAlarm } from '@/types/alarm';

import { MAX_ACCEPTED_ACCURACY } from './constants';
import { evaluateApproach, pickProgressTarget } from './approach';
import {
  evaluateFix,
  evaluateRegionEvent,
  type EvaluateInput,
  type EvaluateResult,
  type Fix,
  type RegionState,
} from './evaluate';
import {
  cancelSnoozeReminder,
  dismissProgressNotification,
  presentAlarmNotification,
  presentApproachNotification,
  presentProgressNotification,
} from './notify';
import { startRinging } from './ringing';
import {
  loadAlarms,
  loadRegionStates,
  loadSettings,
  loadSnoozes,
  recordApproach,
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
  if (result.fire.length) await clearProgress().catch(() => {});
  for (const { alarm } of result.fire) {
    await recordTrigger(alarm.id, at);
    await fireAlarm(alarm);
  }
}

/**
 * Notify and ring. In the background (or a headless launch kept alive by the
 * location foreground service) the looping tone plays too, so a closed app
 * rings like a real alarm until "Detener" or the ring timeout — the channel
 * sound alone plays only once.
 */
export async function fireAlarm(alarm: GeoAlarm) {
  const inApp = AppState.currentState === 'active';
  await presentAlarmNotification(alarm, true).catch((e) => console.warn('[engine] notify', e));
  await startRinging(alarm).catch(async (e) => {
    console.warn('[engine] ring', e);
    // Audio failed: fall back to the channel sound so the alarm is still heard.
    if (!inApp) await presentAlarmNotification(alarm, false).catch(() => {});
  });
}

/** Early-warning chime, at most once per approach. */
async function applyApproach(input: EvaluateInput, fix: Fix) {
  const now = new Date(input.now);
  for (const alarm of input.alarms) {
    const decision = evaluateApproach(alarm, fix, now);
    if (decision.action === 'fire') {
      await recordApproach(alarm.id, input.now);
      await presentApproachNotification(alarm, decision.body).catch((e) =>
        console.warn('[engine] approach', e),
      );
    } else if (decision.action === 'reset') {
      await recordApproach(alarm.id, undefined);
    }
  }
}

/** null = unknown (e.g. fresh process), so the first "nothing near" clears any stale one. */
let progressShown: boolean | null = null;
let progressLast: { alarmId: string; edge: number; at: number; body: string } | null = null;
const PROGRESS_MIN_INTERVAL_MS = 20_000;
const PROGRESS_MIN_DELTA_METERS = 50;

export async function clearProgress() {
  progressLast = null;
  if (progressShown === false) return;
  progressShown = false;
  await dismissProgressNotification();
}

async function applyProgress(input: EvaluateInput, fix: Fix, enabled: boolean) {
  if (Platform.OS !== 'android') return;
  const target = enabled ? pickProgressTarget(input.alarms, fix, new Date(input.now)) : null;
  if (!target) {
    await clearProgress();
    return;
  }
  const last = progressLast;
  const due =
    !last ||
    progressShown !== true ||
    last.alarmId !== target.alarm.id ||
    input.now - last.at >= PROGRESS_MIN_INTERVAL_MS ||
    Math.abs(last.edge - target.edge) >= PROGRESS_MIN_DELTA_METERS;
  if (!due || last?.body === target.body) return;
  progressLast = { alarmId: target.alarm.id, edge: target.edge, at: input.now, body: target.body };
  progressShown = true;
  await presentProgressNotification(target.alarm.name, target.body);
}

export function processFix(fix: Fix): Promise<void> {
  return serialized(async () => {
    const input = await buildInput();
    const settings = await loadSettings();
    await apply(evaluateFix(input, fix), fix);
    if (fix.accuracy === null || fix.accuracy <= MAX_ACCEPTED_ACCURACY) {
      const fresh = await loadAlarms();
      const next = { ...input, alarms: fresh };
      await applyApproach(next, fix).catch((e) => console.warn('[engine] approach', e));
      await applyProgress(next, fix, settings.liveProgress).catch((e) => console.warn('[engine] progress', e));
    }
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
