/**
 * Apple-grade "Slide to stop" track, adaptive to Light and Dark themes.
 *
 * - Thumb tracks the finger 1:1 on the UI thread (Gesture Handler v3 + Reanimated).
 * - Grabbing mid-spring continues smoothly from the live transform (interruptible).
 * - Commits past ~78% of the track or on a confident flick past ~45%.
 */
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { withAlpha } from './color';
import { AppText } from '@/components/ui/app-text';
import { Icon } from '@/components/ui/icon';
import { fonts, hairline, palette, radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

const THUMB = 54;
const PAD = 5;
const HEIGHT = THUMB + PAD * 2;
const SHIMMER_LAYERS = [
  { width: 110, opacity: 0.28 },
  { width: 68, opacity: 0.52 },
  { width: 34, opacity: 0.88 },
] as const;

function rubberband(overshoot: number, dimension: number) {
  'worklet';
  const c = 0.55;
  return (overshoot * dimension * c) / (dimension + c * Math.abs(overshoot));
}

interface SlideToStopProps {
  label: string;
  onComplete: () => void;
  /** Accent/mineral tint for subtle progress wash. */
  tint: string;
  reducedMotion: boolean;
}

function ShimmerLayer({
  sweep,
  trackWidth,
  width,
  opacity,
  label,
  color,
}: {
  sweep: SharedValue<number>;
  trackWidth: number;
  width: number;
  opacity: number;
  label: string;
  color: string;
}) {
  const windowStyle = useAnimatedStyle(() => {
    const center = -60 + sweep.get() * (trackWidth + 120);
    return { transform: [{ translateX: center - width / 2 }] };
  });
  const innerStyle = useAnimatedStyle(() => {
    const center = -60 + sweep.get() * (trackWidth + 120);
    return { transform: [{ translateX: -(center - width / 2) }] };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.shimmerWindow, { width, opacity }, windowStyle]}>
      <Animated.View style={[styles.labelBox, { width: trackWidth }, innerStyle]}>
        <AppText variant="callout" color={color} numberOfLines={1} style={styles.labelFont}>
          {label}
        </AppText>
      </Animated.View>
    </Animated.View>
  );
}

export function SlideToStop({ label, onComplete, tint, reducedMotion }: SlideToStopProps) {
  const { colors, dark } = useTheme();
  const [trackWidth, setTrackWidth] = useState(0);
  const x = useSharedValue(0);
  const start = useSharedValue(0);
  const maxX = useSharedValue(0);
  const done = useSharedValue(false);
  const pressed = useSharedValue(0);
  const sweep = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) {
      cancelAnimation(sweep);
      sweep.set(-1);
      return;
    }
    sweep.set(0);
    sweep.set(
      withRepeat(
        withSequence(
          withTiming(1, { duration: 2200, easing: Easing.linear }),
          withDelay(900, withTiming(0, { duration: 0 })),
        ),
        -1,
        false,
      ),
    );
    return () => cancelAnimation(sweep);
  }, [reducedMotion, sweep]);

  const onLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    setTrackWidth(w);
    maxX.set(Math.max(0, w - THUMB - PAD * 2));
  };

  const commit = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    onComplete();
  };

  const pan = usePanGesture({
    activeOffsetX: [-6, 6],
    onBegin: () => {
      'worklet';
      if (done.get()) return;
      cancelAnimation(x);
      start.set(x.get());
      pressed.set(withTiming(1, { duration: 110 }));
    },
    onUpdate: (e) => {
      'worklet';
      if (done.get()) return;
      const m = maxX.get();
      const raw = start.get() + e.translationX;
      x.set(raw < 0 ? rubberband(raw, m || 1) : raw > m ? m + rubberband(raw - m, m || 1) : raw);
    },
    onDeactivate: (e) => {
      'worklet';
      if (done.get()) return;
      const m = maxX.get();
      const cur = x.get();
      const committed = m > 0 && (cur > m * 0.78 || (e.velocityX > 880 && cur > m * 0.44));
      if (committed) {
        done.set(true);
        x.set(withSpring(m, { duration: 240, dampingRatio: 1, velocity: e.velocityX }));
        scheduleOnRN(commit);
      } else {
        x.set(withSpring(0, { duration: 380, dampingRatio: 0.82, velocity: e.velocityX }));
      }
    },
    onFinalize: () => {
      'worklet';
      pressed.set(withTiming(0, { duration: 150 }));
    },
  });

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() }, { scale: 1 - pressed.get() * 0.05 }],
  }));
  const labelStyle = useAnimatedStyle(() => {
    const m = maxX.get() || 1;
    return { opacity: Math.max(0, 1 - Math.max(0, x.get()) / (m * 0.55)) };
  });
  const fillStyle = useAnimatedStyle(() => ({
    width: THUMB + PAD * 2 + Math.max(0, x.get()),
  }));

  const trackBg = withAlpha(colors.ink, dark ? 0.09 : 0.06);
  const trackBorder = withAlpha(colors.ink, dark ? 0.16 : 0.09);
  const thumbBg = colors.ink;
  const thumbGlyph = colors.paper;
  const baseLabelColor = colors.inkSoft;
  const shimmerHighlight = colors.ink;

  return (
    <View
      style={[styles.track, { backgroundColor: trackBg, borderColor: trackBorder }]}
      onLayout={onLayout}
      accessible
      accessibilityRole="button"
      accessibilityLabel="Detener alarma"
      accessibilityHint="Desliza a la derecha, o toca dos veces, para detener la alarma"
      accessibilityActions={[{ name: 'activate', label: 'Detener alarma' }]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'activate') commit();
      }}>
      {Platform.OS === 'ios' ? (
        <BlurView
          intensity={45}
          tint={dark ? 'systemThinMaterialDark' : 'systemThinMaterialLight'}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      <Animated.View
        style={[styles.fill, { backgroundColor: withAlpha(tint, dark ? 0.22 : 0.14) }, fillStyle]}
      />
      <Animated.View style={[StyleSheet.absoluteFill, labelStyle]} pointerEvents="none">
        <View style={[styles.labelBox, StyleSheet.absoluteFill]}>
          <AppText
            variant="callout"
            color={baseLabelColor}
            style={[styles.labelFont, { opacity: reducedMotion ? 0.92 : 0.58 }]}
            numberOfLines={1}>
            {label}
          </AppText>
        </View>
        {!reducedMotion &&
          trackWidth > 0 &&
          SHIMMER_LAYERS.map((l) => (
            <ShimmerLayer
              key={l.width}
              sweep={sweep}
              trackWidth={trackWidth}
              width={l.width}
              opacity={l.opacity}
              label={label}
              color={shimmerHighlight}
            />
          ))}
      </Animated.View>
      <GestureDetector gesture={pan}>
        <Animated.View
          style={[styles.thumb, { backgroundColor: thumbBg }, thumbStyle]}
          hitSlop={12}>
          <Icon name="forward" size={22} color={thumbGlyph} strokeWidth={2.3} />
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: HEIGHT,
    borderRadius: radius.pill,
    borderWidth: hairline,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  fill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: radius.pill,
  },
  labelBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: THUMB + PAD,
    height: '100%',
  },
  labelFont: { fontFamily: fonts.semibold },
  shimmerWindow: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    overflow: 'hidden',
  },
  thumb: {
    position: 'absolute',
    left: PAD,
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        shadowColor: palette.ink,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.22,
        shadowRadius: 10,
      },
      android: { elevation: 4 },
      default: {},
    }),
  },
});
