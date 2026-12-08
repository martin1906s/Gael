import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Icon, type IconName } from './icon';
import { useTheme } from '@/theme/use-theme';
import type { AlarmColor, Palette } from '@/theme/tokens';

export interface IconTileProps {
  icon: IconName;
  /** Glyph tint (soft style) or tile color (solid style). */
  color: string;
  /** Pass a soft background to get a tinted tile (colored glyph); omit for a solid tile with a white glyph. */
  background?: string;
  /** Tile edge (default 32). */
  size?: number;
  iconSize?: number;
  style?: StyleProp<ViewStyle>;
}

/** Rounded-square icon tile, like iOS Settings (solid) or Reminders lists (soft). */
export function IconTile({ icon, color, background, size = 32, iconSize, style }: IconTileProps) {
  const solid = !background;
  return (
    <View
      style={[
        styles.tile,
        {
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.27),
          backgroundColor: background ?? color,
        },
        style,
      ]}>
      <Icon
        name={icon}
        size={iconSize ?? Math.round(size * (solid ? 0.6 : 0.5))}
        color={solid ? '#FFFFFF' : color}
        strokeWidth={2}
      />
    </View>
  );
}

/** Theme-aware pair of strong + soft colors for an alarm color key. */
export function alarmTint(colors: Palette, color: AlarmColor) {
  return { tint: colors[color], soft: colors[`${color}Soft`] };
}

/** Hook form of `alarmTint`. */
export function useAlarmTint(color: AlarmColor) {
  const { colors } = useTheme();
  return alarmTint(colors, color);
}

const styles = StyleSheet.create({
  tile: { alignItems: 'center', justifyContent: 'center', borderCurve: 'continuous' },
});
