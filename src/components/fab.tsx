import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, useReducedMotion } from 'react-native-reanimated';

import { AppText } from '@/components/ui/app-text';
import { Icon } from '@/components/ui/icon';
import { PressableScale } from '@/components/ui/pressable-scale';
import { useTheme } from '@/theme/use-theme';
import { elevation, fonts, radius, space, springs } from '@/theme/tokens';

/** Height of the floating pill (for laying out toasts above it). */
export const FAB_HEIGHT = 52;

export interface FabProps {
  onPress: () => void;
  accessibilityLabel?: string;
  /** Distance from the bottom edge of the screen. */
  bottom: number;
  label?: string;
}

/** Floating accent pill with a plus glyph, centered above the home indicator. */
export function Fab({ onPress, accessibilityLabel, bottom, label = 'Crear alarma' }: FabProps) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom }]}>
      <Animated.View
        entering={
          reduced
            ? FadeIn.duration(200)
            : FadeInDown.springify().damping(springs.gentle.damping).stiffness(springs.gentle.stiffness).delay(160)
        }>
        <PressableScale
          onPress={onPress}
          haptic="medium"
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel ?? label}
          style={[styles.pill, { backgroundColor: colors.accent }, elevation(3)]}>
          <Icon name="add" size={20} color="#FFFFFF" strokeWidth={2.4} />
          <AppText variant="headline" color="#FFFFFF" style={styles.label}>
            {label}
          </AppText>
        </PressableScale>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  pill: {
    height: FAB_HEIGHT,
    paddingHorizontal: space.xl,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  label: { fontFamily: fonts.semibold },
});
