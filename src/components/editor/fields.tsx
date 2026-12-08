import { Children, Fragment, type ReactNode, type Ref } from 'react';
import {
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type TextInputInstance,
  type TextInputProps,
} from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { Icon, type IconName } from '@/components/ui/icon';
import { elevation, fonts, hairline, radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

/** Surface colors for the editor sheet (iOS grouped-sheet hierarchy). */
export function useSheetColors() {
  const { colors, dark } = useTheme();
  return {
    /** Sheet background (grouped background). */
    sheet: dark ? colors.card : colors.paper,
    /** Inset row / card background. */
    row: dark ? colors.elevated : colors.card,
    /** Pressed row. */
    rowPressed: colors.fill,
    separator: colors.line,
    grabber: colors.inkMuted,
    /** Dark mode cards get a hairline edge instead of a shadow. */
    cardEdge: dark ? colors.line : 'transparent',
    dark,
  };
}

/** Sheet content margins (DESIGN: screen margins 20). */
export const SHEET_MARGIN = space.lg + space.xs;

/** Inset grouped section: small uppercase header, content, optional footnote. */
export function Section({
  title,
  footer,
  children,
}: {
  title?: string;
  footer?: string;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.section}>
      {title ? (
        <AppText variant="overline" color={colors.inkMuted} style={styles.sectionTitle}>
          {title.toUpperCase()}
        </AppText>
      ) : null}
      {children}
      {footer ? (
        <AppText variant="caption" color={colors.inkMuted} style={styles.sectionFooter}>
          {footer}
        </AppText>
      ) : null}
    </View>
  );
}

/** Rounded inset card; separates its children with hairlines inset past the icon. */
export function InsetGroup({
  children,
  inset = space.lg,
}: {
  children: ReactNode;
  inset?: number;
}) {
  const sc = useSheetColors();
  const items = Children.toArray(children).filter(Boolean);
  return (
    <View style={[styles.groupShadow, sc.dark ? null : elevation(1)]}>
      <View
        style={[
          styles.group,
          {
            backgroundColor: sc.row,
            borderColor: sc.cardEdge,
            borderWidth: sc.dark ? hairline : 0,
          },
        ]}>
        {items.map((child, i) => (
          <Fragment key={i}>
            {i > 0 ? (
              <View
                style={[styles.separator, { marginLeft: inset, backgroundColor: sc.separator }]}
              />
            ) : null}
            {child}
          </Fragment>
        ))}
      </View>
    </View>
  );
}

/** Rounded-square icon tile at the start of rows: soft tinted background, colored glyph. */
export function RowIcon({ name, color, soft }: { name: IconName; color?: string; soft?: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.rowIcon, { backgroundColor: soft ?? colors.accentSoft }]}>
      <Icon name={name} size={20} color={color ?? colors.accent} strokeWidth={2} />
    </View>
  );
}

export interface RowProps {
  title: string;
  subtitle?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  onPress?: () => void;
  /** Title color (e.g. accent for actions, danger for destructive). */
  tint?: string;
  accessibilityLabel?: string;
}

/** Inset-grouped list row. */
export function Row({
  title,
  subtitle,
  leading,
  trailing,
  onPress,
  tint,
  accessibilityLabel,
}: RowProps) {
  const { colors } = useTheme();
  const sc = useSheetColors();
  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={accessibilityLabel ?? title}
      style={({ pressed }) => [
        styles.row,
        pressed && onPress ? { backgroundColor: sc.rowPressed } : null,
      ]}>
      {leading}
      <View style={styles.rowTexts}>
        <AppText variant="body" color={tint ?? colors.ink} numberOfLines={1}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="caption" color={colors.inkMuted} numberOfLines={2}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {trailing}
    </Pressable>
  );
}

export interface TextFieldProps extends TextInputProps {
  ref?: Ref<TextInputInstance>;
}

/** Borderless text field meant to sit inside an InsetGroup. */
export function TextField({ ref, style, multiline, ...rest }: TextFieldProps) {
  const { colors } = useTheme();
  return (
    <TextInput
      ref={ref}
      {...rest}
      multiline={multiline}
      placeholderTextColor={colors.inkMuted}
      selectionColor={colors.accent}
      cursorColor={colors.accent}
      style={[styles.input, multiline && styles.multiline, { color: colors.ink }, style]}
    />
  );
}

const styles = StyleSheet.create({
  section: { marginBottom: space.xxl },
  sectionTitle: { marginLeft: space.lg, marginBottom: space.sm },
  sectionFooter: { marginHorizontal: space.lg, marginTop: space.sm },
  groupShadow: { borderRadius: radius.lg },
  group: { borderRadius: radius.lg, overflow: 'hidden' },
  separator: { height: hairline },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 52,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
  },
  rowTexts: { flex: 1, gap: 2 },
  rowIcon: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    minHeight: 50,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    fontFamily: fonts.regular,
    fontSize: 17,
    letterSpacing: -0.3,
  },
  multiline: { minHeight: 96, textAlignVertical: 'top', paddingTop: space.md },
});
