import { Children, isValidElement, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { AppText } from './app-text';
import { Icon, type IconName } from './icon';
import type { AlarmColor } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';
import { hairline, space } from '@/theme/tokens';

const ICON_COL = 24;
const GAP = 12;
/** Separator inset that aligns with the title when rows have a leading icon. */
export const LIST_INSET_ICON = ICON_COL + GAP;

export interface ListSectionProps {
  /** Small uppercase header above the group. */
  header?: string;
  /** Explanatory footnote under the group. */
  footer?: ReactNode;
  children: ReactNode;
  /** Separator left inset (default aligns with titles of rows with icons; pass 0 for full width). */
  inset?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Open architectural section (no boxed card wrapper):
 * sits directly on the canvas with clean top, bottom, and inset hairline dividers.
 */
export function ListSection({ header, footer, children, inset = LIST_INSET_ICON, style }: ListSectionProps) {
  const { colors } = useTheme();
  const rows = Children.toArray(children).filter(isValidElement);
  return (
    <View style={[styles.section, style]}>
      {header ? (
        <AppText variant="overline" color={colors.inkMuted}>
          {header.toUpperCase()}
        </AppText>
      ) : null}
      <View
        style={[
          styles.group,
          { borderTopColor: colors.line, borderBottomColor: colors.line },
        ]}>
        {rows.map((row, i) => (
          <View key={row.key ?? i}>
            {i > 0 ? (
              <View
                style={[styles.separator, { marginLeft: inset, backgroundColor: colors.line }]}
              />
            ) : null}
            {row}
          </View>
        ))}
      </View>
      {footer ? (
        typeof footer === 'string' ? (
          <AppText variant="caption" color={colors.inkMuted}>
            {footer}
          </AppText>
        ) : (
          <View>{footer}</View>
        )
      ) : null}
    </View>
  );
}

export interface ListRowProps {
  title: string;
  subtitle?: string;
  /** Clean monochrome glyph (no cartoon colored square). */
  icon?: IconName;
  /** Kept for compatibility; monochrome by default unless destructive. */
  iconTone?: AlarmColor | 'accent' | 'neutral';
  /** Secondary value on the right (inkMuted). */
  value?: string;
  /** Custom trailing accessory (switch, badge…). */
  trailing?: ReactNode;
  onPress?: () => void;
  /** Show a disclosure chevron. Defaults to true when pressable without trailing. */
  chevron?: boolean;
  /** Small external-link glyph instead of the chevron. */
  external?: boolean;
  /** Title color for action rows. */
  tint?: string;
  destructive?: boolean;
  loading?: boolean;
  disabled?: boolean;
  /** Extra content rendered under the row header (sliders, segmented controls). */
  children?: ReactNode;
  accessibilityLabel?: string;
}

/** Open architectural list row: crisp monochrome icon, clear hierarchy, subtle press highlight. */
export function ListRow({
  title,
  subtitle,
  icon,
  iconTone = 'neutral',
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
  const glyphColor = destructive
    ? colors.danger
    : iconTone === 'accent'
      ? colors.accent
      : iconTone === 'neutral'
        ? colors.inkSoft
        : colors[iconTone];

  const head = (
    <View style={styles.head}>
      {icon ? (
        <View style={styles.iconCol}>
          <Icon name={icon} size={19} color={glyphColor} strokeWidth={1.95} />
        </View>
      ) : null}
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
        <AppText variant="callout" tabular color={colors.inkMuted} numberOfLines={1} style={styles.value}>
          {value}
        </AppText>
      ) : null}
      {loading ? <ActivityIndicator size="small" color={colors.inkMuted} /> : trailing}
      {showChevron ? <Icon name="forward" size={17} color={colors.inkMuted} strokeWidth={2} /> : null}
      {external ? <Icon name="arrowUpRight" size={17} color={colors.inkMuted} strokeWidth={2} /> : null}
    </View>
  );

  return (
    <View>
      {onPress ? (
        <Pressable
          onPress={onPress}
          disabled={disabled || loading}
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel ?? title}
          accessibilityHint={subtitle}
          style={({ pressed }) => [
            styles.pressable,
            pressed && {
              backgroundColor: dark ? 'rgba(255,255,255,0.05)' : 'rgba(9,9,13,0.035)',
            },
            disabled && { opacity: 0.4 },
          ]}>
          {head}
        </Pressable>
      ) : (
        <View style={styles.pressable} accessible={!children} accessibilityLabel={accessibilityLabel}>
          {head}
        </View>
      )}
      {children ? (
        <View style={[styles.extra, icon ? { paddingLeft: LIST_INSET_ICON } : null]}>
          {children}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.sm },
  group: {
    borderTopWidth: hairline,
    borderBottomWidth: hairline,
  },
  separator: { height: hairline },
  pressable: { minHeight: 50, justifyContent: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', gap: GAP, paddingVertical: 11 },
  iconCol: { width: ICON_COL, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 2 },
  value: { flexShrink: 0, maxWidth: '50%' },
  extra: { paddingBottom: 14 },
});
