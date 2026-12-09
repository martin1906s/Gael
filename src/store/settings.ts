import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { DEFAULT_TONE, type ToneId } from '@/engine/tones';

export type ThemeMode = 'system' | 'light' | 'dark';

interface SettingsState {
  onboarded: boolean;
  /** Visual appearance preference: follow OS, force light, or force dark. */
  themeMode: ThemeMode;
  /** Default radius for new alarms, meters. */
  defaultRadius: number;
  /** Alarm volume 0–1. */
  volume: number;
  /** Global alarm tone (alarms may override it). */
  tone: ToneId;
  hapticsEnabled: boolean;
  /** Keep screen awake on Home while alarms are armed (useful in Expo Go). */
  keepAwake: boolean;
  /** Minutes before the same alarm may ring again. */
  cooldownMinutes: number;
  /** Ring through silent mode / Do Not Disturb (alarm audio stream + DND-bypass channel). */
  overrideSilent: boolean;
  /** Ongoing lock-screen notification with live distance while approaching. */
  liveProgress: boolean;
  set: (patch: Partial<Omit<SettingsState, 'set'>>) => void;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      onboarded: false,
      themeMode: 'system',
      defaultRadius: 300,
      volume: 1,
      tone: DEFAULT_TONE,
      hapticsEnabled: true,
      keepAwake: false,
      cooldownMinutes: 10,
      overrideSilent: true,
      liveProgress: true,
      set: (patch) => set(patch),
    }),
    { name: 'avisame.settings.v1', storage: createJSONStorage(() => AsyncStorage) },
  ),
);
