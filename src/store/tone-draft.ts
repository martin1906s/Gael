import { create } from 'zustand';

import type { ToneId } from '@/engine/tones';

/**
 * Hand-off between the alarm editor and the Sonidos screen: the editor seeds
 * `{ alarmId, tone }` before opening `/sounds?alarmId=…`, the screen writes the
 * pick back here, and the editor copies it into its unsaved draft (so
 * cancelling the editor also discards the tone change). Not persisted.
 */
interface ToneDraftState {
  /** Editor key: the alarm id, or 'new' while creating. Null when idle. */
  alarmId: string | null;
  /** undefined = use the global tone. */
  tone: ToneId | undefined;
}

export const useToneDraft = create<ToneDraftState>()(() => ({ alarmId: null, tone: undefined }));
