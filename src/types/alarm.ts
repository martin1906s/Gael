import type { ToneId } from '@/engine/tones';
import type { AlarmIcon } from '@/theme/alarm-icons';
import type { AlarmColor } from '@/theme/tokens';

export type TriggerOn = 'enter' | 'exit';

/** How the user travels to this place. Drives the suggested radius and the ETA math. */
export type TravelMode = 'walk' | 'bus' | 'car';

/**
 * Early warning before reaching the radius (only for triggerOn 'enter').
 * - distance: a soft chime when the user is `meters` from the edge.
 * - time: a soft chime when the estimated arrival (current speed) is ≤ `minutes`.
 */
export type Approach = { kind: 'distance'; meters: number } | { kind: 'time'; minutes: number };

/** 0 = domingo … 6 = sábado (Date#getDay). */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/**
 * Active window. The alarm only arms on `days` between startMin and endMin
 * (minutes from local midnight). endMin < startMin crosses midnight.
 * startMin === endMin means all day.
 */
export interface AlarmSchedule {
  days: Weekday[];
  startMin: number;
  endMin: number;
}

export interface GeoAlarm {
  id: string;
  name: string;
  /** Place icon key (see theme/alarm-icons). */
  icon: AlarmIcon;
  color: AlarmColor;
  latitude: number;
  longitude: number;
  /** Radius in meters (50 – 5000). */
  radius: number;
  /** Human-readable address from reverse geocoding (optional). */
  address?: string;
  /** Fire when entering (default) or leaving the area. */
  triggerOn: TriggerOn;
  enabled: boolean;
  /** If true the alarm disables itself after ringing once. */
  oneShot: boolean;
  /** Loud looping alarm (true) vs. a single notification chime (false). */
  loud: boolean;
  vibrate: boolean;
  /** Speak the alarm name aloud when it rings. */
  speak: boolean;
  /** Alarm tone; undefined = use the global tone from settings. */
  tone?: ToneId;
  note?: string;
  /** Undefined = walk-agnostic legacy alarm. */
  travelMode?: TravelMode;
  /** Undefined = no early warning. */
  approach?: Approach;
  /** Undefined = always active while enabled. */
  schedule?: AlarmSchedule;
  /** Shown on the home-screen widget. At most one alarm is favorite. */
  favorite?: boolean;
  /** When the approach chime last fired (engine bookkeeping). */
  lastApproachAt?: number;
  createdAt: number;
  lastTriggeredAt?: number;
  triggerCount: number;
}

export type NewGeoAlarm = Omit<GeoAlarm, 'id' | 'createdAt' | 'triggerCount' | 'lastTriggeredAt'>;

export interface HistoryEntry {
  id: string;
  alarmId: string;
  alarmName: string;
  icon: AlarmIcon;
  color?: AlarmColor;
  at: number;
  latitude: number;
  longitude: number;
}
