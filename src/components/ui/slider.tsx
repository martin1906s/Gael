import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  GestureDetector,
  useCompetingGestures,
  usePanGesture,
  useTapGesture,
} from 'react-native-gesture-handler';
import Animated, {
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { useHaptics } from './use-haptics';
import { useTheme } from '@/theme/use-theme';
import { palette } from '@/theme/tokens';

export interface SliderProps {
  value: number; // 0–1
  onChange: (value: number) => void;
  color?: string;
  accessibilityLabel?: string;
}

const THUMB = 28;
const TRACK = 4;
const STEPS = 10;
const SETTLE = { duration: 300, dampingRatio: 1 } as const;

/** iOS slider: thin track, white elevated thumb that tracks the finger 1:1, commits on release, ticks per 10%. */
export function Slider({ value, onChange, color, accessibilityLabel }: SliderProps) {
  const { colors } = useTheme();
  const haptics = useHaptics();
  const width = useSharedValue(0);
  const v = useSharedValue(value);
  const dragging = useSharedValue(false);

  useEffect(() => {
    if (!dragging.get()) v.set(withSpring(value, SETTLE));
  }, [value, v, dragging]);

  const tick = () => haptics.selection();
  const commit = (next: number) => onChange(Math.round(next * 100) / 100);

  useAnimatedReaction(
    () => Math.round(v.get() * STEPS),
    (step, prev) => {
      if (prev !== null && step !== prev && dragging.get()) scheduleOnRN(tick);
    },
  );

  const valueAt = (x: number) => {
    'worklet';
    const usable = Math.max(1, width.get() - THUMB);
    return Math.min(1, Math.max(0, (x - THUMB / 2) / usable));
  };

  const pan = usePanGesture({
    activeOffsetX: [-4, 4],
    failOffsetY: [-12, 12],
    onActivate: (e) => {
      'worklet';
      dragging.set(true);
      v.set(valueAt(e.x));
    },
    onUpdate: (e) => {
      'worklet';
      v.set(valueAt(e.x));
    },
    onFinalize: () => {
      'worklet';
      if (dragging.get()) scheduleOnRN(commit, v.get());
      dragging.set(false);
    },
  });
  const tap = useTapGesture({
    onActivate: (e) => {
      'worklet';
      const next = valueAt(e.x);
      v.set(withSpring(next, SETTLE));
      scheduleOnRN(commit, next);
    },
  });
  const gesture = useCompetingGestures(pan, tap);

  const fillStyle = useAnimatedStyle(() => ({
    width: THUMB / 2 + v.get() * Math.max(0, width.get() - THUMB),
  }));
  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: v.get() * Math.max(0, width.get() - THUMB) }],
  }));

  return (
    <GestureDetector gesture={gesture}>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={accessibilityLabel}
        accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => {
          const delta = e.nativeEvent.actionName === 'increment' ? 0.1 : -0.1;
          commit(Math.min(1, Math.max(0, value + delta)));
        }}
        onLayout={(e) => width.set(e.nativeEvent.layout.width)}
        style={styles.root}>
        <View style={[styles.track, { backgroundColor: colors.fill }]}>
          <Animated.View style={[styles.fill, { backgroundColor: color ?? colors.accent }, fillStyle]} />
        </View>
        <Animated.View style={[styles.thumb, thumbStyle]} />
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  root: { height: 44, justifyContent: 'center' },
  track: { height: TRACK, borderRadius: TRACK / 2, overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  thumb: {
    position: 'absolute',
    left: 0,
    top: (44 - THUMB) / 2,
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    backgroundColor: palette.card,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.16,
    shadowRadius: 6,
    elevation: 4,
  },
});
