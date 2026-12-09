import { StyleSheet } from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  FadeOutDown,
  SlideInDown,
  useReducedMotion,
} from 'react-native-reanimated';

import { AppText } from '@/components/ui/app-text';
import { SCREEN_MARGIN } from '@/components/ui/glass-header';
import { Icon } from '@/components/ui/icon';
import { PressableScale } from '@/components/ui/pressable-scale';
import { elevation, fonts, hairline, radius, space, springs } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

export interface UndoToastProps {
  message: string;
  onUndo: () => void;
  bottom: number;
}

/**
 * Floating iOS capsule toast ("Deshacer") matching the detached modal tray aesthetic:
 * frosted material, specular hairline edge, and tactile undo pill.
 */
export function UndoToast({ message, onUndo, bottom }: UndoToastProps) {
  const { colors, dark } = useTheme();
  const reduced = useReducedMotion();

  // Inverted surface so it reads as transient system chrome in both themes.
  const bg = dark ? colors.elevated : colors.ink;
  const fg = dark ? colors.ink : colors.paper;

  return (
    <Animated.View
      entering={
        reduced
          ? FadeIn.duration(180)
          : SlideInDown.springify()
              .damping(springs.snappy.damping)
              .stiffness(springs.snappy.stiffness)
      }
      exiting={reduced ? FadeOut.duration(150) : FadeOutDown.duration(180)}
      style={[
        styles.toast,
        {
          bottom,
          backgroundColor: bg,
          borderColor: colors.line,
        },
        elevation(3),
      ]}
      accessibilityLiveRegion="polite">
      <AppText variant="callout" color={fg} numberOfLines={1} style={styles.msg}>
        {message}
      </AppText>

      <PressableScale
        onPress={onUndo}
        haptic="light"
        scaleTo={0.95}
        accessibilityRole="button"
        accessibilityLabel="Deshacer"
        hitSlop={10}
        style={[styles.undoPill, { backgroundColor: dark ? colors.fill : colors.inkSoft }]}>
        <Icon name="undo" size={14} color={fg} strokeWidth={2.2} />
        <AppText variant="caption" color={fg} style={styles.undoLabel}>
          Deshacer
        </AppText>
      </PressableScale>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: SCREEN_MARGIN,
    right: SCREEN_MARGIN,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingLeft: space.lg,
    paddingRight: space.sm,
    minHeight: 50,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    borderWidth: hairline,
    overflow: 'hidden',
  },
  msg: { flex: 1 },
  undoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 34,
    paddingHorizontal: 13,
    borderRadius: radius.pill,
  },
  undoLabel: { fontFamily: fonts.semibold },
});
