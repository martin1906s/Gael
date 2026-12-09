import { useEffect } from 'react';
import { Platform, Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { haptic } from './haptics';
import { AppText } from '@/components/ui/app-text';
import { formatDistance } from '@/lib/geo';
import { withAlpha } from '@/components/ringing/color';
import { fonts, hairline, palette, radius as radii, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

export const RADIUS_MIN = 50;
export const RADIUS_MAX = 5000;
const TICKS = [100, 250, 500, 1000, 2000] as const;
const TICK_LABELS = ['100 m', '250 m', '500 m', '1 km', '2 km'] as const;

const THUMB = 28;
const HALF = THUMB / 2;
const TRACK_H = 4;
const TICK = 3;
const HIT = 44;
const LABEL_W = 48;
const SPRING = { duration: 360, dampingRatio: 0.9 } as const;
const PRESS = { duration: 220, dampingRatio: 1 } as const;
/** Distance (points) at which a tick grabs the thumb like a detent. */
const DETENT_PX = 7;

const LOG_RANGE = Math.log(RADIUS_MAX / RADIUS_MIN);

function toT(r: number): number {
  'worklet';
  const c = Math.min(RADIUS_MAX, Math.max(RADIUS_MIN, r));
  return Math.log(c / RADIUS_MIN) / LOG_RANGE;
}

function toRadius(t: number): number {
  'worklet';
  const c = Math.min(1, Math.max(0, t));
  return RADIUS_MIN * Math.exp(c * LOG_RANGE);
}

/** Round to what formatDistance can show: 10 m under 1 km, 100 m above. */
function nice(r: number): number {
  'worklet';
  return r < 1000 ? Math.round(r / 10) * 10 : Math.round(r / 100) * 100;
}

/** Soft resistance past the ends instead of a hard stop. */
function rubber(t: number): number {
  'worklet';
  if (t < 0) return t * 0.12;
  if (t > 1) return 1 + (t - 1) * 0.12;
  return t;
}

const TICK_T = TICKS.map((r) => toT(r));

export interface RadiusSliderProps {
  value: number;
  /** Fill color (default accent). */
  color?: string;
  /** Leading label above the track. */
  label?: string;
  /** Called with a rounded value whenever the displayed value changes. */
  onChange: (meters: number) => void;
  onSlideStart?: () => void;
  onSlideEnd?: (meters: number) => void;
}

/**
 * Radius slider, 50 m – 5 km on a log scale, iOS UISlider look:
 * thin track, filled part in accent, white raised thumb, value in large tabular numerals.
 * Detents at 100/250/500/1000/2000 m tick with selection haptics.
 */
export function RadiusSlider({
  value,
  color,
  label = 'Radio',
  onChange,
  onSlideStart,
  onSlideEnd,
}: RadiusSliderProps) {
  const { colors, dark } = useTheme();
  const fill = color ?? colors.accent;
  const trackBg = withAlpha(colors.inkMuted, dark ? 0.4 : 0.24);
  const tickOn = withAlpha(palette.card, 0.75);
  const tickOff = withAlpha(colors.inkMuted, 0.5);

  const width = useSharedValue(0);
  const pos = useSharedValue(toT(value));
  const active = useSharedValue(0);
  const startPos = useSharedValue(0);
  const lastReported = useSharedValue(nice(value));

  // External value changes (e.g. edit mode hydrating) move the thumb.
  useEffect(() => {
    if (active.get() === 1) return;
    const current = toRadius(pos.get());
    if (Math.abs(current - value) / value > 0.02) {
      lastReported.set(nice(value));
      pos.set(withSpring(toT(value), SPRING));
    }
  }, [value, active, pos, lastReported]);

  const range = useDerivedValue(() => Math.max(1, width.get() - THUMB));

  /** Detent index the thumb is currently held by, -1 if free. */
  const detent = useDerivedValue(() => {
    const p = pos.get();
    for (let i = 0; i < TICK_T.length; i++) {
      if (Math.abs(p - TICK_T[i]) * range.get() < 0.5) return i;
    }
    return -1;
  });

  useAnimatedReaction(
    () => detent.get(),
    (cur, prev) => {
      if (active.get() === 1 && cur !== -1 && cur !== prev) scheduleOnRN(haptic.selection);
    },
  );

  useAnimatedReaction(
    () => nice(toRadius(pos.get())),
    (cur) => {
      if (cur !== lastReported.get()) {
        lastReported.set(cur);
        scheduleOnRN(onChange, cur);
      }
    },
  );

  const applyDetent = (raw: number) => {
    'worklet';
    const rng = range.get();
    for (let i = 0; i < TICK_T.length; i++) {
      if (Math.abs(raw - TICK_T[i]) * rng < DETENT_PX) return TICK_T[i];
    }
    return raw;
  };

  const finish = () => {
    'worklet';
    active.set(0);
    const settled = Math.min(1, Math.max(0, pos.get()));
    pos.set(withSpring(settled, SPRING));
    if (onSlideEnd) scheduleOnRN(onSlideEnd, nice(toRadius(settled)));
  };

  const pan = usePanGesture({
    minDistance: 0,
    shouldCancelWhenOutside: false,
    onBegin: (e) => {
      'worklet';
      active.set(1);
      const rng = range.get();
      const thumbX = pos.get() * rng + HALF;
      if (Math.abs(e.x - thumbX) > THUMB) {
        // Tapped the track away from the thumb: jump there.
        const target = applyDetent(Math.min(1, Math.max(0, (e.x - HALF) / rng)));
        pos.set(withSpring(target, SPRING));
        startPos.set(target);
      } else {
        startPos.set(pos.get());
      }
      if (onSlideStart) scheduleOnRN(onSlideStart);
    },
    onUpdate: (e) => {
      'worklet';
      const raw = startPos.get() + e.translationX / range.get();
      pos.set(rubber(applyDetent(raw)));
    },
    onFinalize: () => {
      'worklet';
      finish();
    },
  });

  const onLayout = (e: LayoutChangeEvent) => width.set(e.nativeEvent.layout.width);

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: pos.get() * range.get() },
      { scale: withSpring(active.get() ? 1.1 : 1, PRESS) },
    ],
  }));

  const fillStyle = useAnimatedStyle(() => ({
    width: Math.max(TRACK_H, pos.get() * range.get() + TRACK_H / 2),
  }));

  const jumpTo = (r: number) => {
    lastReported.set(nice(r));
    pos.set(withTiming(toT(r), { duration: 220 }));
    haptic.selection();
    onChange(r);
    onSlideEnd?.(r);
  };

  const [num, unit] = splitDistance(formatDistance(value));

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Radio de la alarma"
      accessibilityValue={{ text: formatDistance(value) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => {
        const steps = [RADIUS_MIN, ...TICKS, RADIUS_MAX];
        if (e.nativeEvent.actionName === 'increment')
          jumpTo(steps.find((s) => s > value) ?? RADIUS_MAX);
        else jumpTo([...steps].reverse().find((s) => s < value) ?? RADIUS_MIN);
      }}>
      <View style={styles.header}>
        <AppText variant="callout" color={colors.inkSoft}>
          {label}
        </AppText>
        <View style={styles.valueRow}>
          <AppText style={[styles.value, { color: colors.ink }]}>{num}</AppText>
          <AppText variant="headline" color={colors.inkSoft} style={styles.unit}>
            {unit}
          </AppText>
        </View>
      </View>

      <GestureDetector gesture={pan}>
        <View style={styles.hit} onLayout={onLayout}>
          <View style={[styles.track, { backgroundColor: trackBg }]}>
            <Animated.View style={[styles.fill, { backgroundColor: fill }, fillStyle]} />
          </View>
          {TICK_T.map((t, i) => (
            <TickDot key={TICKS[i]} t={t} range={range} pos={pos} on={tickOn} off={tickOff} />
          ))}
          <Animated.View style={[styles.thumb, thumbStyle]} />
        </View>
      </GestureDetector>

      <View style={styles.labels}>
        {TICK_T.map((t, i) => (
          <TickLabel
            key={TICKS[i]}
            t={t}
            range={range}
            label={TICK_LABELS[i]}
            selected={nice(value) === TICKS[i]}
            onPress={() => jumpTo(TICKS[i])}
          />
        ))}
      </View>
    </View>
  );
}

/** "1,2 km" -> ["1,2", "km"]. */
function splitDistance(text: string): [string, string] {
  const i = text.lastIndexOf(' ');
  return i > 0 ? [text.slice(0, i), text.slice(i + 1)] : [text, ''];
}

function TickDot({
  t,
  range,
  pos,
  on,
  off,
}: {
  t: number;
  range: { get: () => number };
  pos: { get: () => number };
  on: string;
  off: string;
}) {
  const style = useAnimatedStyle(() => ({
    // Ticks under the filled part turn white; the rest stay muted.
    backgroundColor: pos.get() >= t ? on : off,
    transform: [{ translateX: t * range.get() + HALF - TICK / 2 }],
  }));
  return <Animated.View pointerEvents="none" style={[styles.tick, style]} />;
}

function TickLabel({
  t,
  range,
  label,
  selected,
  onPress,
}: {
  t: number;
  range: { get: () => number };
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: t * range.get() + HALF - LABEL_W / 2 }],
  }));
  return (
    <Animated.View style={[styles.labelWrap, style]}>
      <Pressable onPress={onPress} hitSlop={10} accessibilityLabel={`Radio ${label}`}>
        <AppText
          variant="caption"
          color={selected ? colors.ink : colors.inkMuted}
          style={[styles.label, selected && { fontFamily: fonts.semibold }]}>
          {label}
        </AppText>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginBottom: space.xs,
  },
  valueRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  value: {
    fontFamily: fonts.semibold,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.8,
    fontVariant: ['tabular-nums'],
  },
  unit: { fontFamily: fonts.medium },
  hit: { height: HIT, justifyContent: 'center' },
  track: {
    marginHorizontal: HALF - TRACK_H / 2,
    height: TRACK_H,
    borderRadius: radii.pill,
    overflow: 'hidden',
  },
  fill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: radii.pill,
  },
  tick: {
    position: 'absolute',
    left: 0,
    top: HIT / 2 - TICK / 2,
    width: TICK,
    height: TICK,
    borderRadius: TICK / 2,
  },
  thumb: {
    position: 'absolute',
    left: 0,
    top: (HIT - THUMB) / 2,
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    backgroundColor: palette.card,
    borderWidth: hairline,
    borderColor: withAlpha(palette.ink, 0.04),
    ...Platform.select({
      ios: {
        shadowColor: palette.ink,
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.16,
        shadowRadius: 6,
      },
      android: { elevation: 4 },
      default: {},
    }),
  },
  labels: { height: 18, marginTop: 2 },
  labelWrap: {
    position: 'absolute',
    left: 0,
    width: LABEL_W,
    alignItems: 'center',
  },
  label: { fontSize: 12, lineHeight: 15 },
});
