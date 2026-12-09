import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { AppText } from './app-text';
import { useHaptics } from './use-haptics';
import { useTheme } from '@/theme/use-theme';
import { fonts, palette, radius } from '@/theme/tokens';

export interface SegmentedOption<T extends string | number> {
  label: string;
  value: T;
}

export interface SegmentedProps<T extends string | number> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Kept for compatibility (iOS segmented controls are neutral). */
  color?: string;
  accessibilityLabel?: string;
}

const PAD = 2;
const HEIGHT = 32;

/** iOS segmented control: neutral fill track with an elevated thumb that glides to the selection. */
export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  accessibilityLabel,
}: SegmentedProps<T>) {
  const { colors, dark } = useTheme();
  const haptics = useHaptics();
  const reduced = useReducedMotion();
  const index = options.findIndex((o) => o.value === value);

  const segW = useSharedValue(0);
  const pos = useSharedValue(Math.max(0, index));
  const visible = useSharedValue(index >= 0 ? 1 : 0);

  useEffect(() => {
    if (index < 0) {
      visible.set(withTiming(0, { duration: 150 }));
      return;
    }
    visible.set(withTiming(1, { duration: 150 }));
    pos.set(reduced ? withTiming(index, { duration: 180 }) : withSpring(index, { duration: 300, dampingRatio: 1 }));
  }, [index, reduced, pos, visible]);

  const thumb = useAnimatedStyle(() => ({
    width: segW.get(),
    opacity: visible.get(),
    transform: [{ translateX: pos.get() * segW.get() }],
  }));

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      onLayout={(e) => segW.set((e.nativeEvent.layout.width - PAD * 2) / options.length)}
      style={[styles.root, { backgroundColor: colors.fill }]}>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.thumb,
          { backgroundColor: dark ? '#2D2E37' : palette.card },
          thumb,
        ]}
      />
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={o.label}
            onPress={() => {
              if (!selected) {
                haptics.selection();
                onChange(o.value);
              }
            }}
            style={styles.segment}>
            <AppText
              variant="caption"
              color={colors.ink}
              numberOfLines={1}
              style={{ fontFamily: selected ? fonts.semibold : fonts.medium }}>
              {o.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row', borderRadius: radius.sm, padding: PAD, borderCurve: 'continuous' },
  thumb: {
    position: 'absolute',
    top: PAD,
    bottom: PAD,
    left: PAD,
    borderRadius: radius.sm - PAD,
    borderCurve: 'continuous',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 2,
  },
  segment: { flex: 1, height: HEIGHT - PAD * 2, alignItems: 'center', justifyContent: 'center' },
});
