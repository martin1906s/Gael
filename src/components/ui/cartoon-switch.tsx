import { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, {
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { useHaptics } from './use-haptics';
import { useTheme } from '@/theme/use-theme';
import { palette } from '@/theme/tokens';

export interface SwitchProps {
  value: boolean;
  onValueChange: (next: boolean) => void;
  /** Track color when on (default success green). */
  color?: string;
  /** Kept for compatibility; the switch is always the iOS 51×31 size. */
  size?: 'md' | 'lg';
  disabled?: boolean;
  accessibilityLabel?: string;
}

const W = 51;
const H = 31;
const PAD = 2;
const THUMB = H - PAD * 2; // 27
const STRETCH = 6; // thumb widens while held, like iOS
const TRAVEL = W - PAD * 2 - THUMB;
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

/** iOS-accurate switch: 51×31 track, thumb glides on a critically damped spring and stretches while held. */
export function Switch({ value, onValueChange, color, disabled, accessibilityLabel }: SwitchProps) {
  const { colors } = useTheme();
  const haptics = useHaptics();
  const reduced = useReducedMotion();
  const onColor = color ?? colors.success;
  const offColor = colors.fill;

  const progress = useSharedValue(value ? 1 : 0);
  const held = useSharedValue(0);

  useEffect(() => {
    progress.set(
      reduced
        ? withTiming(value ? 1 : 0, { duration: 160 })
        : withSpring(value ? 1 : 0, { duration: 320, dampingRatio: 1 }),
    );
  }, [value, reduced, progress]);

  const trackStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.get(), [0, 1], [offColor, onColor]),
  }));
  const thumbStyle = useAnimatedStyle(() => {
    const stretch = reduced ? 0 : held.get() * STRETCH;
    return {
      width: THUMB + stretch,
      transform: [{ translateX: progress.get() * (TRAVEL - stretch) }],
    };
  });

  return (
    <Pressable
      disabled={disabled}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      accessibilityLabel={accessibilityLabel}
      hitSlop={8}
      onPressIn={() => held.set(withTiming(1, { duration: 140, easing: EASE_OUT }))}
      onPressOut={() => held.set(withTiming(0, { duration: 200, easing: EASE_OUT }))}
      onPress={() => {
        haptics.selection();
        onValueChange(!value);
      }}
      style={{ opacity: disabled ? 0.4 : 1 }}>
      <Animated.View style={[styles.track, trackStyle]}>
        <Animated.View style={[styles.thumb, thumbStyle]} />
      </Animated.View>
    </Pressable>
  );
}

/** @deprecated legacy name — same component as `Switch`. */
export const CartoonSwitch = Switch;
export type CartoonSwitchProps = SwitchProps;

const styles = StyleSheet.create({
  track: { width: W, height: H, borderRadius: H / 2 },
  thumb: {
    position: 'absolute',
    top: PAD,
    left: PAD,
    height: THUMB,
    borderRadius: THUMB / 2,
    backgroundColor: palette.card,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
});
