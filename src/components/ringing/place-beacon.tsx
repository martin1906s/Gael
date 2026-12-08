/**
 * Ringing-screen centerpiece: a glowing disc in the alarm color with the place
 * glyph, a soft radial halo behind it and slow concentric pulse rings.
 * UI-thread motion only (transform + opacity). Reduced motion: one static ring.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { mix, withAlpha } from './color';
import { Icon } from '@/components/ui/icon';
import type { AlarmIcon } from '@/theme/alarm-icons';
import { palette } from '@/theme/tokens';

const RING_COUNT = 3;
const RING_PERIOD = 3600;
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const EASE_IN_OUT = Easing.bezier(0.45, 0, 0.55, 1);
const WHITE = palette.card;

interface PlaceBeaconProps {
  icon: AlarmIcon;
  /** Alarm color (resolved hex). */
  color: string;
  reducedMotion: boolean;
  size?: number;
}

function PulseRing({ progress, size }: { progress: SharedValue<number>; size: number }) {
  const style = useAnimatedStyle(() => {
    const p = progress.get();
    return {
      opacity: 0.32 * (1 - p),
      transform: [{ scale: 1 + p * 1.4 }],
    };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.ring,
        { width: size, height: size, borderRadius: size / 2, borderColor: withAlpha(WHITE, 0.6) },
        style,
      ]}
    />
  );
}

export function PlaceBeacon({ icon, color, reducedMotion, size = 116 }: PlaceBeaconProps) {
  const r0 = useSharedValue(0);
  const r1 = useSharedValue(0);
  const r2 = useSharedValue(0);
  const breathe = useSharedValue(0);

  useEffect(() => {
    const rings = [r0, r1, r2];
    if (reducedMotion) {
      rings.forEach((r) => r.set(0));
      breathe.set(0);
      return;
    }
    rings.forEach((r, i) => {
      r.set(0);
      r.set(
        withDelay(
          (i * RING_PERIOD) / RING_COUNT,
          withRepeat(withTiming(1, { duration: RING_PERIOD, easing: EASE_OUT }), -1, false),
        ),
      );
    });
    breathe.set(0);
    breathe.set(withRepeat(withTiming(1, { duration: 2400, easing: EASE_IN_OUT }), -1, true));
    return () => {
      [...rings, breathe].forEach((v) => cancelAnimation(v));
    };
  }, [reducedMotion, r0, r1, r2, breathe]);

  const discStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + breathe.get() * 0.025 }],
  }));
  const haloStyle = useAnimatedStyle(() => ({
    opacity: 0.75 + breathe.get() * 0.25,
  }));

  const halo = size * 3.2;
  const top = mix(color, WHITE, 0.18);
  const bottom = mix(color, palette.ink, 0.12);

  return (
    <View style={[styles.wrap, { width: size * 2.2, height: size * 2.2 }]}>
      {/* Soft radial glow in the alarm color. */}
      <Animated.View pointerEvents="none" style={[styles.halo, haloStyle]}>
        <Svg width={halo} height={halo}>
          <Defs>
            <RadialGradient id="beacon-halo" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={color} stopOpacity={0.55} />
              <Stop offset="0.45" stopColor={color} stopOpacity={0.16} />
              <Stop offset="1" stopColor={color} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={halo / 2} cy={halo / 2} r={halo / 2} fill="url(#beacon-halo)" />
        </Svg>
      </Animated.View>

      {reducedMotion ? (
        <View
          pointerEvents="none"
          style={[
            styles.ring,
            {
              width: size * 1.5,
              height: size * 1.5,
              borderRadius: size,
              borderColor: withAlpha(WHITE, 0.18),
            },
          ]}
        />
      ) : (
        <>
          <PulseRing progress={r0} size={size} />
          <PulseRing progress={r1} size={size} />
          <PulseRing progress={r2} size={size} />
        </>
      )}

      <Animated.View
        style={[
          styles.discShadow,
          { width: size, height: size, borderRadius: size / 2, shadowColor: color },
          discStyle,
        ]}>
        <LinearGradient
          colors={[top, bottom]}
          start={{ x: 0.2, y: 0 }}
          end={{ x: 0.8, y: 1 }}
          style={[styles.disc, { borderRadius: size / 2, borderColor: withAlpha(WHITE, 0.28) }]}>
          <Icon name={icon} size={Math.round(size * 0.4)} color={WHITE} strokeWidth={1.75} />
        </LinearGradient>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute' },
  ring: { position: 'absolute', borderWidth: 1 },
  discShadow: Platform.select({
    ios: { shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.55, shadowRadius: 28 },
    default: {},
  }),
  disc: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
});
