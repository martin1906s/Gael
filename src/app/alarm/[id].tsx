import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Extrapolation,
  FadeIn,
  FadeInDown,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/empty-state';
import { GaelMap } from '@/components/map/gael-map';
import { showModal } from '@/components/ui/action-modal';
import { AppText } from '@/components/ui/app-text';
import { Switch } from '@/components/ui/cartoon-switch';
import { SCREEN_MARGIN } from '@/components/ui/glass-header';
import { Icon } from '@/components/ui/icon';
import { IconButton } from '@/components/ui/icon-button';
import { IconTile } from '@/components/ui/icon-tile';
import { PressableScale } from '@/components/ui/pressable-scale';
import { useHaptics } from '@/components/ui/use-haptics';
import { previewAlarm, useEngineStatus } from '@/engine';
import { deltaForRadius, distanceMeters, formatDistance } from '@/lib/geo';
import { formatSchedule } from '@/lib/schedule-format';
import { shareAlarm } from '@/lib/share';
import { relativeTime } from '@/lib/time';
import { useAlarms } from '@/store/alarms';
import { fonts, hairline, radius, space, springs } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

const HERO = 310;
const NEAR_KM = 30;

export default function AlarmDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors, dark } = useTheme();
  const insets = useSafeAreaInsets();
  const haptics = useHaptics();
  const reduced = useReducedMotion();
  const alarm = useAlarms((s) => s.alarms.find((a) => a.id === id));
  const toggle = useAlarms((s) => s.toggle);
  const remove = useAlarms((s) => s.remove);
  const { location } = useEngineStatus();
  const [testing, setTesting] = useState(false);
  const [satellite, setSatellite] = useState(false);

  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.set(e.contentOffset.y);
  });

  const heroStyle = useAnimatedStyle(() => {
    const y = scrollY.get();
    return {
      transform: [
        { translateY: y < 0 ? y / 2 : y * 0.42 },
        { scale: interpolate(y, [-200, 0], [1.38, 1], Extrapolation.CLAMP) },
      ],
    };
  });

  if (!alarm) {
    return (
      <View style={[styles.root, styles.missing, { backgroundColor: colors.paper }]}>
        <EmptyState
          icon="locationOff"
          title="Este destino ya no existe"
          action={{ title: 'Volver', icon: 'back', onPress: () => router.back() }}
        />
      </View>
    );
  }

  const tint = colors[alarm.color];
  const soft = colors[`${alarm.color}Soft`];
  const distance = location ? distanceMeters(location, alarm) : null;
  const inside = distance !== null && distance <= alarm.radius;
  const near = distance !== null && distance - alarm.radius < NEAR_KM * 1000;

  const confirmDelete = () => {
    haptics.warning();
    showModal({
      icon: 'trash',
      tone: 'danger',
      title: '¿Eliminar destino?',
      description: `«${alarm.name}» se eliminará y dejará de vigilarte.`,
      actions: [
        { label: 'Cancelar', variant: 'cancel' },
        {
          label: 'Eliminar',
          variant: 'destructive',
          icon: 'trash',
          onPress: () => {
            router.back();
            remove(alarm.id);
          },
        },
      ],
    });
  };

  const test = async () => {
    setTesting(true);
    try {
      await previewAlarm(alarm.id);
    } catch (e) {
      showModal({
        icon: 'info',
        tone: 'warning',
        title: 'No se pudo probar',
        description: e instanceof Error ? e.message : 'Inténtalo de nuevo en un momento.',
        actions: [{ label: 'Entendido', variant: 'primary' }],
      });
    } finally {
      setTesting(false);
    }
  };

  const enter = (i: number) =>
    reduced
      ? FadeIn.duration(200)
      : FadeInDown.springify()
          .damping(springs.gentle.damping)
          .stiffness(springs.gentle.stiffness)
          .delay(50 + i * 35);

  // Distance only earns a column when it is useful (near or inside).
  const thirdStat =
    near && distance !== null
      ? { label: 'DISTANCIA', value: inside ? 'En destino' : formatDistance(distance - alarm.radius), accent: inside }
      : null;

  return (
    <View style={[styles.root, { backgroundColor: colors.paper }]}>
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingBottom: insets.bottom + space.xxl }}
        showsVerticalScrollIndicator={false}>
        {/* Full-bleed parallax map stage */}
        <Animated.View
          style={[styles.hero, { height: HERO + insets.top }, heroStyle]}
          pointerEvents="none">
          <GaelMap
            initialRegion={{
              latitude: alarm.latitude,
              longitude: alarm.longitude,
              ...deltaForRadius(alarm.radius, alarm.latitude),
            }}
            interactive={false}
            satellite={satellite}
            showsUserLocation={!!location}
            userLocation={location}
            padding={{ top: insets.top, bottom: radius.xl }}
            attributionInset={{ bottom: radius.xl + 2 }}
            circles={[
              {
                id: alarm.id,
                center: alarm,
                radius: alarm.radius,
                color: tint,
                strokeWidth: 1.75,
                strokeOpacity: satellite ? 0.92 : 0.72,
                fillOpacity: satellite ? 0.2 : dark ? 0.16 : 0.1,
              },
            ]}
            markers={[
              {
                id: alarm.id,
                coordinate: alarm,
                color: tint,
                icon: alarm.icon,
                size: 34,
                dimmed: !alarm.enabled,
                accessibilityLabel: alarm.name,
              },
            ]}
          />
        </Animated.View>

        {/* Continuous open sheet — zero nested card boxes */}
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.paper,
              borderTopColor: dark ? colors.line : 'transparent',
            },
          ]}>
          {/* Header + inline Active Switch */}
          <Animated.View entering={enter(0)} style={styles.head}>
            <IconTile
              icon={alarm.icon}
              color={alarm.enabled ? tint : colors.inkMuted}
              background={alarm.enabled ? soft : colors.fill}
              size={48}
              iconSize={23}
            />
            <View style={styles.headText}>
              <AppText variant="title" numberOfLines={2}>
                {alarm.name}
              </AppText>
              {alarm.address ? (
                <AppText variant="caption" color={colors.inkSoft} numberOfLines={2}>
                  {alarm.address}
                </AppText>
              ) : null}
            </View>
            <Switch
              value={alarm.enabled}
              onValueChange={(v) => toggle(alarm.id, v)}
              accessibilityLabel="Destino activo"
            />
          </Animated.View>

          {/* Architectural 3-column telemetry strip separated only by hairlines */}
          <Animated.View
            entering={enter(1)}
            style={[styles.telemetry, { borderColor: colors.line }]}>
            <View style={styles.stat}>
              <AppText variant="overline" color={colors.inkMuted}>
                RADIO
              </AppText>
              <AppText variant="headline" tabular>
                {formatDistance(alarm.radius)}
              </AppText>
            </View>

            <View style={[styles.vSep, { backgroundColor: colors.line }]} />

            <View style={styles.stat}>
              <AppText variant="overline" color={colors.inkMuted}>
                AVISO
              </AppText>
              <AppText variant="headline">
                {alarm.triggerOn === 'enter' ? 'Al llegar' : 'Al salir'}
              </AppText>
            </View>

            {thirdStat ? (
              <>
                <View style={[styles.vSep, { backgroundColor: colors.line }]} />
                <View style={styles.stat}>
                  <AppText variant="overline" color={colors.inkMuted}>
                    {thirdStat.label}
                  </AppText>
                  <AppText variant="headline" tabular color={thirdStat.accent ? colors.accent : colors.ink}>
                    {thirdStat.value}
                  </AppText>
                </View>
              </>
            ) : null}
          </Animated.View>

          {/* Optional secondary details as open hairline rows (only when applicable) */}
          {alarm.oneShot || alarm.speak || alarm.schedule || alarm.lastTriggeredAt ? (
            <Animated.View entering={enter(2)} style={styles.detailsList}>
              {alarm.schedule ? (
                <OpenDetailRow label="Horario" value={formatSchedule(alarm.schedule)} />
              ) : null}
              {alarm.oneShot ? (
                <OpenDetailRow label="Frecuencia" value="Solo una vez" />
              ) : null}
              {alarm.speak ? (
                <OpenDetailRow label="Voz" value="Anunciar al llegar" />
              ) : null}
              {alarm.lastTriggeredAt ? (
                <OpenDetailRow
                  label="Última activación"
                  value={relativeTime(alarm.lastTriggeredAt)}
                />
              ) : null}
            </Animated.View>
          ) : null}

          {/* Editorial Note without a box */}
          {alarm.note ? (
            <Animated.View entering={enter(3)} style={styles.noteWrap}>
              <View style={[styles.noteAccent, { backgroundColor: tint }]} />
              <View style={styles.noteBody}>
                <AppText variant="overline" color={colors.inkMuted}>
                  NOTA
                </AppText>
                <AppText variant="body" color={colors.ink}>
                  {alarm.note}
                </AppText>
              </View>
            </Animated.View>
          ) : null}

          {/* Clean inline actions */}
          <Animated.View entering={enter(4)} style={styles.actions}>
            <View style={styles.actionRow}>
              <PressableScale
                onPress={() => router.push({ pathname: '/create', params: { id: alarm.id } })}
                haptic="light"
                accessibilityRole="button"
                accessibilityLabel="Editar destino"
                style={[styles.actionBtn, { backgroundColor: colors.ink }]}>
                <Icon name="edit" size={17} color={colors.paper} strokeWidth={2.1} />
                <AppText variant="callout" color={colors.paper} style={styles.semibold}>
                  Editar
                </AppText>
              </PressableScale>

              <PressableScale
                onPress={test}
                disabled={testing}
                haptic="light"
                accessibilityRole="button"
                accessibilityLabel="Probar alarma"
                style={[styles.actionBtn, { backgroundColor: colors.fill }]}>
                {testing ? (
                  <ActivityIndicator size="small" color={colors.ink} />
                ) : (
                  <>
                    <Icon name="play" size={17} color={colors.ink} strokeWidth={2.1} />
                    <AppText variant="callout" color={colors.ink} style={styles.semibold}>
                      Probar sonido
                    </AppText>
                  </>
                )}
              </PressableScale>
            </View>

            <View style={styles.plainRow}>
              <Pressable
                onPress={() => {
                  shareAlarm(alarm).catch(() => {});
                }}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Compartir destino"
                style={({ pressed }) => [styles.deletePlain, pressed && { opacity: 0.55 }]}>
                <Icon name="share" size={16} color={colors.inkSoft} strokeWidth={2} />
                <AppText variant="callout" color={colors.inkSoft} style={styles.semibold}>
                  Compartir
                </AppText>
              </Pressable>
              <Pressable
                onPress={confirmDelete}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Eliminar destino"
                style={({ pressed }) => [styles.deletePlain, pressed && { opacity: 0.55 }]}>
                <Icon name="trash" size={16} color={colors.danger} strokeWidth={2} />
                <AppText variant="callout" color={colors.danger} style={styles.semibold}>
                  Eliminar destino
                </AppText>
              </Pressable>
            </View>
          </Animated.View>
        </View>
      </Animated.ScrollView>

      {/* Floating translucent map chrome */}
      <View style={[styles.topChrome, { top: insets.top + space.sm }]} pointerEvents="box-none">
        <IconButton
          icon="back"
          variant="blur"
          accessibilityLabel="Volver"
          onPress={() => router.back()}
        />
        <IconButton
          icon="layers"
          variant="blur"
          iconColor={satellite ? colors.accent : undefined}
          accessibilityLabel={satellite ? 'Mapa estándar' : 'Vista satélite'}
          onPress={() => setSatellite((s) => !s)}
        />
      </View>
    </View>
  );
}

function OpenDetailRow({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.detailRow, { borderBottomColor: colors.line }]}>
      <AppText variant="body" color={colors.inkSoft}>
        {label}
      </AppText>
      <AppText variant="body" tabular color={colors.ink}>
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  missing: { justifyContent: 'center' },
  hero: { width: '100%', overflow: 'hidden' },
  sheet: {
    marginTop: -radius.xl,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderTopWidth: hairline,
    borderCurve: 'continuous',
    paddingHorizontal: SCREEN_MARGIN,
    paddingTop: space.xl,
    gap: space.xl,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md + 2,
  },
  headText: { flex: 1, gap: 3 },
  telemetry: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: space.lg,
    borderTopWidth: hairline,
    borderBottomWidth: hairline,
  },
  stat: { flex: 1, gap: 4 },
  vSep: { width: hairline, alignSelf: 'stretch', marginHorizontal: space.md },
  detailsList: { marginTop: -space.sm },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    borderBottomWidth: hairline,
  },
  noteWrap: {
    flexDirection: 'row',
    gap: space.md,
    paddingVertical: space.xs,
  },
  noteAccent: { width: 2.5, borderRadius: 2 },
  noteBody: { flex: 1, gap: 4 },
  actions: { gap: space.lg, paddingTop: space.xs },
  actionRow: { flexDirection: 'row', gap: space.md },
  actionBtn: {
    flex: 1,
    height: 48,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  semibold: { fontFamily: fonts.semibold },
  plainRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: space.xl,
  },
  deletePlain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: space.sm,
  },
  topChrome: {
    position: 'absolute',
    left: SCREEN_MARGIN,
    right: SCREEN_MARGIN,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
});
