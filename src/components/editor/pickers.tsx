import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { haptic } from './haptics';
import { Icon } from '@/components/ui/icon';
import { alarmIconLabels, alarmIcons, type AlarmIcon } from '@/theme/alarm-icons';
import {
  alarmColorLabels,
  alarmColors,
  hairline,
  radius,
  space,
  type AlarmColor,
} from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

const POP = {
  duration: 340,
  dampingRatio: 0.72,
  reduceMotion: ReduceMotion.System,
} as const;

function tintAlpha(hex: string, alpha: number): string {
  const h = hex.replace('#', '');
  if (h.length !== 6) return hex;
  const n = parseInt(h, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/* ----------------------------------------------------------------- Icon */

const TILE = 40;
const MIN_GAP = 6;

export interface IconPickerProps {
  value: AlarmIcon;
  color: string;
  onChange: (icon: AlarmIcon) => void;
}

/** Open grid of place glyphs: unselected glyphs breathe without boxes; selected gets a soft mineral pill. */
export function IconPicker({ value, color, onChange }: IconPickerProps) {
  const [width, setWidth] = useState(0);
  const cols = width > 0 ? Math.max(1, Math.floor((width + MIN_GAP) / (TILE + MIN_GAP))) : 0;
  const cell = cols > 0 ? width / cols : 0;

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel="Icono"
      style={styles.grid}
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}>
      {cols > 0
        ? alarmIcons.map((ic) => (
            <View key={ic} style={[styles.cell, { width: cell }]}>
              <PickerIconTile
                icon={ic}
                color={color}
                selected={ic === value}
                onPress={() => {
                  if (ic === value) return;
                  haptic.selection();
                  onChange(ic);
                }}
              />
            </View>
          ))
        : null}
    </View>
  );
}

function PickerIconTile({
  icon,
  color,
  selected,
  onPress,
}: {
  icon: AlarmIcon;
  color: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors, dark } = useTheme();
  const scale = useSharedValue(1);
  const softBg = tintAlpha(color, dark ? 0.22 : 0.12);

  useEffect(() => {
    if (selected) scale.set(withSequence(withTiming(0.92, { duration: 80 }), withSpring(1, POP)));
  }, [selected, scale]);

  const style = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }],
  }));

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => scale.set(withTiming(0.93, { duration: 90 }))}
      onPressOut={() => {
        if (!selected) scale.set(withSpring(1, POP));
      }}
      accessibilityRole="radio"
      accessibilityLabel={alarmIconLabels[icon]}
      accessibilityState={{ selected }}
      hitSlop={4}>
      <Animated.View
        style={[
          styles.tile,
          {
            backgroundColor: selected ? softBg : 'transparent',
            borderColor: selected ? tintAlpha(color, 0.35) : 'transparent',
          },
          style,
        ]}>
        <Icon
          name={icon}
          size={20}
          color={selected ? color : colors.inkSoft}
          strokeWidth={selected ? 2.1 : 1.85}
        />
      </Animated.View>
    </Pressable>
  );
}

/* ----------------------------------------------------------------- Color */

const DOT = 24;
const RING_GAP = 3;
const RING_W = 1.75;
const RING = DOT + (RING_GAP + RING_W) * 2;

export interface ColorPickerProps {
  value: AlarmColor;
  onChange: (c: AlarmColor) => void;
}

/** Restrained row of 6 mineral pin swatches. */
export function ColorPicker({ value, onChange }: ColorPickerProps) {
  return (
    <View style={styles.colorRow} accessibilityRole="radiogroup" accessibilityLabel="Tono del pin">
      {alarmColors.map((c) => (
        <ColorDot
          key={c}
          color={c}
          selected={c === value}
          onPress={() => {
            if (c === value) return;
            haptic.selection();
            onChange(c);
          }}
        />
      ))}
    </View>
  );
}

function ColorDot({
  color,
  selected,
  onPress,
}: {
  color: AlarmColor;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const ring = useSharedValue(selected ? 1 : 0);

  useEffect(() => {
    ring.set(withSpring(selected ? 1 : 0, { duration: 280, dampingRatio: 0.88 }));
  }, [selected, ring]);

  const ringStyle = useAnimatedStyle(() => ({
    opacity: ring.get(),
    transform: [{ scale: 0.88 + ring.get() * 0.12 }],
  }));

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityLabel={alarmColorLabels[color]}
      accessibilityState={{ selected }}
      style={styles.dotWrap}>
      <Animated.View style={[styles.ring, { borderColor: colors[color] }, ringStyle]} />
      <View style={[styles.dot, { backgroundColor: colors[color] }]} />
    </Pressable>
  );
}

/** Open hairline container for pickers — zero card box or shadow. */
export function PickerCard({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View
      style={[styles.openGroup, { borderTopColor: colors.line, borderBottomColor: colors.line }]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.sm },
  cell: { alignItems: 'center' },
  tile: {
    width: TILE,
    height: TILE,
    borderRadius: radius.sm + 1,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 2 },
  dotWrap: {
    width: 44,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
    width: RING,
    height: RING,
    borderRadius: RING / 2,
    borderWidth: RING_W,
  },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2 },
  openGroup: {
    paddingVertical: space.md,
    borderTopWidth: hairline,
    borderBottomWidth: hairline,
  },
});
