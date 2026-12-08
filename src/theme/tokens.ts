/**
 * Avísame design tokens — "calm precision".
 * Apple-inspired: neutral grouped backgrounds, hairline separators,
 * soft layered shadows, Inter type with tight display tracking,
 * a single confident accent and muted, sophisticated pin colors.
 * No outlines, no sticker shadows, no emoji.
 */
import { Platform, StyleSheet } from 'react-native';

export const palette = {
  ink: '#0B0B12', // primary text
  inkSoft: '#4A4A55', // secondary text
  inkMuted: '#8E8E98', // tertiary text / placeholders
  paper: '#F4F4F7', // grouped app background
  card: '#FFFFFF', // elevated surfaces
  elevated: '#FFFFFF',
  line: '#E6E6EC', // hairline separators
  fill: '#ECECF1', // neutral control fill (segmented, tracks)

  accent: '#2F6BFF', // brand accent
  accentSoft: '#E6EEFF',

  // Pin colors (keys are persisted with alarms — keep names stable)
  sky: '#2F6BFF',
  skySoft: '#E6EEFF',
  mint: '#12B886',
  mintSoft: '#DFF6EE',
  coral: '#F0444F',
  coralSoft: '#FDE6E8',
  sun: '#F59F0B',
  sunSoft: '#FEF1DA',
  grape: '#7C5CFA',
  grapeSoft: '#EEE9FF',
  bubble: '#475569', // graphite
  bubbleSoft: '#E8EBF0',

  success: '#12B886',
  danger: '#F0444F',
  warning: '#F59F0B',
} as const;

export const darkPalette = {
  ...palette,
  ink: '#F5F5F7',
  inkSoft: '#B4B4BE',
  inkMuted: '#7C7C86',
  paper: '#000000',
  card: '#151518',
  elevated: '#1E1E23',
  line: '#26262C',
  fill: '#232329',
  accent: '#4C82FF',
  accentSoft: '#15213D',
  sky: '#4C82FF',
  skySoft: '#15213D',
  mintSoft: '#0E2C23',
  coralSoft: '#351416',
  sunSoft: '#33240A',
  grapeSoft: '#231B3D',
  bubble: '#94A3B8',
  bubbleSoft: '#1E232B',
} as const;

export type Palette = { [K in keyof typeof palette]: string };

/** Colors a user can pick for an alarm pin (persisted keys). */
export const alarmColors = ['sky', 'mint', 'coral', 'sun', 'grape', 'bubble'] as const;
export type AlarmColor = (typeof alarmColors)[number];

export const alarmColorLabels: Record<AlarmColor, string> = {
  sky: 'Azul',
  mint: 'Verde',
  coral: 'Rojo',
  sun: 'Ámbar',
  grape: 'Violeta',
  bubble: 'Grafito',
};

export const radius = { sm: 10, md: 14, lg: 20, xl: 28, pill: 999 } as const;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

/** Hairline border width (separators, subtle card edges). */
export const hairline = StyleSheet.hairlineWidth;
/** @deprecated kept for compatibility — equals hairline. */
export const stroke = hairline;

export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  black: 'Inter_800ExtraBold',
} as const;

/** Apple-like type scale (sizes follow iOS Dynamic Type "Large"). */
export const type = {
  hero: { fontFamily: fonts.bold, fontSize: 40, lineHeight: 46, letterSpacing: -1.2 },
  largeTitle: { fontFamily: fonts.bold, fontSize: 34, lineHeight: 41, letterSpacing: -0.9 },
  title: { fontFamily: fonts.bold, fontSize: 26, lineHeight: 32, letterSpacing: -0.6 },
  headline: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 22, letterSpacing: -0.3 },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 22, letterSpacing: -0.2 },
  bodyBold: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 22, letterSpacing: -0.2 },
  callout: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 20, letterSpacing: -0.2 },
  caption: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 17, letterSpacing: -0.05 },
  overline: { fontFamily: fonts.semibold, fontSize: 12, lineHeight: 16, letterSpacing: 0.6 },
  mono: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20, letterSpacing: 0, fontVariant: ['tabular-nums'] as ('tabular-nums')[] },
} as const;

/** Layered soft shadow (Apple-style elevation). level 1 = cards, 2 = floating, 3 = sheets/modals. */
export const elevation = (level: 1 | 2 | 3 = 1) =>
  Platform.select({
    ios: {
      shadowColor: '#0B0B12',
      shadowOffset: { width: 0, height: level * 4 },
      shadowOpacity: 0.05 + level * 0.025,
      shadowRadius: level * 8,
    },
    android: { elevation: level * 3 },
    default: {},
  });

/** @deprecated use elevation(). Kept so older code compiles; now a soft shadow. */
export const cartoonShadow = (_color?: string, _offset?: number) => elevation(1);
export const softShadow = elevation(2);

/** Reanimated spring presets (Apple-like: critically damped, quick). */
export const springs = {
  snappy: { damping: 22, stiffness: 300, mass: 0.8 },
  gentle: { damping: 24, stiffness: 160, mass: 1 },
  bouncy: { damping: 14, stiffness: 200, mass: 0.9 },
  press: { damping: 20, stiffness: 450, mass: 0.6 },
} as const;

/** Durations (ms) for timing-based motion. */
export const durations = { fast: 160, base: 240, slow: 420 } as const;
