import type { AlarmColor } from '@/theme/tokens';

export type TriggerOn = 'enter' | 'exit';

export interface GeoAlarm {
  id: string;
  name: string;
  emoji: string;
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
  emoji: string;
  at: number;
  latitude: number;
  longitude: number;
}
