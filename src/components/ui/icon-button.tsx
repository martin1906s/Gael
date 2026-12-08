import { BlurView } from 'expo-blur';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Icon, type IconName } from './icon';
import { PressableScale } from './pressable-scale';
import { useTheme } from '@/theme/use-theme';

export interface IconButtonProps {
  icon: IconName;
  onPress?: () => void;
  accessibilityLabel: string;
  /**
   * fill (neutral gray circle, default) · blur (frosted material, for use over maps/imagery) ·
   * tinted (accentSoft + accent glyph) · plain (glyph only).
   */
  variant?: 'fill' | 'blur' | 'tinted' | 'plain';
  /** Background override. */
  color?: string;
  iconColor?: string;
  /** Diameter (default 36). The touch target is padded to 44pt with hitSlop. */
  size?: number;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Circular Apple-style glyph button (nav bar, over maps). */
export function IconButton({
  icon,
  onPress,
  accessibilityLabel,
  variant = 'fill',
  color,
  iconColor,
  size = 36,
  disabled,
  style,
}: IconButtonProps) {
  const { colors, dark } = useTheme();
  const slop = Math.max(0, (44 - size) / 2);
  const bg =
    color ??
    (variant === 'fill'
      ? colors.fill
      : variant === 'tinted'
        ? colors.accentSoft
        : 'transparent');
  const fg = iconColor ?? (variant === 'tinted' ? colors.accent : colors.ink);

  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={slop}
      scaleTo={0.9}
      style={[
        styles.face,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: bg, opacity: disabled ? 0.4 : 1 },
        style,
      ]}>
      {variant === 'blur' ? (
        <View style={[StyleSheet.absoluteFill, { borderRadius: size / 2, overflow: 'hidden' }]}>
          <BlurView
            tint={dark ? 'systemThickMaterialDark' : 'systemThickMaterialLight'}
            intensity={70}
            style={StyleSheet.absoluteFill}
          />
          <View
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: dark ? 'rgba(30,30,35,0.55)' : 'rgba(255,255,255,0.6)' },
            ]}
          />
        </View>
      ) : null}
      <Icon name={icon} size={Math.round(size * 0.5)} color={fg} strokeWidth={2.2} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  face: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
