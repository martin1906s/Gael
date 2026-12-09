/**
 * The "alarm is ringing" side effects: looping sound, vibration, speech and
 * keep-awake. Only ever started while the app is in the foreground; in the
 * background the notification (and its channel sound) does the ringing.
 */
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as Notifications from 'expo-notifications';
import * as Speech from 'expo-speech';
import { Platform, Vibration } from 'react-native';

import { useAlarms } from '@/store/alarms';
import type { GeoAlarm } from '@/types/alarm';

import { RING_TIMEOUT_MS, notificationId } from './constants';
import { useEngineStore } from './status';
import { loadSettings } from './storage';
import { getTone, resolveTone, type ToneId } from './tones';

const KEEP_AWAKE_TAG = 'avisame-ringing';

const CHIME_SOUND = require('../../assets/sounds/chime.wav') as number;

/** One looping player per tone, created on first use. */
const tonePlayers = new Map<ToneId, AudioPlayer>();
let chimePlayer: AudioPlayer | null = null;
let hapticTimer: ReturnType<typeof setInterval> | null = null;
let timeoutTimer: ReturnType<typeof setTimeout> | null = null;

function tonePlayer(id: ToneId) {
  let p = tonePlayers.get(id);
  if (!p) {
    p = createAudioPlayer(getTone(id).asset);
    tonePlayers.set(id, p);
  }
  return p;
}

function chime() {
  chimePlayer ??= createAudioPlayer(CHIME_SOUND);
  return chimePlayer;
}

// ─── Tone preview (Sonidos screen) ──────────────────────────────────────────

/** One preview at a time; stops by itself after about one loop. */
const PREVIEW_MS = 6000;
let previewPlayer: AudioPlayer | null = null;
let previewTimer: ReturnType<typeof setTimeout> | null = null;

/** Play `id` once through the shared preview player (stops any previous preview). */
export function previewTone(id: ToneId, opts: { onEnd?: () => void } = {}) {
  stopPreview();
  const source = getTone(id).asset;
  try {
    if (previewPlayer) previewPlayer.replace(source);
    else previewPlayer = createAudioPlayer(source);
    previewPlayer.loop = true;
    previewPlayer.volume = 1;
    previewPlayer.play();
  } catch {
    return;
  }
  previewTimer = setTimeout(() => {
    stopPreview();
    opts.onEnd?.();
  }, PREVIEW_MS);
}

export function stopPreview() {
  if (previewTimer) clearTimeout(previewTimer);
  previewTimer = null;
  try {
    previewPlayer?.pause();
    previewPlayer?.seekTo(0).catch(() => {});
  } catch {
    // player released; nothing to stop
  }
}

/**
 * Plays in silent mode and in the background when the user allows overriding
 * silent. (expo-audio has no alarm-usage option; the notification channel carries it.)
 */
export async function applyAudioMode() {
  const { overrideSilent } = await loadSettings();
  await setAudioModeAsync({
    playsInSilentMode: overrideSilent,
    shouldPlayInBackground: true,
    interruptionMode: 'doNotMix',
  });
}

/** Phrase spoken/shown for an alarm ("Llegaste a Casa" / "Saliste de Casa"). */
export const arrivalPhrase = (a: Pick<GeoAlarm, 'name' | 'triggerOn'>) =>
  a.triggerOn === 'exit' ? `Saliste de ${a.name}` : `Llegaste a ${a.name}`;

function startVibration() {
  if (Platform.OS === 'android') {
    // [wait, vibrate, wait] repeated — a real vibrator pattern, strongest option on Android.
    Vibration.vibrate([0, 700, 500], true);
    return;
  }
  // iOS: Vibration patterns are fixed; a double heavy tap every 1.2 s feels like an alarm.
  const pulse = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
    setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {}), 160);
  };
  pulse();
  hapticTimer = setInterval(pulse, 1200);
}

/** Stop sound, vibration, speech and keep-awake — but leave ringingId alone. */
function silence() {
  try {
    for (const p of tonePlayers.values()) {
      p.pause();
      p.seekTo(0).catch(() => {});
    }
    chimePlayer?.pause();
  } catch {
    // player may be released; nothing to stop
  }
  Vibration.cancel();
  if (hapticTimer) clearInterval(hapticTimer);
  hapticTimer = null;
  if (timeoutTimer) clearTimeout(timeoutTimer);
  timeoutTimer = null;
  Speech.stop().catch(() => {});
  deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {});
}

/**
 * Start ringing `alarm` in the app: sets ringingId (which opens the ringing
 * screen) and plays the sound/vibration/speech for up to 2 minutes.
 */
export async function startRinging(alarm: GeoAlarm, opts: { preview?: boolean } = {}) {
  silence();
  stopPreview();
  const settings = await loadSettings();
  useEngineStore.setState({
    ringing: { alarmId: alarm.id, startedAt: Date.now(), preview: !!opts.preview, silenced: false },
  });
  useAlarms.getState().setRinging(alarm.id);
  await applyAudioMode().catch(() => {});

  activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => {});

  const player = alarm.loud ? tonePlayer(resolveTone(alarm.tone, settings.tone).id) : chime();
  player.loop = alarm.loud;
  player.volume = Math.max(0, Math.min(1, settings.volume));
  try {
    await player.seekTo(0);
  } catch {
    // not loaded yet — play() starts from 0 anyway
  }
  player.play();

  if (alarm.vibrate) startVibration();
  if (alarm.speak) {
    // Let the first chime land before speaking over it.
    setTimeout(() => {
      if (useEngineStore.getState().ringing?.alarmId !== alarm.id) return;
      Speech.speak([arrivalPhrase(alarm), alarm.note?.trim()].filter(Boolean).join('. '), { language: 'es-ES', rate: 0.95, pitch: 1.05 });
    }, 900);
  }

  timeoutTimer = setTimeout(() => {
    silence();
    const r = useEngineStore.getState().ringing;
    if (r && r.alarmId === alarm.id) useEngineStore.setState({ ringing: { ...r, silenced: true } });
  }, RING_TIMEOUT_MS);
}

/** Public: stop everything and close the ringing state. */
export async function stopRinging(): Promise<void> {
  silence();
  const id = useAlarms.getState().ringingId ?? useEngineStore.getState().ringing?.alarmId ?? null;
  useEngineStore.setState({ ringing: null });
  useAlarms.getState().setRinging(null);
  if (id) await Notifications.dismissNotificationAsync(notificationId(id)).catch(() => {});
}
