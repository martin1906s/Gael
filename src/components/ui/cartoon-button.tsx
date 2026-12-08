import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { AppText } from './app-text';
import { Icon, type IconName } from './icon';
import { PressableScale } from './pressable-scale';
import { useTheme } from '@/theme/use-theme';
import { fonts, radius } from '@/theme/tokens';

export type ButtonVariant = 'filled' | 'tinted' | 'gray' | 'plain' | 'destructive';

export interface ButtonProps {
  title: string;
  onPress?: () => void;
  /**
   * filled (accent, white text) · tinted (accentSoft bg, accent text) ·
   * gray (neutral fill, ink text) · plain (text only) · destructive (red tinted).
   */
  variant?: ButtonVariant;
  /** Overrides the background (filled) / text tint (other variants). */
  color?: string;
  /** Overrides the label/icon color. */
  textColor?: string;
  /** Custom leading node. Prefer `iconName`, which is colored automatically. */
  icon?: ReactNode;
  iconName?: IconName;
  disabled?: boolean;
  loading?: boolean;
  /** lg = 50pt, md = 40pt. */
  size?: 'md' | 'lg';
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

/** Apple-style button: solid or tinted, continuous 14pt corners, no outlines. */
export function Button({
  title,
  onPress,
  variant = 'filled',
  color,
  textColor,
  icon,
  iconName,
  disabled,
  loading,
  size = 'lg',
  style,
  accessibilityLabel,
}: ButtonProps) {
  const { colors } = useTheme();
  const h = size === 'lg' ? 50 : 40;

  let bg: string;
  let fg: string;
  switch (variant) {
    case 'tinted':
      bg = colors.accentSoft;
      fg = color ?? colors.accent;
      break;
    case 'gray':
      bg = colors.fill;
      fg = color ?? colors.ink;
      break;
    case 'plain':
      bg = 'transparent';
      fg = color ?? colors.accent;
      break;
    case 'destructive':
      bg = colors.coralSoft;
      fg = colors.danger;
      break;
    default:
      bg = color ?? colors.accent;
      fg = '#FFFFFF';
  }
  if (textColor) fg = textColor;

  return (
    <PressableScale
      disabled={disabled || loading}
      onPress={onPress}
      haptic="light"
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      style={[
        styles.face,
        {
          height: h,
          borderRadius: radius.md,
          backgroundColor: bg,
          paddingHorizontal: variant === 'plain' ? 8 : size === 'lg' ? 22 : 16,
          opacity: disabled ? 0.4 : 1,
        },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={styles.row}>
          {iconName ? <Icon name={iconName} size={size === 'lg' ? 19 : 17} color={fg} strokeWidth={2.2} /> : icon}
          <AppText variant={size === 'lg' ? 'headline' : 'callout'} color={fg} numberOfLines={1} style={styles.label}>
            {title}
          </AppText>
        </View>
      )}
    </PressableScale>
  );
}

/** @deprecated legacy name — same component as `Button`. */
export const CartoonButton = Button;
export type CartoonButtonProps = ButtonProps;

const styles = StyleSheet.create({
  face: { alignItems: 'center', justifyContent: 'center', borderCurve: 'continuous' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { fontFamily: fonts.semibold },
});
