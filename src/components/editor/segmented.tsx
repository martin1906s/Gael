import { useEffect } from 'react';
import { Platform, Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { haptic } from './haptics';
import { AppText } from '@/components/ui/app-text';
import { Icon, type IconName } from '@/components/ui/icon';
import { withAlpha } from '@/components/ringing/color';
import { fonts, palette, radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: IconName;
}

export interface SegmentedProps<T extends string> {
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (v: T) => void;
}

const PAD = 2;
const HEIGHT = 36;
const SPRING = { duration: 340, dampingRatio: 0.88 } as const;

/** iOS segmented control: neutral fill, raised white thumb that glides between segments. */
export function Segmented<T extends string>({ options, value, onChange }: SegmentedProps<T>) {
  const { colors, dark } = useTheme();
  const index = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );
  const segW = useSharedValue(0);
  const pos = useSharedValue(index);

  useEffect(() => {
    pos.set(withSpring(index, SPRING));
  }, [index, pos]);

  const onLayout = (e: LayoutChangeEvent) =>
    segW.set((e.nativeEvent.layout.width - PAD * 2) / options.length);

  const thumbStyle = useAnimatedStyle(() => ({
    width: segW.get(),
    transform: [{ translateX: pos.get() * segW.get() }],
  }));

  return (
    <View
      accessibilityRole="tablist"
      onLayout={onLayout}
      style={[styles.root, { backgroundColor: colors.fill }]}>
      <Animated.View
        style={[
          styles.thumb,
          {
            backgroundColor: dark ? withAlpha(colors.inkMuted, 0.4) : colors.card,
          },
          thumbStyle,
        ]}
      />
      {options.map((o, i) => {
        const selected = o.value === value;
        return (
          <View key={o.value} style={styles.segWrap}>
            {i > 0 && !selected && !(options[i - 1]?.value === value) ? (
              <View style={[styles.divider, { backgroundColor: colors.line }]} />
            ) : null}
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={o.label}
              style={styles.seg}
              onPress={() => {
                if (selected) return;
                haptic.selection();
                onChange(o.value);
              }}>
              {o.icon ? (
                <Icon
                  name={o.icon}
                  size={15}
                  color={selected ? colors.ink : colors.inkSoft}
                  strokeWidth={2.25}
                />
              ) : null}
              <AppText
                variant="callout"
                color={selected ? colors.ink : colors.inkSoft}
                style={selected ? styles.selectedLabel : undefined}
                numberOfLines={1}>
                {o.label}
              </AppText>
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row',
    borderRadius: radius.sm,
    padding: PAD,
    height: HEIGHT,
  },
  thumb: {
    position: 'absolute',
    top: PAD,
    bottom: PAD,
    left: PAD,
    borderRadius: radius.sm - PAD,
    ...Platform.select({
      ios: {
        shadowColor: palette.ink,
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.12,
        shadowRadius: 8,
      },
      android: { elevation: 2 },
      default: {},
    }),
  },
  segWrap: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  divider: { position: 'absolute', left: 0, width: 1, height: 16 },
  seg: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedLabel: { fontFamily: fonts.semibold },
});
