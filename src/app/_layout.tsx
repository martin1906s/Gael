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
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { Platform, StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { initEngine } from '@/engine';
import { useAlarms } from '@/store/alarms';
import { useSettings } from '@/store/settings';
import { useTheme } from '@/theme/use-theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

const subscribeHydration = (cb: () => void) => useSettings.persist.onFinishHydration(cb);
const getHydrated = () => useSettings.persist.hasHydrated();

function useSettingsHydrated() {
  return useSyncExternalStore(subscribeHydration, getHydrated, getHydrated);
}

export default function RootLayout() {
  const { colors, dark } = useTheme();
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
    SplashScreen.hideAsync().catch(() => {});
    if (engineStarted.current) return;
    engineStarted.current = true;
    initEngine().catch((e) => console.warn('[avisame] initEngine failed', e));
  }, [ready]);

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.paper).catch(() => {});
  }, [colors.paper]);

  // Whenever an alarm starts ringing, bring up the full-screen ringing UI.
  const ringingId = useAlarms((s) => s.ringingId);
  const pathname = usePathname();
  useEffect(() => {
    if (ready && ringingId && pathname !== '/ringing') router.push('/ringing');
  }, [ready, ringingId, pathname]);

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
              options={{ presentation: 'fullScreenModal', gestureEnabled: false, animation: 'fade' }}
            />
            <Stack.Screen name="onboarding" options={{ animation: 'fade', gestureEnabled: false }} />
            <Stack.Screen name="settings" />
            <Stack.Screen name="history" />
            <Stack.Screen name="alarm/[id]" />
          </Stack>
          <StatusBar style="auto" />
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
