import { StyleSheet, View, useWindowDimensions } from 'react-native';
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
import { Card } from '@/components/ui/card';
import { Switch } from '@/components/ui/cartoon-switch';
import { Icon } from '@/components/ui/icon';
import { IconTile } from '@/components/ui/icon-tile';
import { PressableScale } from '@/components/ui/pressable-scale';
import { useHaptics } from '@/components/ui/use-haptics';
import { distanceMeters, formatDistance } from '@/lib/geo';
import { useTheme } from '@/theme/use-theme';
import { radius, space, springs } from '@/theme/tokens';
import type { GeoAlarm } from '@/types/alarm';

const STAGGER_MS = 40;
const STAGGER_CAP = 6;
const DELETE_AT = 96;
const TILE = 44;
/** Beyond this the distance stops being useful; show the place instead. */
const NEAR_KM = 30;

export interface AlarmCardProps {
  alarm: GeoAlarm;
  index: number;
  location: { latitude: number; longitude: number } | null;
  onPress: () => void;
  onToggle: (enabled: boolean) => void;
  onDelete: () => void;
}

export function AlarmCard({ alarm, index, location, onPress, onToggle, onDelete }: AlarmCardProps) {
  const { colors } = useTheme();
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
      // 1:1 to the left, rubber-band resistance to the right.
      x.set(t < 0 ? t : (t * 30) / (30 + t));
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
        x.set(withSpring(0, { duration: 400, dampingRatio: 0.85, velocity: e.velocityX }));
      }
    },
  });

  const cardStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  const actionStyle = useAnimatedStyle(() => ({
    opacity: interpolate(-x.get(), [0, 24], [0, 1], Extrapolation.CLAMP),
  }));
  const glyphStyle = useAnimatedStyle(() => {
    const p = interpolate(-x.get(), [24, DELETE_AT], [0, 1], Extrapolation.CLAMP);
    return {
      opacity: p,
      transform: [{ scale: withSpring(armed.get() ? 1.1 : 0.85 + p * 0.15, springs.snappy) }],
    };
  });

  // One secondary line: live distance when it is useful, otherwise where it is.
  let secondary: string;
  let secondaryTone = colors.inkSoft;
  const d = location ? distanceMeters(location, alarm) : null;
  if (!alarm.enabled) {
    secondary = 'En pausa';
  } else if (d !== null && d <= alarm.radius) {
    secondary = 'Estás dentro';
    secondaryTone = colors.success;
  } else if (d !== null && d - alarm.radius < NEAR_KM * 1000) {
    secondary = `A ${formatDistance(d - alarm.radius)} · ${alarm.triggerOn === 'enter' ? 'al llegar' : 'al salir'}`;
  } else {
    secondary = alarm.address ?? `${alarm.triggerOn === 'enter' ? 'Al llegar' : 'Al salir'} · ${formatDistance(alarm.radius)}`;
  }

  const order = Math.min(index, STAGGER_CAP);

  return (
    <Animated.View
      entering={
        reduced
          ? FadeIn.duration(200)
          : FadeInDown.springify()
              .damping(springs.gentle.damping)
              .stiffness(springs.gentle.stiffness)
              .delay(order * STAGGER_MS)
      }
      exiting={FadeOut.duration(160)}
      layout={LinearTransition.springify().damping(springs.gentle.damping).stiffness(springs.gentle.stiffness)}>
      {/* Destructive action revealed behind the card */}
      <Animated.View pointerEvents="none" style={[styles.action, { backgroundColor: colors.danger }, actionStyle]}>
        <Animated.View style={[styles.actionGlyph, glyphStyle]}>
          <Icon name="trash" size={22} color="#FFFFFF" />
          <AppText variant="caption" color="#FFFFFF">
            Eliminar
          </AppText>
        </Animated.View>
      </Animated.View>

      <GestureDetector gesture={pan}>
        <Animated.View style={cardStyle}>
          <PressableScale
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={`${alarm.name}. ${secondary}`}
            accessibilityHint="Desliza a la izquierda para eliminar"
            accessibilityActions={[{ name: 'delete', label: 'Eliminar' }]}
            onAccessibilityAction={(e) => {
              if (e.nativeEvent.actionName === 'delete') onDelete();
            }}>
            <Card contentStyle={styles.face}>
              <IconTile
                icon={alarm.icon}
                color={alarm.enabled ? tint : colors.inkMuted}
                background={alarm.enabled ? soft : colors.fill}
                size={TILE}
                iconSize={22}
              />

              <View style={styles.body}>
                <AppText variant="headline" color={alarm.enabled ? colors.ink : colors.inkSoft} numberOfLines={1}>
                  {alarm.name}
                </AppText>
                <AppText variant="caption" tabular color={secondaryTone} numberOfLines={1}>
                  {secondary}
                </AppText>
              </View>

              <Switch value={alarm.enabled} onValueChange={onToggle} accessibilityLabel={`Activar ${alarm.name}`} />
            </Card>
          </PressableScale>
        </Animated.View>
      </GestureDetector>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  action: {
    ...StyleSheet.absoluteFill,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    alignItems: 'flex-end',
    justifyContent: 'center',
    paddingRight: space.xl,
  },
  actionGlyph: { alignItems: 'center', gap: 2 },
  face: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md + 2,
    padding: space.lg,
  },
  body: { flex: 1, gap: 2 },
});
