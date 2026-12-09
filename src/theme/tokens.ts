/**
 * Gael design tokens — "silent precision".
 * Apple first-party inspired: open alabaster/OLED-black canvas, whisper-thin
 * hairlines instead of card clutter, tight optical display tracking,
 * monochrome-first hierarchy, one deep sapphire accent, and muted mineral pin tones.
 */
import { Platform, StyleSheet } from 'react-native';

export const BRAND = {
  name: 'Gael',
  slogan: 'Tu destino te despierta.',
  descriptor: 'Precisión silenciosa en cada llegada.',
} as const;

/**
 * Launch stage (native splash + animated intro). `background` and `markSize`
 * MUST match the expo-splash-screen entry in app.json (backgroundColor /
 * imageWidth) so the intro picks up the native splash without a visible jump.
 */
export const launch = {
  background: '#0B101D',
  markSize: 128,
  aurora: '#3B6FF7',
  pulse: '#7DA4FF',
  ink: '#F5F5F7',
  inkSoft: '#A1A1AC',
} as const;

export const palette = {
  ink: '#09090D', // primary obsidian text
  inkSoft: '#52525C', // secondary graphite text
  inkMuted: '#8E8E98', // tertiary metadata / placeholders
  paper: '#FAFAFC', // open editorial canvas (light alabaster, no gray heaviness)
  card: '#FFFFFF', // elevated sheets & floating surfaces
  elevated: '#FFFFFF',
  line: '#E6E6EC', // hairline dividers
  fill: '#F0F0F5', // subtle neutral control fill

  accent: '#1E4FD8', // deep optical sapphire
  accentSoft: '#EAF0FC',

  // Mineral pin tones (keys are persisted with alarms — keep names stable)
  sky: '#1E4FD8', // Zafiro
  skySoft: '#EAF0FC',
  bubble: '#383B43', // Titanio
  bubbleSoft: '#ECEDF1',
  mint: '#1B8263', // Salvia
  mintSoft: '#E5F3EE',
  grape: '#5845B5', // Índigo
  grapeSoft: '#EEEBFA',
  sun: '#B87514', // Bronce
  sunSoft: '#FAF1E3',
  coral: '#C83A44', // Carmín
  coralSoft: '#FAEAEB',

  success: '#1B8263',
  danger: '#C83A44',
  warning: '#B87514',
} as const;

export const darkPalette = {
  ...palette,
  ink: '#F5F5F7',
  inkSoft: '#A1A1AC',
  inkMuted: '#6E6E78',
  paper: '#000000', // pure OLED black canvas
  card: '#121216', // sheets & subtle grouped surfaces
  elevated: '#1B1B21',
  line: '#202026',
  fill: '#1A1A20',

  accent: '#4E80FF',
  accentSoft: '#131E3A',

  sky: '#4E80FF',
  skySoft: '#131E3A',
  bubble: '#9CA3B0',
  bubbleSoft: '#1E2026',
  mint: '#36B08A',
  mintSoft: '#102820',
  grape: '#8673EB',
  grapeSoft: '#1F1A36',
  sun: '#DF9A38',
  sunSoft: '#2B1F0D',
  coral: '#E55B65',
  coralSoft: '#2E1417',

  success: '#36B08A',
  danger: '#E55B65',
  warning: '#DF9A38',
} as const;

export type Palette = { [K in keyof typeof palette]: string };

/** Mineral tones a user can pick for an alarm pin (persisted keys, calmest first). */
export const alarmColors = ['sky', 'bubble', 'mint', 'grape', 'sun', 'coral'] as const;
export type AlarmColor = (typeof alarmColors)[number];

export const alarmColorLabels: Record<AlarmColor, string> = {
  sky: 'Zafiro',
  bubble: 'Titanio',
  mint: 'Salvia',
  grape: 'Índigo',
  sun: 'Bronce',
  coral: 'Carmín',
};

export const radius = { sm: 10, md: 14, lg: 20, xl: 28, pill: 999 } as const;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

/** Hairline border width (separators, subtle edges). */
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

/** Apple-like optical type scale (tight display tracking, comfortable body leading). */
export const type = {
  hero: { fontFamily: fonts.bold, fontSize: 40, lineHeight: 45, letterSpacing: -1.3 },
  largeTitle: { fontFamily: fonts.bold, fontSize: 32, lineHeight: 38, letterSpacing: -0.95 },
  title: { fontFamily: fonts.semibold, fontSize: 24, lineHeight: 30, letterSpacing: -0.6 },
  headline: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 22, letterSpacing: -0.32 },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 22, letterSpacing: -0.2 },
  bodyBold: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 22, letterSpacing: -0.22 },
  callout: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 19, letterSpacing: -0.15 },
  caption: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 17, letterSpacing: -0.05 },
  overline: { fontFamily: fonts.semibold, fontSize: 11, lineHeight: 15, letterSpacing: 0.7 },
  mono: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: -0.1,
    fontVariant: ['tabular-nums'] as ('tabular-nums')[],
  },
} as const;

/** Layered soft shadow — reserved for floating controls & sheets, not every row. */
export const elevation = (level: 1 | 2 | 3 = 1) =>
  Platform.select({
    ios: {
      shadowColor: '#09090D',
      shadowOffset: { width: 0, height: level === 1 ? 2 : level * 4 },
      shadowOpacity: level === 1 ? 0.04 : 0.06 + level * 0.025,
      shadowRadius: level === 1 ? 8 : level * 9,
    },
    android: { elevation: level === 1 ? 1 : level * 3 },
    default: {},
  });

/** @deprecated use elevation(). */
export const cartoonShadow = (_color?: string, _offset?: number) => elevation(1);
export const softShadow = elevation(2);

/** Reanimated spring presets (critically damped by default). */
export const springs = {
  snappy: { damping: 24, stiffness: 320, mass: 0.8 },
  gentle: { damping: 26, stiffness: 180, mass: 1 },
  bouncy: { damping: 16, stiffness: 210, mass: 0.9 },
  press: { damping: 22, stiffness: 460, mass: 0.6 },
} as const;

/** Durations (ms) for timing-based motion. */
export const durations = { fast: 150, base: 220, slow: 380 } as const;
