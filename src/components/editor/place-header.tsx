import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';

import { SHEET_MARGIN } from './fields';
import { AppText } from '@/components/ui/app-text';
import { Icon } from '@/components/ui/icon';
import type { AlarmIcon } from '@/theme/alarm-icons';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

export interface PlaceHeaderProps {
  icon: AlarmIcon;
  /** Alarm color (resolved). */
  color: string;
  /** Soft variant of the alarm color for the tile background. */
  soft: string;
  title: string;
  subtitle?: string;
  /** e.g. "Estás a 2,3 km" — null hides it. */
  distance: string | null;
  loading?: boolean;
}

/** Apple Maps place-card header: icon tile, place name, locality and live distance. */
export function PlaceHeader({
  icon,
  color,
  soft,
  title,
  subtitle,
  distance,
  loading,
}: PlaceHeaderProps) {
  const { colors } = useTheme();
  const meta = [subtitle, distance].filter(Boolean).join('  ·  ');
  return (
    <View style={styles.root}>
      <View style={[styles.tile, { backgroundColor: soft }]}>
        <Icon name={icon} size={22} color={color} strokeWidth={2} />
      </View>
      <View style={styles.texts}>
        {/* Keyed so each new address cross-fades in. */}
        <Animated.View
          key={title}
          entering={FadeIn.duration(180).reduceMotion(ReduceMotion.System)}>
          <AppText
            variant="headline"
            numberOfLines={1}
            color={loading ? colors.inkMuted : colors.ink}
            accessibilityLiveRegion="polite">
            {title}
          </AppText>
        </Animated.View>
        <AppText variant="caption" color={colors.inkMuted} numberOfLines={1}>
          {meta || ' '}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: SHEET_MARGIN,
    paddingTop: space.xs,
    paddingBottom: space.lg,
  },
  tile: {
    width: 44,
    height: 44,
    borderRadius: radius.md - 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: { flex: 1, minHeight: 44, justifyContent: 'center', gap: 2 },
});
