import { useKeepAwake } from 'expo-keep-awake';
import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AlarmCard } from '@/components/alarm-card';
import { EmptyState } from '@/components/empty-state';
import { FAB_HEIGHT, Fab } from '@/components/fab';
import { HomeMap } from '@/components/home-map';
import { RadarCard } from '@/components/radar-card';
import { GlassHeader, LargeTitle, SCREEN_MARGIN, useLargeHeader } from '@/components/ui/glass-header';
import { IconButton } from '@/components/ui/icon-button';
import { useHaptics } from '@/components/ui/use-haptics';
import { UndoToast } from '@/components/undo-toast';
import { useEngineStatus } from '@/engine';
import { useAlarms } from '@/store/alarms';
import { useSettings } from '@/store/settings';
import { useTheme } from '@/theme/use-theme';
import { space } from '@/theme/tokens';
import type { GeoAlarm } from '@/types/alarm';

function KeepAwake() {
  useKeepAwake('avisame-home');
  return null;
}

export default function HomeScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const haptics = useHaptics();
  const { scrollY, onScroll, contentTop } = useLargeHeader();

  const onboarded = useSettings((s) => s.onboarded);
  const keepAwake = useSettings((s) => s.keepAwake);
  const alarms = useAlarms((s) => s.alarms);
  const toggle = useAlarms((s) => s.toggle);
  const remove = useAlarms((s) => s.remove);
  const { location } = useEngineStatus();

  const [undo, setUndo] = useState<{ alarm: GeoAlarm; index: number } | null>(null);

  useEffect(() => {
    if (!undo) return;
    const t = setTimeout(() => setUndo(null), 4500);
    return () => clearTimeout(t);
  }, [undo]);

  if (!onboarded) return <Redirect href="/onboarding" />;

  const hasAlarms = alarms.length > 0;
  const activeCount = alarms.filter((a) => a.enabled).length;
  const fabBottom = insets.bottom + space.lg;

  const handleDelete = (alarm: GeoAlarm) => {
    const index = useAlarms.getState().alarms.findIndex((a) => a.id === alarm.id);
    haptics.medium();
    remove(alarm.id);
    setUndo({ alarm, index });
  };

  const handleUndo = () => {
    if (!undo) return;
    const { alarm, index } = undo;
    useAlarms.setState((s) => {
      if (s.alarms.some((a) => a.id === alarm.id)) return s;
      const next = [...s.alarms];
      next.splice(Math.min(Math.max(index, 0), next.length), 0, alarm);
      return { alarms: next };
    });
    haptics.success();
    setUndo(null);
  };

  const openCreate = () => router.push('/create');

  return (
    <View style={[styles.root, { backgroundColor: colors.paper }]}>
      {keepAwake && activeCount > 0 ? <KeepAwake /> : null}

      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={{ paddingTop: contentTop, paddingBottom: fabBottom + FAB_HEIGHT + space.xxl }}
        showsVerticalScrollIndicator={false}>
        <LargeTitle scrollY={scrollY} title="Avísame" />

        <View style={styles.content}>
          <RadarCard alarms={alarms} />

          {hasAlarms ? (
            <>
              <HomeMap alarms={alarms} location={location} onPress={openCreate} />
              <View style={styles.list}>
                {alarms.map((a, i) => (
                  <AlarmCard
                    key={a.id}
                    alarm={a}
                    index={i}
                    location={location}
                    onPress={() => router.push({ pathname: '/alarm/[id]', params: { id: a.id } })}
                    onToggle={(enabled) => toggle(a.id, enabled)}
                    onDelete={() => handleDelete(a)}
                  />
                ))}
              </View>
            </>
          ) : (
            <EmptyState icon="pin" title="Sin alarmas todavía" />
          )}
        </View>
      </Animated.ScrollView>

      <GlassHeader
        scrollY={scrollY}
        title="Avísame"
        right={
          <>
            <IconButton icon="history" accessibilityLabel="Historial" onPress={() => router.push('/history')} />
            <IconButton icon="settings" accessibilityLabel="Ajustes" onPress={() => router.push('/settings')} />
          </>
        }
      />

      <Fab onPress={openCreate} bottom={fabBottom} />

      {undo ? (
        <UndoToast
          key={undo.alarm.id}
          message={`«${undo.alarm.name}» eliminada`}
          onUndo={handleUndo}
          bottom={fabBottom + FAB_HEIGHT + space.md}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: SCREEN_MARGIN, gap: space.xxl },
  list: { gap: space.md },
});
