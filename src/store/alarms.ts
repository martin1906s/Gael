import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { uid } from '@/lib/env';
import type { GeoAlarm, HistoryEntry, NewGeoAlarm } from '@/types/alarm';

export const ALARMS_STORAGE_KEY = 'avisame.alarms.v1';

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
  clearHistory: () => void;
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
                  triggerCount: a.triggerCount + 1,
                  enabled: a.oneShot ? false : a.enabled,
                }
              : a,
          ),
          history: [
            { id: uid(), alarmId: id, alarmName: alarm.name, emoji: alarm.emoji, at: now, ...at },
            ...get().history,
          ].slice(0, 100),
        });
      },
      setRinging: (id) => set({ ringingId: id }),
      clearHistory: () => set({ history: [] }),
    }),
    {
      name: ALARMS_STORAGE_KEY,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ alarms: s.alarms, history: s.history }),
      onRehydrateStorage: () => () => useAlarms.setState({ hydrated: true }),
    },
  ),
);
