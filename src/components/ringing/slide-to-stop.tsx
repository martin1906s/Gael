/**
 * iOS-style "slide to stop" track.
 *
 * - Thumb tracks the finger 1:1 on the UI thread (Gesture Handler v3 + Reanimated),
 *   grabbing it mid-spring continues from where it is (interruptible).
 * - Past ~80 % of the track — or a confident flick past ~45 % — it commits:
 *   success haptic on the same frame and `onComplete`.
 * - Otherwise it springs home carrying the release velocity.
 * - The label shimmers (a soft-edged highlight band clipped over the text) and
 *   fades as the thumb covers it. Reduced motion: no shimmer.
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
import { palette, radius } from '@/theme/tokens';

const WHITE = palette.card;
const THUMB = 56;
const PAD = 5;
const HEIGHT = THUMB + PAD * 2;
/** Soft-edged highlight approximated by three nested clip windows. */
const SHIMMER_LAYERS = [
  { width: 110, opacity: 0.3 },
  { width: 70, opacity: 0.55 },
  { width: 34, opacity: 0.9 },
] as const;

function rubberband(overshoot: number, dimension: number) {
  'worklet';
  const c = 0.55;
  return (overshoot * dimension * c) / (dimension + c * Math.abs(overshoot));
}

interface SlideToStopProps {
  label: string;
  onComplete: () => void;
  /** Icon/arrow color inside the thumb (alarm color). */
  tint: string;
  /** Label color over the track. */
  textColor: string;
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
  // Window center travels from before the label to past it.
  const windowStyle = useAnimatedStyle(() => {
    const center = -60 + sweep.get() * (trackWidth + 120);
    return { transform: [{ translateX: center - width / 2 }] };
  });
  // Counter-translate the copy inside so the text stays put while the window moves.
  const innerStyle = useAnimatedStyle(() => {
    const center = -60 + sweep.get() * (trackWidth + 120);
    return { transform: [{ translateX: -(center - width / 2) }] };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.shimmerWindow, { width, opacity }, windowStyle]}>
      <Animated.View style={[styles.labelBox, { width: trackWidth }, innerStyle]}>
        <AppText variant="callout" color={color} numberOfLines={1}>
          {label}
        </AppText>
      </Animated.View>
    </Animated.View>
  );
}

export function SlideToStop({
  label,
  onComplete,
  tint,
  textColor,
  reducedMotion,
}: SlideToStopProps) {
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
      sweep.set(-1); // parks the highlight off-track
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
      cancelAnimation(x); // grab it mid-flight
      start.set(x.get());
      pressed.set(withTiming(1, { duration: 120 }));
    },
    onUpdate: (e) => {
      'worklet';
      if (done.get()) return;
      const m = maxX.get();
      const raw = start.get() + e.translationX;
      // Soft boundaries at both ends instead of a hard stop.
      x.set(raw < 0 ? rubberband(raw, m || 1) : raw > m ? m + rubberband(raw - m, m || 1) : raw);
    },
    onDeactivate: (e) => {
      'worklet';
      if (done.get()) return;
      const m = maxX.get();
      const cur = x.get();
      const committed = m > 0 && (cur > m * 0.8 || (e.velocityX > 900 && cur > m * 0.45));
      if (committed) {
        done.set(true);
        x.set(withSpring(m, { duration: 250, dampingRatio: 1, velocity: e.velocityX }));
        scheduleOnRN(commit);
      } else {
        x.set(withSpring(0, { duration: 400, dampingRatio: 0.8, velocity: e.velocityX }));
      }
    },
    onFinalize: () => {
      'worklet';
      pressed.set(withTiming(0, { duration: 150 }));
    },
  });

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() }, { scale: 1 - pressed.get() * 0.06 }],
  }));
  // Label fades out as the thumb slides over it.
  const labelStyle = useAnimatedStyle(() => {
    const m = maxX.get() || 1;
    return { opacity: Math.max(0, 1 - Math.max(0, x.get()) / (m * 0.55)) };
  });
  // Track fill grows behind the thumb, so progress reads even with the label gone.
  const fillStyle = useAnimatedStyle(() => ({
    width: THUMB + PAD * 2 + Math.max(0, x.get()),
  }));

  return (
    <View
      style={styles.track}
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
          intensity={40}
          tint="systemUltraThinMaterialDark"
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      <Animated.View style={[styles.fill, fillStyle]} />
      <Animated.View style={[StyleSheet.absoluteFill, labelStyle]} pointerEvents="none">
        <View style={[styles.labelBox, StyleSheet.absoluteFill]}>
          <AppText
            variant="callout"
            color={textColor}
            style={{ opacity: reducedMotion ? 0.9 : 0.5 }}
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
              color={textColor}
            />
          ))}
      </Animated.View>
      <GestureDetector gesture={pan}>
        <Animated.View style={[styles.thumb, thumbStyle]} hitSlop={12}>
          <Icon name="forward" size={24} color={tint} strokeWidth={2.25} />
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: HEIGHT,
    borderRadius: radius.pill,
    backgroundColor: withAlpha(WHITE, Platform.OS === 'ios' ? 0.08 : 0.12),
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: withAlpha(WHITE, 0.18),
    overflow: 'hidden',
    justifyContent: 'center',
  },
  fill: {
    // Absolutely positioned & childless: width animation doesn't relayout siblings.
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: radius.pill,
    backgroundColor: withAlpha(WHITE, 0.1),
  },
  labelBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: THUMB + PAD,
    height: '100%',
  },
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
    backgroundColor: WHITE,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        shadowColor: palette.ink,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 10,
      },
      android: { elevation: 4 },
      default: {},
    }),
  },
});
