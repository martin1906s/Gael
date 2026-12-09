/**
 * Last-resort crash capture for release builds.
 *
 * In a release APK an uncaught JS error kills the app with the system's
 * "app has stopped" dialog and no message. This module (imported first by
 * `index.js`) records the error before the default handler runs, so the next
 * launch can show what happened instead of failing silently.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

export const LAST_CRASH_KEY = 'gael.lastCrash.v1';

export interface CrashReport {
  message: string;
  stack?: string;
  fatal: boolean;
  at: number;
}

type GlobalHandler = (error: unknown, isFatal?: boolean) => void;
interface ErrorUtilsLike {
  getGlobalHandler: () => GlobalHandler;
  setGlobalHandler: (h: GlobalHandler) => void;
}

const toReport = (error: unknown, fatal: boolean): CrashReport => {
  const e = error instanceof Error ? error : new Error(String(error));
  return { message: e.message || e.name, stack: e.stack?.slice(0, 2000), fatal, at: Date.now() };
};

export function saveCrash(error: unknown, fatal: boolean): Promise<void> {
  return AsyncStorage.setItem(LAST_CRASH_KEY, JSON.stringify(toReport(error, fatal))).catch(() => {});
}

/** Read and clear the crash recorded by a previous run (null if none). */
export async function takeLastCrash(): Promise<CrashReport | null> {
  try {
    const raw = await AsyncStorage.getItem(LAST_CRASH_KEY);
    if (!raw) return null;
    await AsyncStorage.removeItem(LAST_CRASH_KEY);
    return JSON.parse(raw) as CrashReport;
  } catch {
    return null;
  }
}

const errorUtils = (globalThis as { ErrorUtils?: ErrorUtilsLike }).ErrorUtils;
if (errorUtils && !__DEV__) {
  const previous = errorUtils.getGlobalHandler();
  errorUtils.setGlobalHandler((error, isFatal) => {
    // Persist first, then let React Native's default handler run (it terminates on fatal errors).
    const done = saveCrash(error, !!isFatal);
    const timeout = new Promise<void>((r) => setTimeout(r, 400));
    Promise.race([done, timeout]).finally(() => previous(error, isFatal));
  });
}
