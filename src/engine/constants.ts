/** Task names registered with expo-task-manager (must be stable across releases). */
export const GEOFENCE_TASK = 'avisame.geofence';
export const LOCATION_TASK = 'avisame.location-updates';
/** Periodic WorkManager/BGTask job that re-arms monitoring after reboots or OS kills. */
export const REARM_TASK = 'avisame.rearm';
export const REARM_INTERVAL_MINUTES = 15;

/** AsyncStorage keys owned by the engine. */
export const REGION_STATES_KEY = 'avisame.engine.regions.v1';
export const SNOOZES_KEY = 'avisame.engine.snoozes.v1';
/** Same key the settings store persists under (read directly by background tasks). */
export const SETTINGS_STORAGE_KEY = 'avisame.settings.v1';

/** Android notification channel used for alarm notifications (v2: alarm audio usage, DND bypass). */
export const ALARM_CHANNEL_ID = 'alarm_v2';
/** Pre-v2 channels, deleted at startup (channel settings are immutable). */
export const LEGACY_ALARM_CHANNEL_ID = 'alarm';
export const APPROACH_CHANNEL_ID = 'approach';
/** Silent max-importance channel: the app plays the looping tone itself. */
export const RINGING_CHANNEL_ID = 'ringing_v1';
/** Notification category with the "Detener" action. */
export const ALARM_CATEGORY_ID = 'gael-alarm';
export const STOP_ACTION_ID = 'stop';
export const PROGRESS_CHANNEL_ID = 'progress';
export const PROGRESS_NOTIFICATION_ID = 'gael-progress';

/** Fixes worse than this (meters) are ignored entirely. */
export const MAX_ACCEPTED_ACCURACY = 200;
/** Ringing stops by itself after this long. */
export const RING_TIMEOUT_MS = 2 * 60 * 1000;
/** iOS can monitor at most 20 regions per app. */
export const MAX_GEOFENCES = 20;
/** Below this distance to the nearest alarm edge, foreground tracking goes high-accuracy. */
export const NEAR_BAND_METERS = 1500;

export const notificationId = (alarmId: string) => `alarm-${alarmId}`;
export const approachNotificationId = (alarmId: string) => `approach-${alarmId}`;
