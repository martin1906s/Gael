/**
 * Keeps location monitoring in sync with the enabled alarms and permissions.
 *
 * - FOREGROUND: watchPositionAsync, accuracy adapted to how close the user is
 *   to the nearest alarm edge. Always used while the app runs (the only mode in
 *   Expo Go).
 * - BACKGROUND (dev/production builds with "always" permission): OS geofences
 *   for the nearest 20 alarms + a battery-friendly location-updates task with an
 *   Android foreground service, as a robust fallback for missed region events.
 */
import * as BackgroundTask from 'expo-background-task';
import * as Location from 'expo-location';
import { LocationActivityType } from 'expo-location';
import * as Notifications from 'expo-notifications';
import { IosAuthorizationStatus } from 'expo-notifications';
import { AppState } from 'react-native';

import { distanceMeters } from '@/lib/geo';
import { useAlarms } from '@/store/alarms';
import { palette } from '@/theme/tokens';
import type { GeoAlarm } from '@/types/alarm';

import {
  GEOFENCE_TASK,
  LOCATION_TASK,
  MAX_GEOFENCES,
  NEAR_BAND_METERS,
  REARM_INTERVAL_MINUTES,
  REARM_TASK,
} from './constants';
import { nearestEdgeDistance } from './evaluate';
import { clearProgress, processFix } from './process';
import { isArmed } from './schedule';
import { setEngineLocation, useEngineStore, type EngineMode, type PermissionState } from './status';
import { backgroundSupported } from './support';

// ── Permissions ──────────────────────────────────────────────────────────────

export async function getPermissionState(): Promise<PermissionState> {
  const fg = await Location.getForegroundPermissionsAsync();
  if (fg.status !== 'granted') return fg.status === 'undetermined' ? 'undetermined' : 'denied';
  if (!backgroundSupported) return 'foreground-only';
  const bg = await Location.getBackgroundPermissionsAsync();
  return bg.status === 'granted' ? 'granted' : 'foreground-only';
}

export async function requestPermissions(): Promise<{
  foreground: boolean;
  background: boolean;
  notifications: boolean;
}> {
  const fg = await Location.requestForegroundPermissionsAsync();
  const foreground = fg.status === 'granted';

  const notif = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowSound: true, allowBadge: false },
  });
  const notifications =
    notif.granted || notif.ios?.status === IosAuthorizationStatus.PROVISIONAL;

  let background = false;
  if (foreground && backgroundSupported) {
    // iOS/Android only offer "always" after "while using" has been granted.
    const bg = await Location.requestBackgroundPermissionsAsync().catch(() => null);
    background = bg?.status === 'granted';
  }

  await syncMonitoring();
  return { foreground, background, notifications };
}

// ── Foreground watcher ───────────────────────────────────────────────────────

type Band = 'near' | 'far';
let fgSub: Location.LocationSubscription | null = null;
let fgBand: Band | null = null;

const enabledAlarms = () => useAlarms.getState().alarms.filter((a) => a.enabled);
const armedAlarms = () => {
  const now = new Date();
  return useAlarms.getState().alarms.filter((a) => isArmed(a, now));
};
const armedSignature = () =>
  armedAlarms()
    .map((a) => a.id)
    .join(',');

/** Schedule windows open and close with the clock: resync when the armed set changes. */
let lastArmedSig = '';
let windowTimer: ReturnType<typeof setInterval> | null = null;

function checkArmedChange() {
  if (armedSignature() !== lastArmedSig) scheduleSync(0);
}

function setWindowWatch(on: boolean) {
  if (on && !windowTimer) windowTimer = setInterval(checkArmedChange, 60_000);
  else if (!on && windowTimer) {
    clearInterval(windowTimer);
    windowTimer = null;
  }
}

function bandFor(alarms: GeoAlarm[]): Band {
  const loc = useEngineStore.getState().location;
  if (!loc) return 'near'; // unknown position → be precise until we know better
  return nearestEdgeDistance(alarms, loc) < NEAR_BAND_METERS ? 'near' : 'far';
}

async function onForegroundFix(l: Location.LocationObject) {
  setEngineLocation(
    {
      latitude: l.coords.latitude,
      longitude: l.coords.longitude,
      accuracy: l.coords.accuracy,
      heading: l.coords.heading,
    },
    l.timestamp,
  );
  await processFix(l.coords);
  checkArmedChange();
  // Distance band changed → resubscribe with the right accuracy.
  const alarms = armedAlarms();
  if (fgSub && alarms.length && bandFor(alarms) !== fgBand) scheduleSync();
  // Many alarms → keep the 20 monitored geofences the nearest ones (re-pick every ~1 km).
  if (
    useEngineStore.getState().mode === 'background' &&
    alarms.length > MAX_GEOFENCES &&
    (!pickedFrom || distanceMeters(pickedFrom, l.coords) > 1000)
  ) {
    scheduleSync();
  }
}

async function startForegroundWatch(band: Band) {
  if (fgSub && fgBand === band) return;
  stopForegroundWatch();
  fgBand = band;
  fgSub = await Location.watchPositionAsync(
    band === 'near'
      ? { accuracy: Location.Accuracy.High, distanceInterval: 10, timeInterval: 5_000 }
      : { accuracy: Location.Accuracy.Balanced, distanceInterval: 50, timeInterval: 15_000 },
    (l) => {
      onForegroundFix(l).catch((e) => console.warn('[engine] fix', e));
    },
    (reason) => console.warn('[engine] watchPosition', reason),
  );
}

function stopForegroundWatch() {
  fgSub?.remove();
  fgSub = null;
  fgBand = null;
}

// ── Background (geofences + location updates) ───────────────────────────────

let geofenceSig: string | null = null;
let updatesSig: string | null = null;
/** Where the user was when the monitored regions were last chosen. */
let pickedFrom: { latitude: number; longitude: number } | null = null;

/** The ≤20 alarms nearest to the user (iOS region-monitoring limit). */
function pickRegions(alarms: GeoAlarm[]): Location.LocationRegion[] {
  const loc = useEngineStore.getState().location;
  pickedFrom = loc;
  const sorted = loc
    ? [...alarms].sort((a, b) => distanceMeters(loc, a) - distanceMeters(loc, b))
    : alarms;
  return sorted.slice(0, MAX_GEOFENCES).map((a) => ({
    identifier: a.id,
    latitude: a.latitude,
    longitude: a.longitude,
    radius: a.radius,
    notifyOnEnter: a.triggerOn === 'enter',
    notifyOnExit: a.triggerOn === 'exit',
  }));
}

async function startBackground(alarms: GeoAlarm[]) {
  const regions = pickRegions(alarms);
  const gSig = JSON.stringify(regions);
  if (gSig !== geofenceSig || !(await Location.hasStartedGeofencingAsync(GEOFENCE_TASK))) {
    await Location.startGeofencingAsync(GEOFENCE_TASK, regions);
    geofenceSig = gSig;
  }

  const n = alarms.length;
  const uSig = String(n);
  if (uSig !== updatesSig || !(await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK))) {
    await Location.startLocationUpdatesAsync(LOCATION_TASK, {
      // GPS-grade fixes: "Balanced" is ~100 m on Android (cell/Wi-Fi), too coarse
      // for small radii, and Android geofences alone are slow (minutes) to fire.
      accuracy: Location.Accuracy.High,
      distanceInterval: 20,
      timeInterval: 10_000, // Android
      activityType: LocationActivityType.OtherNavigation,
      pausesUpdatesAutomatically: false,
      showsBackgroundLocationIndicator: false,
      foregroundService: {
        notificationTitle: `Gael vigila ${n} ${n === 1 ? 'destino' : 'destinos'}`,
        notificationBody: 'Tu destino te despierta. Toca para abrir.',
        notificationColor: palette.sky,
        killServiceOnDestroy: false,
      },
    });
    updatesSig = uSig;
  }
}

async function stopBackground() {
  geofenceSig = null;
  updatesSig = null;
  if (!backgroundSupported) return;
  // Without background permission nothing can be running, and the "has started"
  // checks throw ERR_LOCATION_BACKGROUND_UNAUTHORIZED on Android.
  try {
    const bg = await Location.getBackgroundPermissionsAsync();
    if (!bg.granted) return;
  } catch {
    return;
  }
  try {
    if (await Location.hasStartedGeofencingAsync(GEOFENCE_TASK)) await Location.stopGeofencingAsync(GEOFENCE_TASK);
  } catch (e) {
    console.warn('[engine] stop geofencing', e);
  }
  try {
    if (await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK))
      await Location.stopLocationUpdatesAsync(LOCATION_TASK);
  } catch (e) {
    console.warn('[engine] stop updates', e);
  }
}

// ── Periodic re-arm (survives reboots and OS kills) ─────────────────────────

let rearmOn: boolean | null = null;

async function setRearm(on: boolean) {
  if (!backgroundSupported || rearmOn === on) return;
  try {
    if (on) await BackgroundTask.registerTaskAsync(REARM_TASK, { minimumInterval: REARM_INTERVAL_MINUTES });
    else await BackgroundTask.unregisterTaskAsync(REARM_TASK);
    rearmOn = on;
  } catch (e) {
    console.warn('[engine] rearm task', e);
  }
}

async function ensureHydrated() {
  if (!useAlarms.persist.hasHydrated()) await useAlarms.persist.rehydrate();
}

// ── Sync ─────────────────────────────────────────────────────────────────────

let syncing: Promise<void> = Promise.resolve();
let syncTimer: ReturnType<typeof setTimeout> | null = null;

/** Debounced sync (store changes often come in bursts). */
export function scheduleSync(delay = 250) {
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    syncTimer = null;
    syncMonitoring().catch((e) => console.warn('[engine] sync', e));
  }, delay);
}

/** Bring monitoring in line with alarms + permissions. Calls never overlap. */
export function syncMonitoring(): Promise<void> {
  const run = syncing.then(doSync, doSync);
  syncing = run.catch(() => {});
  return run;
}

/**
 * Re-sync monitoring with the current store. Safe to call from a headless JS
 * context (widget handlers, background tasks): no React, no UI.
 */
export async function syncNow(): Promise<void> {
  await ensureHydrated().catch((e) => console.warn('[engine] hydrate', e));
  await syncMonitoring();
}

async function doSync() {
  await ensureHydrated().catch(() => {});
  const permission = await getPermissionState().catch((): PermissionState => 'denied');
  const alarms = armedAlarms();
  lastArmedSig = armedSignature();
  const enabled = enabledAlarms();
  setWindowWatch(enabled.some((a) => a.schedule));
  await setRearm(enabled.length > 0 && permission === 'granted' && backgroundSupported);
  let mode: EngineMode = 'off';

  if (alarms.length > 0 && (permission === 'granted' || permission === 'foreground-only')) {
    try {
      // A headless launch must not open a foreground watcher of its own.
      if (fgSub || AppState.currentState === 'active') await startForegroundWatch(bandFor(alarms));
      if (fgSub) mode = 'foreground';
    } catch (e) {
      console.warn('[engine] foreground watch', e);
    }
    if (permission === 'granted' && backgroundSupported) {
      try {
        await startBackground(alarms);
        mode = 'background';
      } catch (e) {
        console.warn('[engine] background start', e);
        await stopBackground();
      }
    } else {
      await stopBackground();
    }
  } else {
    await stopBackground();
    await clearProgress().catch(() => {});
    // Nothing armed: still follow the user on the map while the app is on screen.
    if (AppState.currentState === 'active' && permission !== 'denied' && permission !== 'undetermined') {
      await startForegroundWatch('far').catch((e) => console.warn('[engine] foreground watch', e));
    } else {
      stopForegroundWatch();
    }
  }

  useEngineStore.setState({ permission, mode });

  // Seed inside/outside state for newly added alarms from a recent fix, so a
  // stationary user doesn't have to move before the engine knows where they are.
  const { location, locationAt } = useEngineStore.getState();
  if (mode !== 'off' && location && locationAt && Date.now() - locationAt < 2 * 60_000) {
    await processFix(location);
  }
}

// ── One-off fix (for UI before monitoring has produced one) ─────────────────

let oneOff: Promise<void> | null = null;

export function requestOneOffFix(): Promise<void> {
  oneOff ??= (async () => {
    try {
      const perm = await Location.getForegroundPermissionsAsync();
      if (perm.status !== 'granted') return;
      const set = (l: Location.LocationObject) =>
        setEngineLocation(
          {
            latitude: l.coords.latitude,
            longitude: l.coords.longitude,
            accuracy: l.coords.accuracy,
            heading: l.coords.heading,
          },
          l.timestamp,
        );
      const last = await Location.getLastKnownPositionAsync({ maxAge: 5 * 60_000 });
      if (last && !useEngineStore.getState().location) set(last);
      const fresh = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      // Don't overwrite a newer fix from the watcher.
      const at = useEngineStore.getState().locationAt;
      if (!at || fresh.timestamp >= at) set(fresh);
    } catch (e) {
      console.warn('[engine] one-off fix', e);
    } finally {
      oneOff = null;
    }
  })();
  return oneOff;
}
