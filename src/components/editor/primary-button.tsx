import type { ReactNode } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { PressableScale } from '@/components/ui/pressable-scale';
import { palette, radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

export interface PrimaryButtonProps {
  title: string;
  onPress: () => void;
  icon?: ReactNode;
  /** Fill (default accent). */
  color?: string;
  textColor?: string;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
}

/** Large filled button, iOS sheet style (52pt, 14 radius, semibold label). */
export function PrimaryButton({
  title,
  onPress,
  icon,
  color,
  textColor = palette.card,
  style,
  accessibilityHint,
}: PrimaryButtonProps) {
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      haptic="light"
      scaleTo={0.97}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={accessibilityHint}
      style={[styles.button, { backgroundColor: color ?? colors.ink }, style]}>
      {icon}
      <AppText variant="headline" color={color ? textColor : colors.paper}>
        {title}
      </AppText>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: {
    height: 52,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    paddingHorizontal: space.xl,
  },
});
