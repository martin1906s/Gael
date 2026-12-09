/**
 * Ringing-screen centerpiece: a sculpted mineral beacon with concentric sonar rings,
 * a soft radial aura, and an architectural outer halo ring.
 * Adapts to both Light and Dark themes. UI-thread motion only (transform + opacity).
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
import { hairline, palette } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

const RING_COUNT = 3;
const RING_PERIOD = 3400;
const EASE_OUT = Easing.bezier(0.22, 1, 0.36, 1);
const EASE_IN_OUT = Easing.bezier(0.45, 0, 0.55, 1);

interface PlaceBeaconProps {
  icon: AlarmIcon;
  /** Alarm mineral color (resolved hex). */
  color: string;
  reducedMotion: boolean;
  size?: number;
}

function PulseRing({
  progress,
  size,
  ringColor,
}: {
  progress: SharedValue<number>;
  size: number;
  ringColor: string;
}) {
  const style = useAnimatedStyle(() => {
    const p = progress.get();
    return {
      opacity: 0.42 * (1 - p),
      transform: [{ scale: 1 + p * 1.45 }],
    };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.ring,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderColor: ringColor,
        },
        style,
      ]}
    />
  );
}

export function PlaceBeacon({ icon, color, reducedMotion, size = 104 }: PlaceBeaconProps) {
  const { colors, dark } = useTheme();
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
    breathe.set(withRepeat(withTiming(1, { duration: 2200, easing: EASE_IN_OUT }), -1, true));
    return () => {
      [...rings, breathe].forEach((v) => cancelAnimation(v));
    };
  }, [reducedMotion, r0, r1, r2, breathe]);

  const discStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + breathe.get() * 0.03 }],
  }));
  const haloStyle = useAnimatedStyle(() => ({
    opacity: 0.72 + breathe.get() * 0.28,
  }));

  const halo = size * 2.9;
  const top = mix(color, palette.card, 0.16);
  const bottom = mix(color, palette.ink, 0.14);
  const ringStroke = withAlpha(color, dark ? 0.65 : 0.5);
  const outerCushion = size * 1.26;

  return (
    <View style={[styles.wrap, { width: size * 2.1, height: size * 2.1 }]}>
      {/* Soft radial glow in the alarm mineral tone */}
      <Animated.View pointerEvents="none" style={[styles.halo, haloStyle]}>
        <Svg width={halo} height={halo}>
          <Defs>
            <RadialGradient id="beacon-halo" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={color} stopOpacity={dark ? 0.48 : 0.28} />
              <Stop offset="0.5" stopColor={color} stopOpacity={dark ? 0.14 : 0.08} />
              <Stop offset="1" stopColor={color} stopOpacity="0" />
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
              borderColor: withAlpha(color, 0.24),
            },
          ]}
        />
      ) : (
        <>
          <PulseRing progress={r0} size={size} ringColor={ringStroke} />
          <PulseRing progress={r1} size={size} ringColor={ringStroke} />
          <PulseRing progress={r2} size={size} ringColor={ringStroke} />
        </>
      )}

      {/* Architectural glass cushion ring around the core */}
      <View
        pointerEvents="none"
        style={[
          styles.cushion,
          {
            width: outerCushion,
            height: outerCushion,
            borderRadius: outerCushion / 2,
            backgroundColor: withAlpha(colors.card, dark ? 0.45 : 0.72),
            borderColor: withAlpha(color, dark ? 0.35 : 0.22),
          },
        ]}
      />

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
          style={[styles.disc, { borderRadius: size / 2 }]}>
          <Icon name={icon} size={Math.round(size * 0.4)} color={palette.card} strokeWidth={1.85} />
        </LinearGradient>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute' },
  ring: { position: 'absolute', borderWidth: 1.25 },
  cushion: {
    position: 'absolute',
    borderWidth: hairline,
  },
  discShadow: Platform.select({
    ios: { shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.38, shadowRadius: 22 },
    android: { elevation: 8 },
    default: {},
  }),
  disc: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: withAlpha(palette.card, 0.32),
  },
});
