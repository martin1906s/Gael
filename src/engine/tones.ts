/**
 * Alarm tones — single source of truth for ids, names, files and assets.
 * The WAVs are original compositions synthesized by `scripts/gen-sounds.mjs`.
 * Filenames must stay [a-z0-9_] (Android raw resource names).
 */
export type ToneId =
  | 'amanecer'
  | 'cristal'
  | 'faro'
  | 'brisa'
  | 'orbita'
  | 'pulso'
  | 'horizonte'
  | 'latido';

export interface Tone {
  id: ToneId;
  name: string;
  /** One short line (≤ 30 chars). */
  description: string;
  /** Bundled asset for expo-audio. */
  asset: number;
  /** Filename registered with expo-notifications (notification/channel sound). */
  filename: `tone_${ToneId}.wav`;
}

export const DEFAULT_TONE: ToneId = 'amanecer';

export const TONES: readonly Tone[] = [
  {
    id: 'amanecer',
    name: 'Amanecer',
    description: 'Campanas que ascienden',
    asset: require('../../assets/sounds/tone_amanecer.wav') as number,
    filename: 'tone_amanecer.wav',
  },
  {
    id: 'cristal',
    name: 'Cristal',
    description: 'Destellos de celesta',
    asset: require('../../assets/sounds/tone_cristal.wav') as number,
    filename: 'tone_cristal.wav',
  },
  {
    id: 'faro',
    name: 'Faro',
    description: 'Dos pulsos con eco',
    asset: require('../../assets/sounds/tone_faro.wav') as number,
    filename: 'tone_faro.wav',
  },
  {
    id: 'brisa',
    name: 'Brisa',
    description: 'Marimba suave y ligera',
    asset: require('../../assets/sounds/tone_brisa.wav') as number,
    filename: 'tone_brisa.wav',
  },
  {
    id: 'orbita',
    name: 'Órbita',
    description: 'Cuerdas pulsadas en ciclo',
    asset: require('../../assets/sounds/tone_orbita.wav') as number,
    filename: 'tone_orbita.wav',
  },
  {
    id: 'pulso',
    name: 'Pulso',
    description: 'Intenso, para sueño profundo',
    asset: require('../../assets/sounds/tone_pulso.wav') as number,
    filename: 'tone_pulso.wav',
  },
  {
    id: 'horizonte',
    name: 'Horizonte',
    description: 'Atmósfera amplia y campanas',
    asset: require('../../assets/sounds/tone_horizonte.wav') as number,
    filename: 'tone_horizonte.wav',
  },
  {
    id: 'latido',
    name: 'Latido',
    description: 'Pulso mínimo y discreto',
    asset: require('../../assets/sounds/tone_latido.wav') as number,
    filename: 'tone_latido.wav',
  },
];

const BY_ID = new Map(TONES.map((t) => [t.id, t]));

export const isToneId = (v: unknown): v is ToneId => typeof v === 'string' && BY_ID.has(v as ToneId);

/** Tone metadata; unknown/missing ids fall back to the default tone. */
export function getTone(id: ToneId | string | undefined | null): Tone {
  return (id && BY_ID.get(id as ToneId)) || BY_ID.get(DEFAULT_TONE)!;
}

/** The tone an alarm actually rings with: its own, or the global one. */
export const resolveTone = (alarmTone: ToneId | undefined, globalTone: ToneId | undefined) =>
  getTone(alarmTone ?? globalTone);

/**
 * Android channel for a tone (channel sounds are immutable once created).
 * `override` picks the family that rings through silent / Do Not Disturb.
 */
export const toneChannelId = (id: ToneId, override = true) =>
  override ? `alarm_v2_${id}` : `alarm_soft_${id}`;

/** Pre-v2 per-tone channel id. */
export const legacyToneChannelId = (id: ToneId) => `alarm_${id}`;
