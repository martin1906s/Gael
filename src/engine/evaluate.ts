/**
 * Pure trigger rules — no I/O, no React, no Expo. Shared by the foreground
 * watcher, the background location task and the geofencing task so every
 * path decides "should this alarm ring?" exactly the same way.
 */
import { distanceMeters } from '@/lib/geo';
import type { GeoAlarm } from '@/types/alarm';

import { MAX_ACCEPTED_ACCURACY } from './constants';
import { isArmed, isScheduleActive } from './schedule';

export type RegionState = 'inside' | 'outside';

export interface RegionStateEntry {
  state: RegionState;
  /** Geometry signature; when the alarm is moved/resized the old state is void. */
  sig: string;
  /** When the state was last observed (ms). */
  at: number;
}

export type RegionStates = Record<string, RegionStateEntry>;
/** alarmId → epoch ms until which the alarm is snoozed. */
export type Snoozes = Record<string, number>;

export interface Fix {
  latitude: number;
  longitude: number;
  accuracy: number | null;
  /** Ground speed in m/s when the source reports it. */
  speed?: number | null;
}

export interface FireDecision {
  alarm: GeoAlarm;
}

export interface EvaluateInput {
  alarms: GeoAlarm[];
  states: RegionStates;
  snoozes: Snoozes;
  now: number;
  cooldownMinutes: number;
}

export interface EvaluateResult {
  fire: FireDecision[];
  states: RegionStates;
  snoozes: Snoozes;
  /** Snoozes that ended early because the user left the target state (cancel their reminder). */
  cancelledSnoozes: string[];
  changed: boolean;
}

export const alarmSignature = (a: GeoAlarm) =>
  `${a.latitude.toFixed(6)},${a.longitude.toFixed(6)},${a.radius},${a.triggerOn}`;

const targetState = (a: GeoAlarm): RegionState => (a.triggerOn === 'enter' ? 'inside' : 'outside');

/**
 * Classify a fix against one alarm with accuracy-aware hysteresis.
 * Returns null inside the dead band, meaning "keep whatever we knew".
 *
 * - inside  when distance ≤ radius + min(accuracy, 50) · 0.3
 * - outside when distance > radius + max(25, accuracy · 0.5)
 *   (the accuracy term keeps a wobbly 150 m fix from faking an exit+re-entry)
 */
export function classifyFix(alarm: GeoAlarm, fix: Fix): RegionState | null {
  const acc = fix.accuracy ?? 50;
  const d = distanceMeters(fix, alarm);
  if (d <= alarm.radius + Math.min(acc, 50) * 0.3) return 'inside';
  if (d > alarm.radius + Math.max(25, Math.min(acc, MAX_ACCEPTED_ACCURACY) * 0.5)) return 'outside';
  return null;
}

/**
 * Core state machine. `observe` returns the newly observed state for an alarm
 * (or null when this observation says nothing about it).
 *
 * An alarm fires only on a real transition from a *known* opposite state:
 * creating an 'enter' alarm while already inside records "inside" and waits
 * until the user leaves and comes back.
 */
export function evaluate(
  input: EvaluateInput,
  observe: (alarm: GeoAlarm) => RegionState | null,
  trustUnknownPrev: (alarm: GeoAlarm) => boolean = () => false,
): EvaluateResult {
  const { alarms, states, snoozes, now, cooldownMinutes } = input;
  const cooldownMs = Math.max(0, cooldownMinutes) * 60_000;
  const nextStates: RegionStates = {};
  const nextSnoozes: Snoozes = {};
  const fire: FireDecision[] = [];
  const cancelledSnoozes: string[] = [];

  for (const alarm of alarms) {
    const snoozeUntil = snoozes[alarm.id];
    // Disabled alarms are not evaluated (their state is dropped so re-enabling
    // starts fresh) — except a snoozed one-shot alarm, which must still re-ring.
    if (!alarm.enabled && snoozeUntil === undefined) continue;

    const sig = alarmSignature(alarm);
    const prevEntry = states[alarm.id];
    const prev = prevEntry && prevEntry.sig === sig ? prevEntry.state : undefined;
    const observed = observe(alarm);
    const next = observed ?? prev;
    if (next) nextStates[alarm.id] = { state: next, sig, at: observed ? now : (prevEntry?.at ?? now) };

    const target = targetState(alarm);

    if (snoozeUntil !== undefined && now < snoozeUntil) {
      if (observed !== null && next !== target) {
        // Left the place while snoozed → the snooze (and its reminder) is moot.
        cancelledSnoozes.push(alarm.id);
      } else {
        // Suppressed. The re-ring itself is the scheduled reminder notification.
        nextSnoozes[alarm.id] = snoozeUntil;
      }
      continue;
    }
    // (an expired snooze is simply dropped: its reminder has already been delivered)

    if (!alarm.enabled) continue;
    if (!isScheduleActive(alarm, new Date(now))) continue;
    const knownPrev = prev !== undefined || trustUnknownPrev(alarm);
    const isTransition = observed !== null && knownPrev && prev !== target && next === target;
    if (!isTransition) continue;
    if (alarm.lastTriggeredAt !== undefined && now - alarm.lastTriggeredAt < cooldownMs) continue;
    fire.push({ alarm });
  }

  // Snoozes of deleted alarms are dropped implicitly (never copied into nextSnoozes).
  const changed =
    fire.length > 0 ||
    cancelledSnoozes.length > 0 ||
    !sameStates(states, nextStates) ||
    Object.keys(snoozes).length !== Object.keys(nextSnoozes).length;

  return { fire, states: nextStates, snoozes: nextSnoozes, cancelledSnoozes, changed };
}

/** Evaluate a GPS fix. Fixes with accuracy worse than 200 m are ignored. */
export function evaluateFix(input: EvaluateInput, fix: Fix): EvaluateResult {
  if (fix.accuracy !== null && fix.accuracy > MAX_ACCEPTED_ACCURACY) {
    return {
      fire: [],
      states: input.states,
      snoozes: input.snoozes,
      cancelledSnoozes: [],
      changed: false,
    };
  }
  return evaluate(input, (a) => classifyFix(a, fix));
}

/** Evaluate an OS geofence event (an explicit enter/exit for one region). */
export function evaluateRegionEvent(
  input: EvaluateInput,
  alarmId: string,
  state: RegionState,
): EvaluateResult {
  // An OS exit event can only happen after being inside, so it is trusted even
  // when we never saw an "inside" fix (alarm created while inside, app asleep).
  return evaluate(
    input,
    (a) => (a.id === alarmId ? state : null),
    (a) => a.id === alarmId && a.triggerOn === 'exit',
  );
}

/** Distance (m) from a point to the nearest edge of any enabled alarm. */
export function nearestEdgeDistance(alarms: GeoAlarm[], at: Fix): number {
  let best = Infinity;
  const now = new Date();
  for (const a of alarms) {
    if (!isArmed(a, now)) continue;
    best = Math.min(best, Math.abs(distanceMeters(at, a) - a.radius));
  }
  return best;
}

function sameStates(a: RegionStates, b: RegionStates): boolean {
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  for (const k of ka) {
    const x = a[k];
    const y = b[k];
    if (!y || x.state !== y.state || x.sig !== y.sig) return false;
  }
  return true;
}
