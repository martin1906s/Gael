import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Linking, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Switch } from '@/components/ui/cartoon-switch';
import { GlassHeader, LargeTitle, SCREEN_MARGIN, useLargeHeader } from '@/components/ui/glass-header';
import { IconButton } from '@/components/ui/icon-button';
import { ListRow, ListSection } from '@/components/ui/list';
import { Segmented } from '@/components/ui/segmented';
import { Slider } from '@/components/ui/slider';
import { requestPermissions, useEngineStatus } from '@/engine';
import { isExpoGo } from '@/lib/env';
import { useSettings } from '@/store/settings';
import { useTheme } from '@/theme/use-theme';
import { space } from '@/theme/tokens';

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
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { scrollY, onScroll, contentTop } = useLargeHeader();
  const s = useSettings();
  const { permission } = useEngineStatus();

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
          <ListSection
            header="Ubicación"
            footer={permission !== 'granted' ? 'Elige «Siempre» para recibir avisos con la app cerrada.' : undefined}>
            <ListRow
              icon="location"
              title="Acceso a la ubicación"
              value={PERMISSION_LABEL[permission]}
              onPress={fixLocation}
              external
            />
          </ListSection>

          <ListSection header="Notificaciones">
            <ListRow
              icon="bell"
              iconTone="coral"
              title="Notificaciones"
              onPress={() => Linking.openSettings()}
              external
            />
          </ListSection>

          <ListSection header="Sonido y vibración">
            <ListRow icon="volume" iconTone="grape" title="Volumen" value={`${Math.round(s.volume * 100)} %`}>
              <Slider value={s.volume} onChange={(v) => s.set({ volume: v })} accessibilityLabel="Volumen de la alarma" />
            </ListRow>
            <ListRow
              icon="vibration"
              iconTone="bubble"
              title="Vibración"
              trailing={
                <Switch
                  value={s.hapticsEnabled}
                  onValueChange={(v) => s.set({ hapticsEnabled: v })}
                  accessibilityLabel="Vibración"
                />
              }
            />
          </ListSection>

          <ListSection header="Alarmas">
            <ListRow icon="radius" iconTone="sky" title="Radio por defecto">
              <Segmented
                options={RADII}
                value={s.defaultRadius}
                onChange={(v) => s.set({ defaultRadius: v })}
                accessibilityLabel="Radio por defecto"
              />
            </ListRow>
            <ListRow icon="timer" iconTone="mint" title="Pausa entre avisos">
              <Segmented
                options={COOLDOWNS}
                value={s.cooldownMinutes}
                onChange={(v) => s.set({ cooldownMinutes: v })}
                accessibilityLabel="Pausa entre avisos"
              />
            </ListRow>
            <ListRow
              icon="sun"
              iconTone="sun"
              title="Pantalla siempre encendida"
              trailing={
                <Switch
                  value={s.keepAwake}
                  onValueChange={(v) => s.set({ keepAwake: v })}
                  accessibilityLabel="Pantalla siempre encendida"
                />
              }
            />
            <ListRow icon="history" iconTone="bubble" title="Historial" onPress={() => router.push('/history')} />
          </ListSection>

          <ListSection
            header="Acerca de"
            footer={isExpoGo ? 'En Expo Go solo avisa con la app abierta.' : undefined}>
            <ListRow icon="info" iconTone="neutral" title="Versión" value={isExpoGo ? `${version} · Expo Go` : version} />
          </ListSection>
        </View>
      </Animated.ScrollView>

      <GlassHeader
        scrollY={scrollY}
        title="Ajustes"
        left={<IconButton icon="back" accessibilityLabel="Volver" onPress={() => router.back()} />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: SCREEN_MARGIN, gap: space.xxl },
});
