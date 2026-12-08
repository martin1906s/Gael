import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme/use-theme';
import { elevation as shadow, hairline, radius as radii } from '@/theme/tokens';

export interface CardProps {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Style of the inner (clipped) face: padding, background… */
  contentStyle?: StyleProp<ViewStyle>;
  /** Background override (defaults to the card surface). */
  color?: string;
  /**
   * Soft shadow level in light mode (default 1). 0 = flat; 2–3 for floating surfaces.
   * Dark mode always uses a hairline edge instead.
   */
  elevation?: 0 | 1 | 2 | 3;
  /** @deprecated sticker depth from v1 — ignored. */
  depth?: number;
  radius?: number;
}

/** @deprecated the sticker plate is gone; returns a transparent color so legacy call sites render nothing. */
export function usePlateColor() {
  return 'transparent';
}

/**
 * Surface card: white on the grouped background, 20pt continuous corners,
 * no outline in light mode, a hairline edge in dark mode where shadows don't read.
 */
export function Card({ children, style, contentStyle, color, elevation = 1, radius = radii.lg }: CardProps) {
  const { colors, dark } = useTheme();
  const bg = color ?? colors.card;
  return (
    <View
      style={[
        { borderRadius: radius, backgroundColor: bg, borderCurve: 'continuous' },
        elevation > 0 && !dark ? shadow(elevation as 1 | 2 | 3) : null,
        style,
      ]}>
      <View
        style={[
          styles.face,
          { borderRadius: radius, backgroundColor: bg },
          dark && { borderWidth: hairline, borderColor: colors.line },
          contentStyle,
        ]}>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  face: { overflow: 'hidden', borderCurve: 'continuous' },
});
