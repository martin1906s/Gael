import { BlurView } from 'expo-blur';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from './app-text';
import { GaelMark } from './brand-mark';
import { useTheme } from '@/theme/use-theme';
import { hairline, space } from '@/theme/tokens';

/** Height of the compact navigation bar (below the status bar). */
export const BAR_HEIGHT = 52;
/** Screen side margin used by every top-level screen. */
export const SCREEN_MARGIN = 20;
/** Scroll range over which the large title hands over to the inline bar title. */
const COLLAPSE_START = 28;
const COLLAPSE_END = 52;

/** Scroll offset + handler + top padding for a screen with a collapsing large title. */
export function useLargeHeader() {
  const insets = useSafeAreaInsets();
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.set(e.contentOffset.y);
  });
  return { scrollY, onScroll, contentTop: insets.top + BAR_HEIGHT };
}

export interface GlassHeaderProps {
  scrollY: SharedValue<number>;
  title: string;
  /** Render the miniature Gael isotipo next to the collapsed inline title. */
  showBrandMark?: boolean;
  left?: ReactNode;
  right?: ReactNode;
}

/**
 * iOS navigation bar: transparent at rest; once content scrolls under it the
 * material and hairline separator crossfade in (static BlurView, never an
 * animated intensity) and the inline title rises into place.
 */
export function GlassHeader({ scrollY, title, showBrandMark, left, right }: GlassHeaderProps) {
  const insets = useSafeAreaInsets();
  const { colors, dark } = useTheme();

  const material = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.get(), [COLLAPSE_START - 20, COLLAPSE_END - 8], [0, 1], Extrapolation.CLAMP),
  }));
  const inlineTitle = useAnimatedStyle(() => {
    const p = interpolate(scrollY.get(), [COLLAPSE_START, COLLAPSE_END], [0, 1], Extrapolation.CLAMP);
    return { opacity: p, transform: [{ translateY: (1 - p) * 4 }] };
  });

  return (
    <View pointerEvents="box-none" style={[styles.bar, { paddingTop: insets.top, height: insets.top + BAR_HEIGHT }]}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, material]}>
        <BlurView
          tint={dark ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'}
          intensity={90}
          style={StyleSheet.absoluteFill}
        />
        <View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: colors.paper, opacity: Platform.OS === 'ios' ? 0.5 : 0.92 },
          ]}
        />
        <View style={[styles.separator, { backgroundColor: dark ? colors.line : 'rgba(0,0,0,0.12)' }]} />
      </Animated.View>
      <View pointerEvents="box-none" style={styles.row}>
        <View style={styles.side}>{left}</View>
        <Animated.View pointerEvents="none" style={[styles.center, inlineTitle]}>
          {showBrandMark ? <GaelMark size={17} variant="glyph" /> : null}
          <AppText variant="headline" numberOfLines={1}>
            {title}
          </AppText>
        </Animated.View>
        <View style={[styles.side, styles.sideRight]}>{right}</View>
      </View>
    </View>
  );
}

export interface LargeTitleProps {
  scrollY: SharedValue<number>;
  title: string;
  /** Secondary line under the title (inkSoft). */
  subtitle?: string;
  /** Small uppercase line above the title (e.g. today's date). */
  eyebrow?: string;
}

/** Large title living in the scroll content; fades under the bar and stretches on overscroll like iOS. */
export function LargeTitle({ scrollY, title, subtitle, eyebrow }: LargeTitleProps) {
  const { colors } = useTheme();
  const style = useAnimatedStyle(() => {
    const y = scrollY.get();
    return {
      opacity: interpolate(y, [0, COLLAPSE_END - 6], [1, 0], Extrapolation.CLAMP),
      transform: [{ scale: interpolate(y, [-140, 0], [1.08, 1], Extrapolation.CLAMP) }],
    };
  });
  return (
    <Animated.View style={[styles.large, { transformOrigin: 'left center' }, style]}>
      {eyebrow ? (
        <AppText variant="overline" color={colors.inkMuted}>
          {eyebrow.toUpperCase()}
        </AppText>
      ) : null}
      <AppText variant="largeTitle" accessibilityRole="header" numberOfLines={1}>
        {title}
      </AppText>
      {subtitle ? (
        <AppText variant="body" color={colors.inkSoft}>
          {subtitle}
        </AppText>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10 },
  separator: { position: 'absolute', left: 0, right: 0, bottom: 0, height: hairline },
  row: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.lg,
  },
  side: { minWidth: 44, flexDirection: 'row', alignItems: 'center', gap: space.md, zIndex: 1 },
  sideRight: { justifyContent: 'flex-end' },
  center: {
    position: 'absolute',
    left: 100,
    right: 100,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  large: { paddingHorizontal: SCREEN_MARGIN, paddingTop: space.xs, paddingBottom: space.xl, gap: 2 },
});
