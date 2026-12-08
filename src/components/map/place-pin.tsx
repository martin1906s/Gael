import { Platform, StyleSheet, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';

import { Icon } from '@/components/ui/icon';
import type { AlarmIcon } from '@/theme/alarm-icons';
import { useTheme } from '@/theme/use-theme';

/** Colored head diameter. */
const HEAD = 42;
/** White ring around the head. */
const RING = 3;
const OUTER = HEAD + RING * 2;
/** Thin stem between head and ground point. */
const STEM_H = 14;
const STEM_W = 2.5;
/** Box the pin is drawn in; its bottom-center is the exact pin point. */
const BOX_W = 64;
const BOX_H = OUTER + STEM_H - 2;
/** Max lift in points while the map is moving. */
const LIFT = 16;

export interface PlacePinProps {
  /** Fill color (already resolved, e.g. colors.coral). */
  color: string;
  icon: AlarmIcon;
  /**
   * 0 = resting on the map, 1 = lifted while panning.
   * Negative values (spring overshoot on landing) read as a gentle settle.
   */
  lift: SharedValue<number>;
}

/**
 * Apple Maps-like marker: alarm-colored disc with a white place glyph, a white
 * ring and soft shadow, sitting on a thin stem with a ground shadow ellipse.
 * Render inside an absolutely-filled, centered container: the stem's foot lands
 * exactly on the container's center.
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
        // Scale around the foot: shift down, scale, shift back.
        { translateY: BOX_H / 2 },
        { scaleX: 1 - settle * 0.08 + up * 0.03 },
        { scaleY: 1 + settle * 0.12 + up * 0.03 },
        { translateY: -BOX_H / 2 },
      ],
    };
  });

  const groundStyle = useAnimatedStyle(() => {
    const l = Math.max(lift.get(), 0);
    return {
      opacity: interpolate(l, [0, 1], [0.32, 0.14], Extrapolation.CLAMP),
      transform: [{ scale: interpolate(l, [0, 1], [1, 0.6], Extrapolation.CLAMP) }],
    };
  });

  const pointStyle = useAnimatedStyle(() => ({
    opacity: interpolate(lift.get(), [0, 0.5], [0, 1], Extrapolation.CLAMP),
  }));

  return (
    <View pointerEvents="none" style={styles.frame}>
      <Animated.View style={[styles.ground, groundStyle]} />
      <Animated.View
        style={[styles.point, { backgroundColor: dark ? '#F5F5F7' : '#1C1C1E' }, pointStyle]}
      />
      <Animated.View style={[styles.box, pinStyle]}>
        <View
          style={[
            styles.stem,
            {
              backgroundColor: dark ? 'rgba(235,235,245,0.85)' : 'rgba(60,60,67,0.7)',
            },
          ]}
        />
        <View style={styles.ring}>
          <View style={[styles.head, { backgroundColor: color }]}>
            <Icon name={icon} size={20} color="#FFFFFF" strokeWidth={2.25} />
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
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.22,
        shadowRadius: 6,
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
  stem: {
    position: 'absolute',
    top: OUTER - 4,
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
  point: {
    position: 'absolute',
    top: BOX_H - 2,
    width: 4,
    height: 4,
    borderRadius: 2,
  },
});
