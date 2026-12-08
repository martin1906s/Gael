/**
 * The "alarm is ringing" side effects: looping sound, vibration, speech and
 * keep-awake. Only ever started while the app is in the foreground; in the
 * background the notification (and its channel sound) does the ringing.
 */
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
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

const KEEP_AWAKE_TAG = 'avisame-ringing';

/* eslint-disable @typescript-eslint/no-require-imports */
const ALARM_SOUND = require('../../assets/sounds/alarm.wav') as number;
const CHIME_SOUND = require('../../assets/sounds/chime.wav') as number;
/* eslint-enable @typescript-eslint/no-require-imports */

let alarmPlayer: AudioPlayer | null = null;
let chimePlayer: AudioPlayer | null = null;
let hapticTimer: ReturnType<typeof setInterval> | null = null;
let timeoutTimer: ReturnType<typeof setTimeout> | null = null;

function players() {
  alarmPlayer ??= createAudioPlayer(ALARM_SOUND);
  chimePlayer ??= createAudioPlayer(CHIME_SOUND);
  return { alarm: alarmPlayer, chime: chimePlayer };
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
  const { alarm, chime } = players();
  try {
    alarm.pause();
    alarm.seekTo(0).catch(() => {});
    chime.pause();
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
  const settings = await loadSettings();
  useEngineStore.setState({
    ringing: { alarmId: alarm.id, startedAt: Date.now(), preview: !!opts.preview, silenced: false },
  });
  useAlarms.getState().setRinging(alarm.id);

  activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => {});

  const { alarm: loud, chime } = players();
  const player = alarm.loud ? loud : chime;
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
      Speech.speak(arrivalPhrase(alarm), { language: 'es-ES', rate: 0.95, pitch: 1.05 });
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
