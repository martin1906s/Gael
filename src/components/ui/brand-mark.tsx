import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { AppText } from './app-text';
import { BRAND, fonts, hairline, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

export interface GaelMarkProps {
  /** Edge size in points. */
  size?: number;
  /**
   * 'badge' = sculpted obsidian/titanium squircle jewel (default, high visual presence).
   * 'glyph' = pure architectural duotone emblem directly on open canvas.
   */
  variant?: 'glyph' | 'badge';
  style?: StyleProp<ViewStyle>;
}

/**
 * Compound even-odd path of two offset circles:
 * Outer circle at (50, 50) r=39; inner cavity shifted 45° NE to (53.8, 46.2) r=32.2.
 * Produces a liquid-smooth 360° tapered horizon eclipse ring (12.2pt at SW → 1.4pt at NE).
 */
export const ECLIPSE_RING =
  'M 50 11 A 39 39 0 1 0 50 89 A 39 39 0 1 0 50 11 Z ' +
  'M 53.8 14 A 32.2 32.2 0 1 1 53.8 78.4 A 32.2 32.2 0 1 1 53.8 14 Z';

/**
 * Two-facet 45° North-East navigation compass dart, symmetric across x + y = 100.
 * Painted as the full silhouette (light facet) with the sapphire facet laid on top,
 * so the shared ridge never anti-aliases against the background (no hairline seam).
 * Keep in sync with MARK100 in scripts/gen-art.mjs (native splash image).
 */
export const DART_SILHOUETTE = 'M 71.5 28.5 L 28.5 45.2 L 45.2 54.8 L 54.8 71.5 Z';
export const DART_RIGHT_WING = 'M 71.5 28.5 L 45.2 54.8 L 54.8 71.5 Z';

/**
 * Gael Isotipo — "El Compás de Horizonte":
 * A continuous liquid-metal eclipse horizon cradling a 3D two-facet navigation needle
 * aimed at the 45° arrival apex.
 */
export function GaelMark({ size = 30, variant = 'badge', style }: GaelMarkProps) {
  const { colors, dark } = useTheme();

  if (variant === 'badge') {
    const borderRadius = Math.round(size * 0.245);
    return (
      <View
        style={[
          styles.badgeWrap,
          {
            width: size,
            height: size,
            borderRadius,
            borderWidth: hairline,
            borderColor: dark ? 'rgba(255,255,255,0.16)' : 'rgba(9,9,13,0.08)',
          },
          !dark && styles.badgeShadow,
          style,
        ]}
        accessible={false}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Defs>
            <LinearGradient id="gm-bg" x1="0.15" y1="0" x2="0.85" y2="1">
              <Stop offset="0" stopColor="#16213A" />
              <Stop offset="0.52" stopColor="#0B101D" />
              <Stop offset="1" stopColor="#05070D" />
            </LinearGradient>
            <RadialGradient id="gm-aurora" cx="0.74" cy="0.26" r="0.68">
              <Stop offset="0" stopColor="#3B6FF7" stopOpacity="0.5" />
              <Stop offset="0.55" stopColor="#1E4FD8" stopOpacity="0.14" />
              <Stop offset="1" stopColor="#1E4FD8" stopOpacity="0" />
            </RadialGradient>
            <LinearGradient id="gm-ring" x1="0.15" y1="0.85" x2="0.85" y2="0.15">
              <Stop offset="0" stopColor="#FFFFFF" />
              <Stop offset="0.65" stopColor="#DCE6FF" />
              <Stop offset="1" stopColor="#7CA4FF" />
            </LinearGradient>
            <LinearGradient id="gm-wing-r" x1="0.2" y1="0.2" x2="0.9" y2="0.9">
              <Stop offset="0" stopColor="#7DA5FF" />
              <Stop offset="1" stopColor="#2759E3" />
            </LinearGradient>
          </Defs>

          <Rect width="100" height="100" rx="24.5" fill="url(#gm-bg)" />
          <Rect width="100" height="100" rx="24.5" fill="url(#gm-aurora)" />

          {/* Inner radar pulse circle */}
          <Circle
            cx="52"
            cy="48"
            r="22"
            fill="none"
            stroke="#7DA4FF"
            strokeOpacity="0.2"
            strokeWidth="1.6"
          />

          {/* Sculpted 360° Eclipse Horizon */}
          <Path d={ECLIPSE_RING} fill="url(#gm-ring)" fillRule="evenodd" />

          {/* Two-facet 3D Navigation Compass Needle */}
          <Path d={DART_SILHOUETTE} fill="#FFFFFF" />
          <Path d={DART_RIGHT_WING} fill="url(#gm-wing-r)" />
        </Svg>
      </View>
    );
  }

  return (
    <View style={[{ width: size, height: size }, style]} accessible={false}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Path d={ECLIPSE_RING} fill={colors.ink} fillRule="evenodd" opacity={dark ? 0.92 : 0.88} />
        <Path d={DART_SILHOUETTE} fill={colors.ink} />
        <Path d={DART_RIGHT_WING} fill={colors.accent} />
      </Svg>
    </View>
  );
}

export interface GaelLogoProps {
  /** 'sm' for inline headers, 'md' for Home hero, 'lg' for Onboarding/About. */
  size?: 'sm' | 'md' | 'lg';
  markVariant?: 'glyph' | 'badge';
  showSlogan?: boolean;
  /** Optional override under the wordmark (e.g. live active count). */
  subtitle?: string;
  center?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Gael Logotipo: Sculptural Horizon-Compass Jewel + optical wordmark + optional slogan.
 */
export function GaelLogo({
  size = 'md',
  markVariant = 'badge',
  showSlogan = false,
  subtitle,
  center = false,
  style,
}: GaelLogoProps) {
  const { colors } = useTheme();

  const dims =
    size === 'sm'
      ? { mark: 26, font: 20, line: 24, track: -0.75, gap: 9 }
      : size === 'lg'
        ? { mark: 48, font: 36, line: 42, track: -1.35, gap: 13 }
        : { mark: 34, font: 30, line: 35, track: -1.1, gap: 11 };

  const caption = subtitle ?? (showSlogan ? BRAND.slogan : undefined);

  return (
    <View style={[center && styles.center, style]}>
      <View style={[styles.row, { gap: dims.gap }, center && styles.centerRow]}>
        <GaelMark size={dims.mark} variant={markVariant} />
        <View style={styles.wordWrap}>
          <AppText
            accessibilityRole="header"
            style={{
              fontFamily: fonts.bold,
              fontSize: dims.font,
              lineHeight: dims.line,
              letterSpacing: dims.track,
              color: colors.ink,
            }}>
            {BRAND.name}
          </AppText>
        </View>
      </View>
      {caption ? (
        <AppText
          variant={size === 'lg' ? 'callout' : 'caption'}
          color={colors.inkSoft}
          center={center}
          style={styles.slogan}>
          {caption}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  badgeWrap: { overflow: 'hidden' },
  badgeShadow: Platform.select({
    ios: {
      shadowColor: '#090F24',
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.16,
      shadowRadius: 6,
    },
    android: { elevation: 3 },
    default: {},
  }),
  row: { flexDirection: 'row', alignItems: 'center' },
  wordWrap: { flexDirection: 'row', alignItems: 'baseline' },
  center: { alignItems: 'center' },
  centerRow: { justifyContent: 'center' },
  slogan: { marginTop: space.xs + 1 },
});
