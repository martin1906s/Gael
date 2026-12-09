/** Pure early-warning ("approach") and live-progress rules. No I/O. */
import { distanceMeters, formatDistance } from '@/lib/geo';
import type { GeoAlarm, TravelMode } from '@/types/alarm';

import { MAX_ACCEPTED_ACCURACY } from './constants';
import type { Fix } from './evaluate';
import { isArmed } from './schedule';

const DEFAULT_SPEED: Record<TravelMode, number> = { walk: 1.3, bus: 6, car: 11 };
const MIN_MOVING_SPEED = 0.5;
/** The user must get this much farther than the threshold before another warning may fire. */
const RESET_FACTOR = 1.5;

export const PROGRESS_RADIUS_METERS = 10_000;

/** Meters per second used for ETA math, or null when there is nothing to base it on. */
export function effectiveSpeed(alarm: GeoAlarm, fix: Fix): number | null {
  if (fix.speed != null && fix.speed > MIN_MOVING_SPEED) return fix.speed;
  return alarm.travelMode ? DEFAULT_SPEED[alarm.travelMode] : null;
}

/** Meters to the alarm's edge (0 when inside). */
export const edgeDistance = (alarm: GeoAlarm, fix: Fix) =>
  Math.max(0, distanceMeters(fix, alarm) - alarm.radius);

export const formatEta = (minutes: number) => `Unos ${Math.max(1, Math.round(minutes))} min`;

export type ApproachDecision =
  | { action: 'fire'; body: string }
  | { action: 'reset' }
  | { action: 'none' };

export function evaluateApproach(alarm: GeoAlarm, fix: Fix, now: Date): ApproachDecision {
  const none: ApproachDecision = { action: 'none' };
  const { approach } = alarm;
  if (!approach || alarm.triggerOn !== 'enter' || !isArmed(alarm, now)) return none;
  if (fix.accuracy !== null && fix.accuracy > MAX_ACCEPTED_ACCURACY) return none;

  const edge = edgeDistance(alarm, fix);
  if (edge <= 0) return none;

  let within: boolean;
  let beyond: boolean;
  let body: string;
  if (approach.kind === 'distance') {
    within = edge <= approach.meters;
    beyond = edge > approach.meters * RESET_FACTOR;
    body = `A ${formatDistance(edge)}`;
  } else {
    const speed = effectiveSpeed(alarm, fix);
    if (speed === null) return none;
    const minutes = edge / speed / 60;
    within = minutes <= approach.minutes;
    beyond = minutes > approach.minutes * RESET_FACTOR;
    body = formatEta(minutes);
  }

  if (alarm.lastApproachAt === undefined) return within ? { action: 'fire', body } : none;
  return beyond ? { action: 'reset' } : none;
}

export interface ProgressTarget {
  alarm: GeoAlarm;
  edge: number;
  body: string;
}

/** Nearest armed 'enter' alarm within range that the user hasn't reached yet. */
export function pickProgressTarget(alarms: GeoAlarm[], fix: Fix, now: Date): ProgressTarget | null {
  let best: { alarm: GeoAlarm; edge: number } | null = null;
  for (const alarm of alarms) {
    if (alarm.triggerOn !== 'enter' || !isArmed(alarm, now)) continue;
    const edge = edgeDistance(alarm, fix);
    if (edge <= 0 || edge > PROGRESS_RADIUS_METERS) continue;
    if (!best || edge < best.edge) best = { alarm, edge };
  }
  if (!best) return null;
  const parts = [formatDistance(best.edge)];
  if (fix.speed != null && fix.speed > MIN_MOVING_SPEED) {
    parts.push(`${Math.max(1, Math.round(best.edge / fix.speed / 60))} min`);
  }
  return { ...best, body: parts.join(' · ') };
}
