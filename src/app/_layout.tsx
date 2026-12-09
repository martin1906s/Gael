import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/inter';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, router, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Alert, Appearance, Platform, StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppErrorScreen } from '@/components/app-error';
import { LaunchIntro, configureLaunchSplash } from '@/components/launch/launch-intro';
import { takeLastCrash } from '@/lib/crash-report';
import { ModalHost } from '@/components/ui/action-modal';
import { initEngine } from '@/engine';
import { useAlarms } from '@/store/alarms';
import { useSettings } from '@/store/settings';
import { useTheme } from '@/theme/use-theme';

SplashScreen.preventAutoHideAsync().catch(() => {});
configureLaunchSplash();

/** Render errors anywhere in the app land here instead of closing the app. */
export const ErrorBoundary = AppErrorScreen;

const subscribeHydration = (cb: () => void) => useSettings.persist.onFinishHydration(cb);
const getHydrated = () => useSettings.persist.hasHydrated();

function useSettingsHydrated() {
  return useSyncExternalStore(subscribeHydration, getHydrated, getHydrated);
}

export default function RootLayout() {
  const { colors, dark, themeMode } = useTheme();
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
  });
  const alarmsHydrated = useAlarms((s) => s.hydrated);
  const settingsHydrated = useSettingsHydrated();
  const ready = (fontsLoaded || !!fontError) && alarmsHydrated && settingsHydrated;

  // Boot the location engine exactly once, after persisted state is in memory.
  const engineStarted = useRef(false);
  useEffect(() => {
    if (!ready) return;
    if (engineStarted.current) return;
    engineStarted.current = true;
    initEngine().catch((e) => console.warn('[avisame] initEngine failed', e));
    // If the previous run crashed, say what happened (once) instead of failing silently.
    takeLastCrash().then((crash) => {
      if (crash?.fatal) {
        Alert.alert('La app se cerró la última vez', crash.message.slice(0, 300));
      }
    });
  }, [ready]);

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.paper).catch(() => {});
  }, [colors.paper]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    try {
      Appearance.setColorScheme?.(themeMode === 'system' ? 'unspecified' : themeMode);
    } catch {
      // Some sandbox runtimes disallow overriding system appearance; JS tokens still apply.
    }
  }, [themeMode]);

  // Whenever an alarm starts ringing, bring up the full-screen ringing UI.
  const ringingId = useAlarms((s) => s.ringingId);
  const pathname = usePathname();
  useEffect(() => {
    if (ready && ringingId && pathname !== '/ringing') router.push('/ringing');
  }, [ready, ringingId, pathname]);

  // Animated launch intro: decided once per cold start (after fonts + hydration).
  // Never shown over a ringing alarm; removed instantly if one starts mid-intro.
  const [intro, setIntro] = useState<'pending' | 'show' | 'done'>('pending');
  if (ready && intro === 'pending') setIntro(ringingId ? 'done' : 'show');
  const introVisible = intro === 'show' && !ringingId;

  // With the intro, the overlay releases the native splash on its first layout (no flash).
  useEffect(() => {
    if (ready && intro !== 'pending' && !introVisible) SplashScreen.hideAsync().catch(() => {});
  }, [ready, intro, introVisible]);

  if (!ready) return null;

  const base = dark ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.accent,
      background: colors.paper,
      card: colors.paper,
      text: colors.ink,
      border: colors.line,
    },
  };

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <ThemeProvider value={navTheme}>
          <LaunchIntro visible={introVisible} onDone={() => setIntro('done')}>
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: colors.paper },
              }}>
              <Stack.Screen name="index" />
              <Stack.Screen
                name="create"
                options={{
                  presentation: Platform.OS === 'ios' ? 'fullScreenModal' : 'card',
                  animation: 'slide_from_bottom',
                  gestureEnabled: false,
                }}
              />
              <Stack.Screen
                name="ringing"
                options={{
                  presentation: 'fullScreenModal',
                  gestureEnabled: false,
                  animation: 'fade',
                }}
              />
              <Stack.Screen
                name="onboarding"
                options={{ animation: 'fade', gestureEnabled: false }}
              />
              <Stack.Screen name="settings" />
              <Stack.Screen name="history" />
              <Stack.Screen name="sounds" />
              <Stack.Screen name="alarm/[id]" />
            </Stack>
          </LaunchIntro>
          <ModalHost />
          <StatusBar style={dark || introVisible ? 'light' : 'dark'} />
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
