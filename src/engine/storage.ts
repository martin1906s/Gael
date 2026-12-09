/**
 * Direct AsyncStorage access for code that may run without the React tree
 * (background tasks launched headless by the OS). When the zustand stores are
 * hydrated in this JS context we go through them instead, so we never clobber
 * in-memory state with a stale write.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { uid } from '@/lib/env';
import {
  ALARMS_STORAGE_KEY,
  ALARMS_STORAGE_VERSION,
  migrateAlarmsState,
  useAlarms,
} from '@/store/alarms';
import { useSettings } from '@/store/settings';
import type { GeoAlarm, HistoryEntry } from '@/types/alarm';

import { REGION_STATES_KEY, SETTINGS_STORAGE_KEY, SNOOZES_KEY } from './constants';
import type { RegionStates, Snoozes } from './evaluate';
import { DEFAULT_TONE, isToneId, type ToneId } from './tones';

/** zustand `persist` envelope. */
interface Persisted<T> {
  state: T;
  version?: number;
}
interface PersistedAlarms {
  alarms: GeoAlarm[];
  history: HistoryEntry[];
}

export interface EngineSettings {
  volume: number;
  tone: ToneId;
  cooldownMinutes: number;
  hapticsEnabled: boolean;
  overrideSilent: boolean;
  liveProgress: boolean;
}

const DEFAULT_SETTINGS: EngineSettings = {
  volume: 1,
  tone: DEFAULT_TONE,
  cooldownMinutes: 10,
  hapticsEnabled: true,
  overrideSilent: true,
  liveProgress: true,
};

async function readJSON<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

const alarmsHydrated = () => useAlarms.persist.hasHydrated();

/** Alarms from the live store when hydrated, otherwise straight from disk. */
export async function loadAlarms(): Promise<GeoAlarm[]> {
  if (alarmsHydrated()) return useAlarms.getState().alarms;
  const data = await readJSON<Persisted<PersistedAlarms>>(ALARMS_STORAGE_KEY);
  return data?.state ? migrateAlarmsState(data.state).alarms : [];
}

export async function loadSettings(): Promise<EngineSettings> {
  if (useSettings.persist.hasHydrated()) {
    const s = useSettings.getState();
    return {
      volume: s.volume,
      tone: isToneId(s.tone) ? s.tone : DEFAULT_TONE,
      cooldownMinutes: s.cooldownMinutes,
      hapticsEnabled: s.hapticsEnabled,
      overrideSilent: s.overrideSilent ?? true,
      liveProgress: s.liveProgress ?? true,
    };
  }
  const data = await readJSON<Persisted<Partial<EngineSettings>>>(SETTINGS_STORAGE_KEY);
  const merged = { ...DEFAULT_SETTINGS, ...(data?.state ?? {}) };
  return { ...merged, tone: isToneId(merged.tone) ? merged.tone : DEFAULT_TONE };
}

/**
 * Record that an alarm fired. Mirrors `useAlarms.markTriggered` exactly when
 * the store isn't loaded in this JS context (headless background launch).
 */
export async function recordTrigger(
  alarmId: string,
  at: { latitude: number; longitude: number },
): Promise<void> {
  if (alarmsHydrated()) {
    useAlarms.getState().markTriggered(alarmId, at);
    return;
  }
  const data = await readJSON<Persisted<PersistedAlarms>>(ALARMS_STORAGE_KEY);
  if (!data?.state) return;
  // Normalise older on-disk versions before writing back in the current format.
  const migrated = migrateAlarmsState(data.state);
  data.state = migrated;
  data.version = ALARMS_STORAGE_VERSION;
  const alarms = migrated.alarms;
  const alarm = alarms.find((a) => a.id === alarmId);
  if (!alarm) return;
  const now = Date.now();
  const next: Persisted<PersistedAlarms> = {
    ...data,
    state: {
      ...data.state,
      alarms: alarms.map((a) =>
        a.id === alarmId
          ? {
              ...a,
              lastTriggeredAt: now,
              lastApproachAt: undefined,
              triggerCount: a.triggerCount + 1,
              enabled: a.oneShot ? false : a.enabled,
            }
          : a,
      ),
      history: [
        {
          id: uid(),
          alarmId,
          alarmName: alarm.name,
          icon: alarm.icon,
          color: alarm.color,
          at: now,
          ...at,
        },
        ...(data.state.history ?? []),
      ].slice(0, 100),
    },
  };
  await AsyncStorage.setItem(ALARMS_STORAGE_KEY, JSON.stringify(next));
}

/** Persist (or clear, with undefined) when the early-warning chime last fired. */
export async function recordApproach(alarmId: string, at: number | undefined): Promise<void> {
  if (alarmsHydrated()) {
    useAlarms.getState().update(alarmId, { lastApproachAt: at });
    return;
  }
  const data = await readJSON<Persisted<PersistedAlarms>>(ALARMS_STORAGE_KEY);
  if (!data?.state) return;
  const migrated = migrateAlarmsState(data.state);
  const next: Persisted<PersistedAlarms> = {
    ...data,
    version: ALARMS_STORAGE_VERSION,
    state: {
      ...data.state,
      ...migrated,
      alarms: migrated.alarms.map((a) => (a.id === alarmId ? { ...a, lastApproachAt: at } : a)),
    },
  };
  await AsyncStorage.setItem(ALARMS_STORAGE_KEY, JSON.stringify(next));
}

export const loadRegionStates = async () => (await readJSON<RegionStates>(REGION_STATES_KEY)) ?? {};
export const saveRegionStates = (s: RegionStates) =>
  AsyncStorage.setItem(REGION_STATES_KEY, JSON.stringify(s));

export const loadSnoozes = async () => (await readJSON<Snoozes>(SNOOZES_KEY)) ?? {};
export const saveSnoozes = (s: Snoozes) => AsyncStorage.setItem(SNOOZES_KEY, JSON.stringify(s));
