/** Small reactive store describing what the engine is doing right now. */
import { create } from 'zustand';
import { useShallow } from 'zustand/react/shallow';

import { isExpoGo } from '@/lib/env';

export type EngineMode = 'background' | 'foreground' | 'off';
export type PermissionState = 'granted' | 'foreground-only' | 'denied' | 'undetermined';

export interface EngineLocation {
  latitude: number;
  longitude: number;
  accuracy: number | null;
  heading: number | null;
}

export interface RingingInfo {
  alarmId: string;
  startedAt: number;
  /** A test ring started from previewAlarm(). */
  preview: boolean;
  /** Sound/vibration stopped by the 2-minute timeout (screen may still be up). */
  silenced: boolean;
}

interface EngineState {
  mode: EngineMode;
  permission: PermissionState;
  isExpoGo: boolean;
  location: EngineLocation | null;
  /** Timestamp of the latest fix (ms). */
  locationAt: number | null;
  ringing: RingingInfo | null;
}

export const useEngineStore = create<EngineState>()(() => ({
  mode: 'off',
  permission: 'undetermined',
  isExpoGo,
  location: null,
  locationAt: null,
  ringing: null,
}));

export function setEngineLocation(loc: EngineLocation, at = Date.now()) {
  useEngineStore.setState({ location: loc, locationAt: at });
}

/** Public, reactive engine status. */
export function useEngineStatus() {
  return useEngineStore(
    useShallow((s) => ({
      mode: s.mode,
      permission: s.permission,
      isExpoGo: s.isExpoGo,
      location: s.location,
    })),
  );
}
