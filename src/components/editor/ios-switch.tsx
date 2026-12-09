import { useEffect, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { haptic } from './haptics';
import { withAlpha } from '@/components/ringing/color';
import { Row } from './fields';
import { palette } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

const W = 51;
const H = 31;
const PAD = 2;
const KNOB = H - PAD * 2;
/** Knob widens while touched, like UISwitch. */
const KNOB_STRETCH = 6;

const SPRING = { duration: 320, dampingRatio: 0.9 } as const;

export interface IOSSwitchProps {
  value: boolean;
  onValueChange: (v: boolean) => void;
  /** Track color when on (default accent). */
  color?: string;
  /** Driven by a parent row's press state. */
  pressed?: boolean;
}

/** UISwitch replica: 51x31 track, white knob with soft shadow, stretch on touch. */
export function IOSSwitch({ value, color, pressed = false }: IOSSwitchProps) {
  const { colors, dark } = useTheme();
  const on = useSharedValue(value ? 1 : 0);
  const touch = useSharedValue(0);
  const onColor = color ?? colors.accent;
  const offColor = dark ? withAlpha(colors.inkMuted, 0.45) : colors.fill;

  useEffect(() => {
    on.set(withSpring(value ? 1 : 0, SPRING));
  }, [value, on]);

  useEffect(() => {
    touch.set(withTiming(pressed ? 1 : 0, { duration: 140 }));
  }, [pressed, touch]);

  const trackStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(on.get(), [0, 1], [offColor, onColor]),
  }));

  // Absolute, childless knob: animating width is cheap and keeps the round caps.
  const knobStyle = useAnimatedStyle(() => {
    const stretch = touch.get() * KNOB_STRETCH;
    const travel = W - PAD * 2 - KNOB - stretch;
    return {
      width: KNOB + stretch,
      transform: [{ translateX: on.get() * travel }],
    };
  });

  return (
    <Animated.View style={[styles.track, trackStyle]}>
      <Animated.View style={[styles.knob, knobStyle]} />
    </Animated.View>
  );
}

export interface SwitchRowProps {
  label: string;
  hint?: string;
  leading?: ReactNode;
  value: boolean;
  onValueChange: (v: boolean) => void;
  color?: string;
}

/** Inset row with title, optional hint and a trailing switch; the whole row toggles. */
export function SwitchRow({ label, hint, leading, value, onValueChange, color }: SwitchRowProps) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ checked: value }}
      onPress={() => {
        haptic.selection();
        onValueChange(!value);
      }}>
      {({ pressed }) => (
        <View pointerEvents="none">
          <Row
            title={label}
            subtitle={hint}
            leading={leading}
            trailing={
              <IOSSwitch
                value={value}
                onValueChange={onValueChange}
                color={color}
                pressed={pressed}
              />
            }
          />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: {
    width: W,
    height: H,
    borderRadius: H / 2,
    padding: PAD,
  },
  knob: {
    position: 'absolute',
    top: PAD,
    left: PAD,
    height: KNOB,
    borderRadius: KNOB / 2,
    backgroundColor: palette.card,
    ...Platform.select({
      ios: {
        shadowColor: palette.ink,
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.15,
        shadowRadius: 4,
      },
      android: { elevation: 2 },
      default: {},
    }),
  },
});
