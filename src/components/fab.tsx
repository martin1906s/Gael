import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, useReducedMotion } from 'react-native-reanimated';

import { AppText } from '@/components/ui/app-text';
import { Icon } from '@/components/ui/icon';
import { PressableScale } from '@/components/ui/pressable-scale';
import { useTheme } from '@/theme/use-theme';
import { elevation, fonts, hairline, radius, space, springs } from '@/theme/tokens';

/** Height of the floating pill (for laying out toasts above it). */
export const FAB_HEIGHT = 50;

export interface FabProps {
  onPress: () => void;
  accessibilityLabel?: string;
  /** Distance from the bottom edge of the screen. */
  bottom: number;
  label?: string;
}

/** Floating obsidian/sapphire primary capsule centered above the home indicator. */
export function Fab({ onPress, accessibilityLabel, bottom, label = 'Nuevo destino' }: FabProps) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom }]}>
      <Animated.View
        entering={
          reduced
            ? FadeIn.duration(200)
            : FadeInDown.springify()
                .damping(springs.gentle.damping)
                .stiffness(springs.gentle.stiffness)
                .delay(140)
        }>
        <PressableScale
          onPress={onPress}
          haptic="medium"
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel ?? label}
          style={[
            styles.pill,
            { backgroundColor: colors.ink, borderColor: colors.line },
            elevation(3),
          ]}>
          <Icon name="add" size={19} color={colors.paper} strokeWidth={2.4} />
          <AppText variant="bodyBold" color={colors.paper} style={styles.label}>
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
    paddingHorizontal: space.xl - 2,
    borderRadius: radius.pill,
    borderWidth: hairline,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  label: { fontFamily: fonts.semibold },
});
