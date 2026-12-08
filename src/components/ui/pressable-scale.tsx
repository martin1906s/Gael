import * as Haptics from 'expo-haptics';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { useSettings } from '@/store/settings';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

export interface PressableScaleProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  /** Scale while pressed (default 0.97). */
  scaleTo?: number;
  haptic?: 'light' | 'medium' | 'heavy' | 'selection' | 'none';
}

/**
 * Apple-style press: eases down on touch-in (feedback on press, not release),
 * settles back with a critically damped spring. Reduce Motion swaps the scale
 * for a gentle dim.
 */
export function PressableScale({
  scaleTo = 0.97,
  haptic = 'light',
  style,
  onPressIn,
  onPressOut,
  onPress,
  children,
  ...rest
}: PressableScaleProps) {
  const p = useSharedValue(0);
  const reduced = useReducedMotion();
  const hapticsEnabled = useSettings((st) => st.hapticsEnabled);
  const anim = useAnimatedStyle(() =>
    reduced
      ? { opacity: 1 - p.get() * 0.35 }
      : { transform: [{ scale: 1 - p.get() * (1 - scaleTo) }] },
  );

  return (
    <AnimatedPressable
      pressRetentionOffset={{ top: 20, left: 20, right: 20, bottom: 20 }}
      {...rest}
      onPressIn={(e) => {
        p.set(withTiming(1, { duration: 110, easing: EASE_OUT }));
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        p.set(withSpring(0, { duration: 350, dampingRatio: 1 }));
        onPressOut?.(e);
      }}
      onPress={(e) => {
        if (hapticsEnabled && haptic !== 'none') {
          if (haptic === 'selection') Haptics.selectionAsync();
          else
            Haptics.impactAsync(
              haptic === 'heavy'
                ? Haptics.ImpactFeedbackStyle.Heavy
                : haptic === 'medium'
                  ? Haptics.ImpactFeedbackStyle.Medium
                  : Haptics.ImpactFeedbackStyle.Light,
            );
        }
        onPress?.(e);
      }}
      style={[style, anim]}>
      {children}
    </AnimatedPressable>
  );
}
