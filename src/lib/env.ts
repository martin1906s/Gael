import Constants, { ExecutionEnvironment } from 'expo-constants';

/**
 * True when running inside the Expo Go client. Expo Go cannot run
 * background location / geofencing, so the engine falls back to
 * foreground tracking (app open or recently used) there.
 */
export const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

export const uid = () =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
