import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Linking, Platform, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/app-text';
import { GaelLogo } from '@/components/ui/brand-mark';
import { Switch } from '@/components/ui/cartoon-switch';
import { GlassHeader, LargeTitle, SCREEN_MARGIN, useLargeHeader } from '@/components/ui/glass-header';
import { IconButton } from '@/components/ui/icon-button';
import { ListRow, ListSection } from '@/components/ui/list';
import { Segmented } from '@/components/ui/segmented';
import { Slider } from '@/components/ui/slider';
import {
  getTone,
  openBatterySettings,
  openDndSettings,
  requestPermissions,
  useEngineStatus,
} from '@/engine';
import { isExpoGo } from '@/lib/env';
import { useBatteryOptimized } from '@/lib/use-battery-optimized';
import { useSettings, type ThemeMode } from '@/store/settings';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

const THEMES: readonly { label: string; value: ThemeMode }[] = [
  { label: 'Auto', value: 'system' },
  { label: 'Claro', value: 'light' },
  { label: 'Oscuro', value: 'dark' },
];

const RADII = [
  { label: '100 m', value: 100 },
  { label: '250 m', value: 250 },
  { label: '500 m', value: 500 },
  { label: '1 km', value: 1000 },
] as const;

const COOLDOWNS = [
  { label: '5 min', value: 5 },
  { label: '10 min', value: 10 },
  { label: '30 min', value: 30 },
] as const;

const PERMISSION_LABEL = {
  granted: 'Siempre',
  'foreground-only': 'Al usar la app',
  denied: 'Desactivada',
  undetermined: 'Sin decidir',
} as const;

export default function SettingsScreen() {
  const { colors, dark } = useTheme();
  const insets = useSafeAreaInsets();
  const { scrollY, onScroll, contentTop } = useLargeHeader();
  const s = useSettings();
  const { permission } = useEngineStatus();
  const batteryRestricted = useBatteryOptimized();
  const android = Platform.OS === 'android';

  const version = Constants.expoConfig?.version ?? '1.0.0';

  const fixLocation = async () => {
    if (permission === 'undetermined') {
      const res = await requestPermissions();
      if (!res.foreground) Linking.openSettings();
      return;
    }
    Linking.openSettings();
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.paper }]}>
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingTop: contentTop, paddingBottom: insets.bottom + space.xxl }}
        showsVerticalScrollIndicator={false}>
        <LargeTitle scrollY={scrollY} title="Ajustes" />

        <View style={styles.content}>
          <ListSection header="Apariencia">
            <ListRow icon={dark ? 'moon' : 'sun'} title="Tema">
              <Segmented
                options={THEMES}
                value={s.themeMode ?? 'system'}
                onChange={(v) => s.set({ themeMode: v })}
                accessibilityLabel="Tema de la aplicación"
              />
            </ListRow>
          </ListSection>

          <ListSection
            header="Permisos"
            footer={
              permission !== 'granted'
                ? 'Elige «Siempre» para despertarte aunque la pantalla esté bloqueada.'
                : undefined
            }>
            <ListRow
              icon="location"
              title="Ubicación"
              value={PERMISSION_LABEL[permission]}
              onPress={fixLocation}
              external
            />
            <ListRow
              icon="bellIdle"
              title="Notificaciones"
              onPress={() => Linking.openSettings()}
              external
            />
          </ListSection>

          <ListSection header="Funcionamiento en segundo plano">
            {android && batteryRestricted === true ? (
              <ListRow
                icon="bolt"
                title="Quitar restricción de batería"
                onPress={() => {
                  openBatterySettings().catch(() => {});
                }}
                external
              />
            ) : null}
            {android && batteryRestricted === false ? (
              <ListRow icon="check" title="Batería" value="Sin restricciones" />
            ) : null}
            <ListRow
              icon="bellOff"
              title="Sonar en silencio y No molestar"
              trailing={
                <Switch
                  value={s.overrideSilent}
                  onValueChange={(v) => s.set({ overrideSilent: v })}
                  accessibilityLabel="Sonar en silencio y No molestar"
                />
              }
            />
            {android && s.overrideSilent ? (
              <ListRow
                icon="shield"
                title="Permitir en No molestar"
                onPress={() => {
                  openDndSettings().catch(() => {});
                }}
                external
              />
            ) : null}
            <ListRow
              icon="route"
              title="Progreso en pantalla de bloqueo"
              trailing={
                <Switch
                  value={s.liveProgress}
                  onValueChange={(v) => s.set({ liveProgress: v })}
                  accessibilityLabel="Progreso en pantalla de bloqueo"
                />
              }
            />
          </ListSection>

          <ListSection header="Sonido y respuesta">
            <ListRow
              icon="bell"
              title="Sonido"
              value={getTone(s.tone).name}
              onPress={() => router.push('/sounds')}
            />
            <ListRow icon="volume" title="Volumen de alarma" value={`${Math.round(s.volume * 100)} %`}>
              <Slider
                value={s.volume}
                onChange={(v) => s.set({ volume: v })}
                accessibilityLabel="Volumen de la alarma"
              />
            </ListRow>
            <ListRow
              icon="vibration"
              title="Respuesta háptica"
              trailing={
                <Switch
                  value={s.hapticsEnabled}
                  onValueChange={(v) => s.set({ hapticsEnabled: v })}
                  accessibilityLabel="Respuesta háptica"
                />
              }
            />
          </ListSection>

          <ListSection header="Destinos">
            <ListRow icon="radius" title="Radio inicial">
              <Segmented
                options={RADII}
                value={s.defaultRadius}
                onChange={(v) => s.set({ defaultRadius: v })}
                accessibilityLabel="Radio inicial"
              />
            </ListRow>
            <ListRow icon="timer" title="Pausa entre avisos">
              <Segmented
                options={COOLDOWNS}
                value={s.cooldownMinutes}
                onChange={(v) => s.set({ cooldownMinutes: v })}
                accessibilityLabel="Pausa entre avisos"
              />
            </ListRow>
            <ListRow
              icon="sun"
              title="Mantener pantalla activa"
              trailing={
                <Switch
                  value={s.keepAwake}
                  onValueChange={(v) => s.set({ keepAwake: v })}
                  accessibilityLabel="Mantener pantalla activa"
                />
              }
            />
            <ListRow
              icon="history"
              title="Historial de llegadas"
              onPress={() => router.push('/history')}
            />
            <ListRow
              icon="info"
              title="Cómo funciona"
              onPress={() => router.push('/onboarding?replay=1')}
            />
          </ListSection>

          {/* Editorial brand signature footer */}
          <View style={styles.brandFooter}>
            <GaelLogo size="sm" markVariant="badge" showSlogan center />
            <AppText variant="caption" color={colors.inkMuted} center>
              {isExpoGo ? `Versión ${version} · Expo Go` : `Versión ${version}`}
            </AppText>
          </View>
        </View>
      </Animated.ScrollView>

      <GlassHeader
        scrollY={scrollY}
        title="Ajustes"
        left={
          <IconButton
            icon="back"
            variant="plain"
            accessibilityLabel="Volver"
            onPress={() => router.back()}
          />
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: SCREEN_MARGIN, gap: space.xl + 4 },
  brandFooter: {
    alignItems: 'center',
    paddingTop: space.md,
    paddingBottom: space.lg,
    gap: space.xs,
  },
});
