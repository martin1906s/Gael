/**
 * Avísame design tokens — minimal cartoon × Apple.
 * Soft pastel surfaces, thick friendly outlines, rounded Nunito type,
 * generous radii and spring-driven motion.
 */
import { Platform } from 'react-native';

export const palette = {
  ink: '#1D1B2F', // cartoon outline / primary text
  inkSoft: '#5B5874',
  inkMuted: '#9A97B0',
  paper: '#FFF9F1', // warm app background
  card: '#FFFFFF',
  line: '#ECE6DA',

  sky: '#5B8CFF', // primary
  skySoft: '#E3EBFF',
  mint: '#3DD9A4', // active / success
  mintSoft: '#DDF8EE',
  coral: '#FF6B5B', // alarm / danger
  coralSoft: '#FFE3DF',
  sun: '#FFC94A', // warning / highlight
  sunSoft: '#FFF2CC',
  grape: '#A07CFF',
  grapeSoft: '#EEE6FF',
  bubble: '#FF8FC7',
  bubbleSoft: '#FFE4F2',
} as const;

export const darkPalette = {
  ...palette,
  ink: '#F4F1FF',
  inkSoft: '#C4C0DA',
  inkMuted: '#8784A0',
  paper: '#14131F',
  card: '#1F1E2E',
  line: '#2E2C42',
  skySoft: '#22294A',
  mintSoft: '#173A31',
  coralSoft: '#3D1F1F',
  sunSoft: '#3A321A',
  grapeSoft: '#2C2347',
  bubbleSoft: '#3A1F30',
} as const;

export type Palette = { [K in keyof typeof palette]: string };

/** Colors a user can pick for an alarm pin. */
export const alarmColors = ['sky', 'mint', 'coral', 'sun', 'grape', 'bubble'] as const;
export type AlarmColor = (typeof alarmColors)[number];

/** Emojis a user can pick for an alarm pin. */
export const alarmEmojis = ['📍', '🏠', '🏢', '🚉', '🚌', '🛒', '🏫', '☕️', '🏋️', '🌳', '🏖️', '✈️'] as const;

export const radius = { sm: 12, md: 18, lg: 26, xl: 34, pill: 999 } as const;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

/** Cartoon outline width used across cards, buttons and pins. */
export const stroke = 2.5;

export const fonts = {
  regular: 'Nunito_500Medium',
  semibold: 'Nunito_700Bold',
  bold: 'Nunito_800ExtraBold',
  black: 'Nunito_900Black',
} as const;

export const type = {
  hero: { fontFamily: fonts.black, fontSize: 40, lineHeight: 44, letterSpacing: -0.8 },
  title: { fontFamily: fonts.black, fontSize: 28, lineHeight: 32, letterSpacing: -0.4 },
  headline: { fontFamily: fonts.bold, fontSize: 20, lineHeight: 24, letterSpacing: -0.2 },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 22 },
  bodyBold: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 22 },
  caption: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 16, letterSpacing: 0.1 },
} as const;

/** Offset "sticker" shadow: solid ink block under the element (cartoon depth). */
export const cartoonShadow = (color: string = palette.ink, offset = 4) =>
  Platform.select({
    ios: { shadowColor: color, shadowOffset: { width: 0, height: offset }, shadowOpacity: 1, shadowRadius: 0 },
    android: { elevation: 0 },
    default: {},
  });

/** Soft Apple-style ambient shadow. */
export const softShadow = Platform.select({
  ios: { shadowColor: '#1D1B2F', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.12, shadowRadius: 24 },
  android: { elevation: 6 },
  default: {},
});

/** Reanimated spring presets (Apple-like: critically damped, quick). */
export const springs = {
  snappy: { damping: 18, stiffness: 260, mass: 0.8 },
  gentle: { damping: 20, stiffness: 140, mass: 1 },
  bouncy: { damping: 11, stiffness: 180, mass: 0.9 },
  press: { damping: 15, stiffness: 400, mass: 0.6 },
} as const;
