import type { ToneId } from '@/engine/tones';
import type { AlarmIcon } from '@/theme/alarm-icons';
import type { AlarmColor } from '@/theme/tokens';

export type TriggerOn = 'enter' | 'exit';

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
