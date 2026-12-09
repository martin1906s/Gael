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
import { fonts, hairline, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

/** Surface colors for the editor sheet (clean open sheet without nested card shadows). */
export function useSheetColors() {
  const { colors, dark } = useTheme();
  return {
    /** Sheet surface. */
    sheet: dark ? colors.card : colors.card,
    /** Open row background (transparent directly on the sheet). */
    row: 'transparent',
    /** Pressed row wash. */
    rowPressed: colors.fill,
    separator: colors.line,
    grabber: colors.inkMuted,
    cardEdge: colors.line,
    dark,
  };
}

/** Sheet content margins (DESIGN: screen margins 20). */
export const SHEET_MARGIN = space.lg + space.xs;

/** Open section: small uppercase header, content, optional footnote. */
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

/** Open hairline-divided group (no nested card box or shadow inside the sheet). */
export function InsetGroup({ children, inset = 0 }: { children: ReactNode; inset?: number }) {
  const sc = useSheetColors();
  const items = Children.toArray(children).filter(Boolean);
  return (
    <View
      style={[
        styles.group,
        {
          borderTopColor: sc.separator,
          borderBottomColor: sc.separator,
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
  );
}

/** Clean monochrome leading icon (no colored cartoon square). */
export function RowIcon({ name, color }: { name: IconName; color?: string; soft?: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.rowIcon}>
      <Icon name={name} size={19} color={color ?? colors.inkSoft} strokeWidth={1.95} />
    </View>
  );
}

export interface RowProps {
  title: string;
  subtitle?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  onPress?: () => void;
  tint?: string;
  accessibilityLabel?: string;
}

/** Open list row directly on the sheet canvas. */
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

/** Clean borderless text field sitting inside an open hairline group. */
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
  section: { marginBottom: space.xl },
  sectionTitle: { marginBottom: space.sm },
  sectionFooter: { marginTop: space.sm },
  group: {
    borderTopWidth: hairline,
    borderBottomWidth: hairline,
  },
  separator: { height: hairline },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 48,
    paddingVertical: 10,
  },
  rowTexts: { flex: 1, gap: 2 },
  rowIcon: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    minHeight: 48,
    paddingVertical: 10,
    fontFamily: fonts.regular,
    fontSize: 16,
    letterSpacing: -0.2,
  },
  multiline: { minHeight: 84, textAlignVertical: 'top', paddingTop: 12 },
});
