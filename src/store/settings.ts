import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

interface SettingsState {
  onboarded: boolean;
  /** Default radius for new alarms, meters. */
  defaultRadius: number;
  /** Alarm volume 0–1. */
  volume: number;
  hapticsEnabled: boolean;
  /** Keep screen awake on Home while alarms are armed (useful in Expo Go). */
  keepAwake: boolean;
  /** Minutes before the same alarm may ring again. */
  cooldownMinutes: number;
  set: (patch: Partial<Omit<SettingsState, 'set'>>) => void;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      onboarded: false,
      defaultRadius: 300,
      volume: 1,
      hapticsEnabled: true,
      keepAwake: false,
      cooldownMinutes: 10,
      set: (patch) => set(patch),
    }),
    { name: 'avisame.settings.v1', storage: createJSONStorage(() => AsyncStorage) },
  ),
);
