import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  FadeIn,
  FadeInDown,
  FadeOut,
  LinearTransition,
  interpolate,
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { AppText } from '@/components/ui/app-text';
import { Switch } from '@/components/ui/cartoon-switch';
import { SCREEN_MARGIN } from '@/components/ui/glass-header';
import { Icon } from '@/components/ui/icon';
import { IconTile } from '@/components/ui/icon-tile';
import { useHaptics } from '@/components/ui/use-haptics';
import { distanceMeters, formatDistance } from '@/lib/geo';
import { formatSchedule } from '@/lib/schedule-format';
import { useTheme } from '@/theme/use-theme';
import { hairline, springs } from '@/theme/tokens';
import type { GeoAlarm } from '@/types/alarm';

const STAGGER_MS = 35;
const STAGGER_CAP = 6;
const DELETE_AT = 92;
const TILE = 40;
const GAP = 14;
export const ALARM_ROW_INSET = SCREEN_MARGIN + TILE + GAP;
/** Beyond this the distance stops being useful; show the place instead. */
const NEAR_KM = 30;

export interface AlarmCardProps {
  alarm: GeoAlarm;
  index: number;
  isLast?: boolean;
  location: { latitude: number; longitude: number } | null;
  onPress: () => void;
  onLongPress?: () => void;
  onToggle: (enabled: boolean) => void;
  onDelete: () => void;
}

/**
 * Open architectural destination row (no boxed card wrapper):
 * sits directly on the canvas with an inset hairline divider, live tabular distance,
 * swipe-to-delete reveal, and tactile press highlight.
 */
export function AlarmCard({
  alarm,
  index,
  isLast = false,
  location,
  onPress,
  onLongPress,
  onToggle,
  onDelete,
}: AlarmCardProps) {
  const { colors, dark } = useTheme();
  const haptics = useHaptics();
  const reduced = useReducedMotion();
  const { width } = useWindowDimensions();
  const tint = colors[alarm.color];
  const soft = colors[`${alarm.color}Soft`];

  const x = useSharedValue(0);
  const armed = useSharedValue(false);

  const tickArm = () => haptics.light();

  useAnimatedReaction(
    () => x.get() < -DELETE_AT,
    (now, prev) => {
      if (prev !== null && now !== prev) {
        armed.set(now);
        scheduleOnRN(tickArm);
      }
    },
  );

  const pan = usePanGesture({
    activeOffsetX: [-12, 12],
    failOffsetY: [-10, 10],
    onUpdate: (e) => {
      'worklet';
      const t = e.translationX;
      x.set(t < 0 ? t : (t * 24) / (24 + t));
    },
    onDeactivate: (e) => {
      'worklet';
      const flick = e.velocityX < -800;
      if (x.get() < -DELETE_AT || flick) {
        x.set(
          withTiming(-width - 40, { duration: 220 }, (done) => {
            if (done) scheduleOnRN(onDelete);
          }),
        );
      } else {
        x.set(withSpring(0, { duration: 380, dampingRatio: 0.88, velocity: e.velocityX }));
      }
    },
  });

  const rowStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  const actionStyle = useAnimatedStyle(() => ({
    opacity: interpolate(-x.get(), [0, 20], [0, 1], Extrapolation.CLAMP),
  }));
  const glyphStyle = useAnimatedStyle(() => {
    const p = interpolate(-x.get(), [20, DELETE_AT], [0, 1], Extrapolation.CLAMP);
    return {
      opacity: p,
      transform: [{ scale: withSpring(armed.get() ? 1.08 : 0.88 + p * 0.12, springs.snappy) }],
    };
  });

  const d = location ? distanceMeters(location, alarm) : null;
  const inside = alarm.enabled && d !== null && d <= alarm.radius;

  let secondary: string;
  let secondaryTone = colors.inkMuted;
  if (!alarm.enabled) {
    secondary = `En pausa · ${formatDistance(alarm.radius)}`;
  } else if (inside) {
    secondary = 'En destino';
    secondaryTone = colors.accent;
  } else if (d !== null && d - alarm.radius < NEAR_KM * 1000) {
    secondary = `A ${formatDistance(d - alarm.radius)} · ${alarm.triggerOn === 'enter' ? 'al llegar' : 'al salir'}`;
    secondaryTone = colors.inkSoft;
  } else {
    secondary =
      (alarm.schedule ? formatSchedule(alarm.schedule) : '') ||
      alarm.address?.split(',')[0]?.trim() ||
      `${alarm.triggerOn === 'enter' ? 'Al llegar' : 'Al salir'} · ${formatDistance(alarm.radius)}`;
  }

  const order = Math.min(index, STAGGER_CAP);

  return (
    <Animated.View
      entering={
        reduced
          ? FadeIn.duration(180)
          : FadeInDown.springify()
              .damping(springs.gentle.damping)
              .stiffness(springs.gentle.stiffness)
              .delay(order * STAGGER_MS)
      }
      exiting={FadeOut.duration(150)}
      layout={LinearTransition.springify()
        .damping(springs.gentle.damping)
        .stiffness(springs.gentle.stiffness)}>
      {/* Destructive action revealed underneath */}
      <Animated.View
        pointerEvents="none"
        style={[styles.action, { backgroundColor: colors.danger }, actionStyle]}>
        <Animated.View style={[styles.actionGlyph, glyphStyle]}>
          <Icon name="trash" size={20} color="#FFFFFF" />
          <AppText variant="caption" color="#FFFFFF">
            Eliminar
          </AppText>
        </Animated.View>
      </Animated.View>

      <GestureDetector gesture={pan}>
        <Animated.View style={[{ backgroundColor: colors.paper }, rowStyle]}>
          <Pressable
            onPress={onPress}
            onLongPress={onLongPress}
            delayLongPress={320}
            accessibilityRole="button"
            accessibilityLabel={`${alarm.name}. ${secondary}`}
            accessibilityHint="Toca para ver detalles, mantén pulsado para acciones rápidas o desliza para eliminar"
            accessibilityActions={[{ name: 'delete', label: 'Eliminar' }]}
            onAccessibilityAction={(e) => {
              if (e.nativeEvent.actionName === 'delete') onDelete();
            }}
            style={({ pressed }) => [
              styles.face,
              pressed && {
                backgroundColor: dark ? 'rgba(255,255,255,0.045)' : 'rgba(9,9,13,0.035)',
              },
            ]}>
            <IconTile
              icon={alarm.icon}
              color={alarm.enabled ? tint : colors.inkMuted}
              background={alarm.enabled ? soft : colors.fill}
              size={TILE}
              iconSize={20}
            />

            <View style={styles.body}>
              <AppText
                variant="headline"
                color={alarm.enabled ? colors.ink : colors.inkMuted}
                numberOfLines={1}>
                {alarm.name}
              </AppText>
              <View style={styles.metaRow}>
                {inside ? (
                  <View style={[styles.liveDot, { backgroundColor: colors.accent }]} />
                ) : null}
                <AppText variant="caption" tabular color={secondaryTone} numberOfLines={1}>
                  {secondary}
                </AppText>
              </View>
            </View>

            <Switch
              value={alarm.enabled}
              onValueChange={onToggle}
              accessibilityLabel={`Activar ${alarm.name}`}
            />
          </Pressable>

          {!isLast ? (
            <View
              style={[
                styles.divider,
                { marginLeft: ALARM_ROW_INSET, backgroundColor: colors.line },
              ]}
            />
          ) : null}
        </Animated.View>
      </GestureDetector>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  action: {
    ...StyleSheet.absoluteFill,
    alignItems: 'flex-end',
    justifyContent: 'center',
    paddingRight: SCREEN_MARGIN + 4,
  },
  actionGlyph: { alignItems: 'center', gap: 2 },
  face: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: GAP,
    paddingHorizontal: SCREEN_MARGIN,
    paddingVertical: 14,
  },
  body: { flex: 1, gap: 2 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  liveDot: { width: 6, height: 6, borderRadius: 3 },
  divider: { height: hairline },
});
