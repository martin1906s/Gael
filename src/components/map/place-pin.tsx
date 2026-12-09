import { Platform, StyleSheet, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';

import { Icon } from '@/components/ui/icon';
import type { AlarmIcon } from '@/theme/alarm-icons';
import { hairline } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

/** Colored head diameter. */
const HEAD = 42;
/** Specular ring around the head. */
const RING = 2.5;
const OUTER = HEAD + RING * 2;
/** Tapered stem between head and ground point. */
const STEM_H = 15;
const STEM_W = 2.5;
/** Box the pin is drawn in; its bottom-center is the exact pin point. */
const BOX_W = 68;
const BOX_H = OUTER + STEM_H - 2;
/** Max lift in points while the map is moving. */
const LIFT = 16;

export interface PlacePinProps {
  /** Fill color (already resolved, e.g. colors.sky). */
  color: string;
  icon: AlarmIcon;
  /**
   * 0 = resting on the map, 1 = lifted while panning.
   * Negative values (spring overshoot on landing) read as a gentle settle.
   */
  lift: SharedValue<number>;
}

/**
 * Apple Find My / Maps precision marker:
 * mineral-toned disc with crisp white rim, subtle inner highlight, metallic stem,
 * ground contact shadow, and a meter-accurate target reticle that appears while panning.
 */
export function PlacePin({ color, icon, lift }: PlacePinProps) {
  const { dark } = useTheme();

  const pinStyle = useAnimatedStyle(() => {
    const l = lift.get();
    const up = Math.max(l, 0);
    const settle = Math.min(l, 0);
    return {
      transform: [
        { translateY: -up * LIFT },
        { translateY: BOX_H / 2 },
        { scaleX: 1 - settle * 0.07 + up * 0.03 },
        { scaleY: 1 + settle * 0.1 + up * 0.03 },
        { translateY: -BOX_H / 2 },
      ],
    };
  });

  const groundStyle = useAnimatedStyle(() => {
    const l = Math.max(lift.get(), 0);
    return {
      opacity: interpolate(l, [0, 1], [0.28, 0.12], Extrapolation.CLAMP),
      transform: [{ scale: interpolate(l, [0, 1], [1, 0.55], Extrapolation.CLAMP) }],
    };
  });

  const reticleStyle = useAnimatedStyle(() => {
    const l = Math.max(lift.get(), 0);
    return {
      opacity: interpolate(l, [0, 0.35, 1], [0, 0.75, 1], Extrapolation.CLAMP),
      transform: [{ scale: interpolate(l, [0, 1], [0.6, 1], Extrapolation.CLAMP) }],
    };
  });

  return (
    <View pointerEvents="none" style={styles.frame}>
      <Animated.View style={[styles.ground, groundStyle]} />

      {/* Precision ground reticle revealed when the pin lifts */}
      <Animated.View
        style={[
          styles.reticleRing,
          { borderColor: color },
          reticleStyle,
        ]}>
        <View style={[styles.reticleDot, { backgroundColor: dark ? '#F5F5F7' : '#09090D' }]} />
      </Animated.View>

      <Animated.View style={[styles.box, pinStyle]}>
        <View
          style={[
            styles.stem,
            {
              backgroundColor: dark ? 'rgba(245,245,247,0.88)' : 'rgba(28,28,34,0.78)',
            },
          ]}
        />
        <View style={styles.ring}>
          <View style={[styles.head, { backgroundColor: color }]}>
            <View style={styles.innerRim} />
            <Icon name={icon} size={19} color="#FFFFFF" strokeWidth={2.15} />
          </View>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: BOX_W,
    height: BOX_H * 2,
    alignItems: 'center',
  },
  box: {
    position: 'absolute',
    top: 0,
    width: BOX_W,
    height: BOX_H,
    alignItems: 'center',
  },
  ring: {
    position: 'absolute',
    top: 0,
    width: OUTER,
    height: OUTER,
    borderRadius: OUTER / 2,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.22,
        shadowRadius: 8,
      },
      android: { elevation: 6 },
      default: {},
    }),
  },
  head: {
    width: HEAD,
    height: HEAD,
    borderRadius: HEAD / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  innerRim: {
    ...StyleSheet.absoluteFill,
    borderRadius: HEAD / 2,
    borderWidth: hairline,
    borderColor: 'rgba(255,255,255,0.28)',
  },
  stem: {
    position: 'absolute',
    top: OUTER - 3,
    width: STEM_W,
    height: STEM_H + 2,
    borderRadius: STEM_W / 2,
  },
  ground: {
    position: 'absolute',
    top: BOX_H - 2.5,
    width: 14,
    height: 5,
    borderRadius: 7,
    backgroundColor: '#000000',
  },
  reticleRing: {
    position: 'absolute',
    top: BOX_H - 9,
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reticleDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
  },
});
