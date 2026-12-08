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
import { useSheetColors } from './fields';
import { Icon } from '@/components/ui/icon';
import { alarmIconLabels, alarmIcons, type AlarmIcon } from '@/theme/alarm-icons';
import {
  alarmColorLabels,
  alarmColors,
  elevation,
  hairline,
  radius,
  space,
  type AlarmColor,
} from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

const POP = {
  duration: 380,
  dampingRatio: 0.62,
  reduceMotion: ReduceMotion.System,
} as const;

/** "#RRGGBB" + alpha -> "rgba(...)". */
function tintAlpha(hex: string, alpha: number): string {
  const h = hex.replace('#', '');
  if (h.length !== 6) return hex;
  const n = parseInt(h, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/* ----------------------------------------------------------------- Icon */

const TILE = 44;
const MIN_GAP = 8;

export interface IconPickerProps {
  value: AlarmIcon;
  /** Resolved alarm color, used to tint the selected tile. */
  color: string;
  onChange: (icon: AlarmIcon) => void;
}

/** Grid of rounded-square tiles with place glyphs; evenly distributed columns. */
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
              <IconTile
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

function IconTile({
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
  const softBg = tintAlpha(color, dark ? 0.24 : 0.14);

  useEffect(() => {
    if (selected) scale.set(withSequence(withTiming(0.9, { duration: 90 }), withSpring(1, POP)));
  }, [selected, scale]);

  const style = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }],
  }));

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => scale.set(withTiming(0.94, { duration: 100 }))}
      onPressOut={() => {
        if (!selected) scale.set(withSpring(1, POP));
      }}
      accessibilityRole="radio"
      accessibilityLabel={alarmIconLabels[icon]}
      accessibilityState={{ selected }}
      hitSlop={2}>
      <Animated.View
        style={[
          styles.tile,
          {
            backgroundColor: selected ? softBg : colors.fill,
            borderColor: selected ? tintAlpha(color, 0.45) : 'transparent',
          },
          style,
        ]}>
        <Icon name={icon} size={21} color={selected ? color : colors.inkSoft} strokeWidth={2} />
      </Animated.View>
    </Pressable>
  );
}

/* ----------------------------------------------------------------- Color */

const DOT = 28;
const RING_GAP = 3;
const RING_W = 2;
const RING = DOT + (RING_GAP + RING_W) * 2;

export interface ColorPickerProps {
  value: AlarmColor;
  onChange: (c: AlarmColor) => void;
}

/** Row of color swatches; selected gets an offset ring like iOS Reminders. */
export function ColorPicker({ value, onChange }: ColorPickerProps) {
  return (
    <View style={styles.colorRow} accessibilityRole="radiogroup" accessibilityLabel="Color">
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
    ring.set(withSpring(selected ? 1 : 0, { duration: 300, dampingRatio: 0.85 }));
  }, [selected, ring]);

  const ringStyle = useAnimatedStyle(() => ({
    opacity: ring.get(),
    transform: [{ scale: 0.86 + ring.get() * 0.14 }],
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

/** Wraps a picker in an inset card with comfortable padding. */
export function PickerCard({ children }: { children: ReactNode }) {
  const sc = useSheetColors();
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: sc.row,
          borderColor: sc.cardEdge,
          borderWidth: sc.dark ? hairline : 0,
        },
        sc.dark ? null : elevation(1),
      ]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.md },
  cell: { alignItems: 'center' },
  tile: {
    width: TILE,
    height: TILE,
    borderRadius: radius.md - 2,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorRow: { flexDirection: 'row', justifyContent: 'space-between' },
  dotWrap: {
    width: 44,
    height: 44,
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
  card: { borderRadius: radius.lg, padding: space.lg },
});
