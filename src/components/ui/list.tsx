import { Children, isValidElement, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { AppText } from './app-text';
import { Icon, type IconName } from './icon';
import { IconTile } from './icon-tile';
import type { AlarmColor } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';
import { hairline, radius, space } from '@/theme/tokens';

const ROW_PAD = 16;
const TILE = 32;
/** Separator inset that aligns with the title when rows have an icon tile. */
export const LIST_INSET_ICON = ROW_PAD + TILE + 14;

export interface ListSectionProps {
  /** Small uppercase header above the group. */
  header?: string;
  /** Explanatory footnote under the group. */
  footer?: ReactNode;
  children: ReactNode;
  /** Separator left inset (default aligns with titles of rows with icons; pass 16 for rows without). */
  inset?: number;
  style?: StyleProp<ViewStyle>;
}

/** iOS inset grouped section: rounded card with hairline separators between rows. */
export function ListSection({ header, footer, children, inset = LIST_INSET_ICON, style }: ListSectionProps) {
  const { colors, dark } = useTheme();
  const rows = Children.toArray(children).filter(isValidElement);
  return (
    <View style={[styles.section, style]}>
      {header ? (
        <AppText variant="overline" color={colors.inkMuted} style={styles.header}>
          {header.toUpperCase()}
        </AppText>
      ) : null}
      <View
        style={[
          styles.group,
          { backgroundColor: colors.card },
          dark && { borderWidth: hairline, borderColor: colors.line },
        ]}>
        {rows.map((row, i) => (
          <View key={row.key ?? i}>
            {i > 0 ? <View style={[styles.separator, { marginLeft: inset, backgroundColor: colors.line }]} /> : null}
            {row}
          </View>
        ))}
      </View>
      {footer ? (
        typeof footer === 'string' ? (
          <AppText variant="caption" color={colors.inkMuted} style={styles.footer}>
            {footer}
          </AppText>
        ) : (
          <View style={styles.footer}>{footer}</View>
        )
      ) : null}
    </View>
  );
}

export interface ListRowProps {
  title: string;
  subtitle?: string;
  /** Icon shown in a soft rounded tile. */
  icon?: IconName;
  /** Tile tone: an alarm color key or 'accent' (default). Glyph uses the color, tile its soft variant. */
  iconTone?: AlarmColor | 'accent' | 'neutral';
  /** Secondary value on the right (inkSoft). */
  value?: string;
  /** Custom trailing accessory (switch, badge…). */
  trailing?: ReactNode;
  onPress?: () => void;
  /** Show a disclosure chevron. Defaults to true when pressable without trailing. */
  chevron?: boolean;
  /** Small external-link glyph instead of the chevron. */
  external?: boolean;
  /** Title color for action rows (e.g. accent). */
  tint?: string;
  destructive?: boolean;
  loading?: boolean;
  disabled?: boolean;
  /** Extra content rendered under the row header (sliders, segmented controls). */
  children?: ReactNode;
  accessibilityLabel?: string;
}

/** A single row of an inset grouped list. Pressed rows highlight (no scale), like iOS. */
export function ListRow({
  title,
  subtitle,
  icon,
  iconTone = 'accent',
  value,
  trailing,
  onPress,
  chevron,
  external,
  tint,
  destructive,
  loading,
  disabled,
  children,
  accessibilityLabel,
}: ListRowProps) {
  const { colors, dark } = useTheme();
  const showChevron = chevron ?? (!!onPress && !trailing && !external);
  const titleColor = destructive ? colors.danger : (tint ?? colors.ink);
  const tone = destructive
    ? { fg: colors.danger, bg: colors.coralSoft }
    : iconTone === 'accent'
      ? { fg: colors.accent, bg: colors.accentSoft }
      : iconTone === 'neutral'
        ? { fg: colors.inkSoft, bg: colors.fill }
        : { fg: colors[iconTone], bg: colors[`${iconTone}Soft`] };

  const head = (
    <View style={styles.head}>
      {icon ? <IconTile icon={icon} color={tone.fg} background={tone.bg} size={TILE} iconSize={18} /> : null}
      <View style={styles.text}>
        <AppText variant="body" color={titleColor} numberOfLines={1}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="caption" color={colors.inkSoft} numberOfLines={2}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {value ? (
        <AppText variant="body" color={colors.inkMuted} numberOfLines={1} style={styles.value}>
          {value}
        </AppText>
      ) : null}
      {loading ? <ActivityIndicator size="small" color={colors.inkMuted} /> : trailing}
      {showChevron ? <Icon name="forward" size={18} color={colors.inkMuted} strokeWidth={2.2} /> : null}
      {external ? <Icon name="arrowUpRight" size={18} color={colors.inkMuted} strokeWidth={2.2} /> : null}
    </View>
  );

  return (
    <View style={styles.row}>
      {onPress ? (
        <Pressable
          onPress={onPress}
          disabled={disabled || loading}
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel ?? title}
          accessibilityHint={subtitle}
          style={({ pressed }) => [
            styles.pressable,
            pressed && { backgroundColor: dark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)' },
            disabled && { opacity: 0.4 },
          ]}>
          {head}
        </Pressable>
      ) : (
        <View style={styles.pressable} accessible={!children} accessibilityLabel={accessibilityLabel}>
          {head}
        </View>
      )}
      {children ? <View style={styles.extra}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.sm },
  header: { paddingHorizontal: ROW_PAD },
  group: { borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' },
  separator: { height: hairline },
  footer: { paddingHorizontal: ROW_PAD },
  row: {},
  pressable: { paddingHorizontal: ROW_PAD, minHeight: 52, justifyContent: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 11 },
  text: { flex: 1, gap: 2 },
  value: { flexShrink: 0, maxWidth: '50%' },
  extra: { paddingHorizontal: ROW_PAD, paddingBottom: 14 },
});
