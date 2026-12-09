import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { uid } from '@/lib/env';
import { emojiToIcon, isAlarmIcon, type AlarmIcon } from '@/theme/alarm-icons';
import type { GeoAlarm, HistoryEntry, NewGeoAlarm } from '@/types/alarm';

export const ALARMS_STORAGE_KEY = 'avisame.alarms.v1';
export const ALARMS_STORAGE_VERSION = 2;

interface AlarmsState {
  alarms: GeoAlarm[];
  history: HistoryEntry[];
  /** Id of the alarm currently ringing (drives the full-screen ringing UI). */
  ringingId: string | null;
  hydrated: boolean;

  add: (a: NewGeoAlarm) => GeoAlarm;
  update: (id: string, patch: Partial<GeoAlarm>) => void;
  remove: (id: string) => void;
  toggle: (id: string, enabled?: boolean) => void;
  /** Called by the engine when an alarm fires. */
  markTriggered: (id: string, at: { latitude: number; longitude: number }) => void;
  setRinging: (id: string | null) => void;
  /** Marks one alarm as the widget favorite (null clears it); at most one at a time. */
  setFavorite: (id: string | null) => void;
  clearHistory: () => void;
}

/** v1 stored an `emoji` string; v2 stores an `icon` key. */
const toIcon = (o: { icon?: unknown; emoji?: unknown }): AlarmIcon =>
  isAlarmIcon(o.icon) ? o.icon : (emojiToIcon[String(o.emoji ?? '')] ?? 'pin');

/** Upgrades a persisted alarms state of any older version (also used by the engine's headless reader). */
export function migrateAlarmsState(state: unknown): { alarms: GeoAlarm[]; history: HistoryEntry[] } {
  const s = (state ?? {}) as { alarms?: Record<string, unknown>[]; history?: Record<string, unknown>[] };
  const alarms = (s.alarms ?? []).map((a) => {
    const { emoji: _e, ...rest } = a;
    return { ...rest, icon: toIcon(a) } as unknown as GeoAlarm;
  });
  const history = (s.history ?? []).map((h) => {
    const { emoji: _e, ...rest } = h;
    return { ...rest, icon: toIcon(h) } as unknown as HistoryEntry;
  });
  return { alarms, history };
}

export const useAlarms = create<AlarmsState>()(
  persist(
    (set, get) => ({
      alarms: [],
      history: [],
      ringingId: null,
      hydrated: false,

      add: (a) => {
        const alarm: GeoAlarm = { ...a, id: uid(), createdAt: Date.now(), triggerCount: 0 };
        set({ alarms: [alarm, ...get().alarms] });
        return alarm;
      },
      update: (id, patch) =>
        set({ alarms: get().alarms.map((a) => (a.id === id ? { ...a, ...patch } : a)) }),
      remove: (id) => set({ alarms: get().alarms.filter((a) => a.id !== id) }),
      toggle: (id, enabled) =>
        set({
          alarms: get().alarms.map((a) =>
            a.id === id ? { ...a, enabled: enabled ?? !a.enabled } : a,
          ),
        }),
      markTriggered: (id, at) => {
        const alarm = get().alarms.find((a) => a.id === id);
        if (!alarm) return;
        const now = Date.now();
        set({
          alarms: get().alarms.map((a) =>
            a.id === id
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
              alarmId: id,
              alarmName: alarm.name,
              icon: alarm.icon,
              color: alarm.color,
              at: now,
              ...at,
            },
            ...get().history,
          ].slice(0, 100),
        });
      },
      setRinging: (id) => set({ ringingId: id }),
      setFavorite: (id) =>
        set({
          alarms: get().alarms.map((a) => (!!a.favorite === (a.id === id) ? a : { ...a, favorite: a.id === id })),
        }),
      clearHistory: () => set({ history: [] }),
    }),
    {
      name: ALARMS_STORAGE_KEY,
      version: ALARMS_STORAGE_VERSION,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ alarms: s.alarms, history: s.history }),
      migrate: (persisted) => migrateAlarmsState(persisted) as unknown as AlarmsState,
      onRehydrateStorage: () => () => useAlarms.setState({ hydrated: true }),
    },
  ),
);
