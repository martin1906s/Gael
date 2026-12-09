import { useKeepAwake } from 'expo-keep-awake';
import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AlarmCard } from '@/components/alarm-card';
import { EmptyState } from '@/components/empty-state';
import { FAB_HEIGHT, Fab } from '@/components/fab';
import { HomeMap } from '@/components/home-map';
import { RadarCard } from '@/components/radar-card';
import { showModal } from '@/components/ui/action-modal';
import { AppText } from '@/components/ui/app-text';
import { GaelLogo } from '@/components/ui/brand-mark';
import { GlassHeader, SCREEN_MARGIN, useLargeHeader } from '@/components/ui/glass-header';
import { IconButton } from '@/components/ui/icon-button';
import { useHaptics } from '@/components/ui/use-haptics';
import { UndoToast } from '@/components/undo-toast';
import { previewAlarm, useEngineStatus } from '@/engine';
import { formatDistance } from '@/lib/geo';
import { useAlarms } from '@/store/alarms';
import { useSettings } from '@/store/settings';
import { BRAND, hairline, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';
import type { GeoAlarm } from '@/types/alarm';

const EMPTY_ART = {
  light: require('../../assets/images/illustrations/empty.png'),
  dark: require('../../assets/images/illustrations/empty-dark.png'),
} as const;

function KeepAwake() {
  useKeepAwake('avisame-home');
  return null;
}

export default function HomeScreen() {
  const { colors, dark } = useTheme();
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

  const brandHeroStyle = useAnimatedStyle(() => {
    const y = scrollY.get();
    return {
      opacity: interpolate(y, [0, 44], [1, 0], Extrapolation.CLAMP),
      transform: [{ scale: interpolate(y, [-120, 0], [1.06, 1], Extrapolation.CLAMP) }],
    };
  });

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

  const openQuickActions = (alarm: GeoAlarm) => {
    haptics.medium();
    const place = alarm.address?.split(',')[0]?.trim();
    showModal({
      layout: 'sheet',
      icon: alarm.icon,
      customColor: colors[alarm.color],
      customSoft: colors[`${alarm.color}Soft`],
      title: alarm.name,
      description: [
        place,
        `${alarm.triggerOn === 'enter' ? 'Al llegar' : 'Al salir'} · ${formatDistance(alarm.radius)}`,
      ]
        .filter(Boolean)
        .join(' · '),
      actions: [
        {
          label: 'Editar destino',
          icon: 'edit',
          variant: 'row',
          onPress: () => router.push({ pathname: '/create', params: { id: alarm.id } }),
        },
        {
          label: alarm.enabled ? 'Pausar destino' : 'Activar destino',
          icon: alarm.enabled ? 'pause' : 'bell',
          variant: 'row',
          onPress: () => toggle(alarm.id, !alarm.enabled),
        },
        {
          label: 'Probar alarma',
          icon: 'play',
          variant: 'row',
          onPress: () => {
            previewAlarm(alarm.id).catch(() => {});
          },
        },
        {
          label: 'Eliminar destino',
          icon: 'trash',
          variant: 'destructive',
          onPress: () => handleDelete(alarm),
        },
        { label: 'Cancelar', variant: 'cancel' },
      ],
    });
  };

  const statusLine = !hasAlarms
    ? BRAND.slogan
    : activeCount > 0
      ? `${activeCount} ${activeCount === 1 ? 'destino activo' : 'destinos activos'} · ${BRAND.slogan}`
      : 'Destinos en pausa';

  return (
    <View style={[styles.root, { backgroundColor: colors.paper }]}>
      {keepAwake && activeCount > 0 ? <KeepAwake /> : null}

      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={{
          paddingTop: contentTop,
          paddingBottom: fabBottom + FAB_HEIGHT + space.xxl,
        }}
        showsVerticalScrollIndicator={false}>
        {/* Brand header: Sculptural Isotipo Jewel + Gael wordmark + live status/slogan */}
        <Animated.View style={[styles.brandHeader, brandHeroStyle]}>
          <GaelLogo size="md" markVariant="badge" subtitle={statusLine} />
        </Animated.View>

        <RadarCard alarms={alarms} />

        {hasAlarms ? (
          <>
            {/* Edge-to-edge panoramic map stage — zero card frame */}
            <HomeMap
              alarms={alarms}
              location={location}
              onPressMap={openCreate}
              onSelectAlarm={(a) =>
                router.push({ pathname: '/alarm/[id]', params: { id: a.id } })
              }
            />

            {/* Open editorial list header */}
            <View style={styles.sectionHead}>
              <AppText variant="overline" color={colors.inkMuted}>
                DESTINOS
              </AppText>
            </View>
            <View style={[styles.hairline, { backgroundColor: colors.line }]} />

            {/* Card-free open rows with inset hairline dividers */}
            <View>
              {alarms.map((a, i) => (
                <AlarmCard
                  key={a.id}
                  alarm={a}
                  index={i}
                  isLast={i === alarms.length - 1}
                  location={location}
                  onPress={() => router.push({ pathname: '/alarm/[id]', params: { id: a.id } })}
                  onLongPress={() => openQuickActions(a)}
                  onToggle={(enabled) => toggle(a.id, enabled)}
                  onDelete={() => handleDelete(a)}
                />
              ))}
            </View>
            <View style={[styles.hairline, { backgroundColor: colors.line }]} />
          </>
        ) : (
          <View style={styles.emptyWrap}>
            <EmptyState
              icon="pin"
              illustration={dark ? EMPTY_ART.dark : EMPTY_ART.light}
              title="Marca tu próximo destino"
              body="Duerme, lee o desconecta. Gael te avisa justo antes de llegar."
            />
          </View>
        )}
      </Animated.ScrollView>

      <GlassHeader
        scrollY={scrollY}
        title={BRAND.name}
        showBrandMark
        right={
          <>
            <IconButton
              icon="history"
              variant="plain"
              accessibilityLabel="Historial"
              onPress={() => router.push('/history')}
            />
            <IconButton
              icon="settings"
              variant="plain"
              accessibilityLabel="Ajustes"
              onPress={() => router.push('/settings')}
            />
          </>
        }
      />

      <Fab onPress={openCreate} bottom={fabBottom} />

      {undo ? (
        <UndoToast
          key={undo.alarm.id}
          message={`«${undo.alarm.name}» eliminado`}
          onUndo={handleUndo}
          bottom={fabBottom + FAB_HEIGHT + space.md}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  brandHeader: {
    paddingHorizontal: SCREEN_MARGIN,
    paddingTop: space.xs,
    paddingBottom: space.lg,
    transformOrigin: 'left center',
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SCREEN_MARGIN,
    paddingTop: space.xl,
    paddingBottom: space.sm,
  },
  hairline: { height: hairline },
  emptyWrap: { paddingTop: space.xl },
});
