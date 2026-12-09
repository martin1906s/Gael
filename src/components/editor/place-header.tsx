import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';

import { SHEET_MARGIN } from './fields';
import { AppText } from '@/components/ui/app-text';
import { Icon } from '@/components/ui/icon';
import type { AlarmIcon } from '@/theme/alarm-icons';
import { fonts, hairline, radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

export interface PlaceHeaderProps {
  icon: AlarmIcon;
  /** Alarm color (resolved). */
  color: string;
  /** Soft variant of the alarm color for the tile background. */
  soft: string;
  title: string;
  subtitle?: string;
  /** e.g. "En destino" — null hides it. */
  distance: string | null;
  loading?: boolean;
  expanded?: boolean;
  onToggleExpand?: () => void;
  /** Shown when expanded so the modal can be closed directly without collapsing first. */
  onClose?: () => void;
}

/**
 * Apple Maps place-card header:
 * tappable icon badge, cross-fading place name, locality/status,
 * and an explicit "Opciones / Mapa" toggle pill so sheet expansion is unmistakable.
 */
export function PlaceHeader({
  icon,
  color,
  soft,
  title,
  subtitle,
  distance,
  loading,
  expanded = false,
  onToggleExpand,
  onClose,
}: PlaceHeaderProps) {
  const { colors } = useTheme();
  const meta = [subtitle, distance].filter(Boolean).join('  ·  ');

  return (
    <View style={styles.root}>
      <Pressable
        disabled={!onToggleExpand}
        onPress={onToggleExpand}
        accessibilityRole={onToggleExpand ? 'button' : undefined}
        accessibilityLabel="Cambiar icono y opciones"
        style={[styles.tile, { backgroundColor: soft }]}>
        <Icon name={icon} size={21} color={color} strokeWidth={2} />
      </Pressable>

      <View style={styles.texts}>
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

      <View style={styles.trailing}>
        {onToggleExpand ? (
          <Pressable
            onPress={onToggleExpand}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={expanded ? 'Ver mapa completo' : 'Mostrar todas las opciones'}
            style={({ pressed }) => [
              styles.togglePill,
              {
                backgroundColor: colors.fill,
                borderColor: colors.line,
                opacity: pressed ? 0.72 : 1,
              },
            ]}>
            <AppText variant="caption" color={colors.ink} style={styles.toggleText}>
              {expanded ? 'Mapa' : 'Opciones'}
            </AppText>
            <View style={!expanded ? styles.chevronUp : undefined}>
              <Icon name="down" size={14} color={colors.inkSoft} strokeWidth={2.3} />
            </View>
          </Pressable>
        ) : null}

        {expanded && onClose ? (
          <Pressable
            onPress={onClose}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Cerrar editor"
            style={({ pressed }) => [
              styles.closeCircle,
              {
                backgroundColor: colors.fill,
                borderColor: colors.line,
                opacity: pressed ? 0.68 : 1,
              },
            ]}>
            <Icon name="close" size={15} color={colors.inkSoft} strokeWidth={2.3} />
          </Pressable>
        ) : null}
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
    paddingBottom: space.md,
  },
  tile: {
    width: 42,
    height: 42,
    borderRadius: radius.md - 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: { flex: 1, minHeight: 42, justifyContent: 'center', gap: 2 },
  trailing: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  togglePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 32,
    paddingHorizontal: 11,
    borderRadius: radius.pill,
    borderWidth: hairline,
  },
  closeCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleText: { fontFamily: fonts.semibold },
  chevronUp: { transform: [{ rotate: '180deg' }] },
});
