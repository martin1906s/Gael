import { StyleSheet } from 'react-native';
import Animated, { FadeIn, FadeOut, FadeOutDown, useReducedMotion, SlideInDown } from 'react-native-reanimated';

import { AppText } from '@/components/ui/app-text';
import { PressableScale } from '@/components/ui/pressable-scale';
import { useTheme } from '@/theme/use-theme';
import { elevation, fonts, radius, space, springs } from '@/theme/tokens';

export interface UndoToastProps {
  message: string;
  onUndo: () => void;
  bottom: number;
}

/** Forgiveness over confirmation: a short-lived "Deshacer" after a swipe-delete. Mount/unmount to show/hide. */
export function UndoToast({ message, onUndo, bottom }: UndoToastProps) {
  const { colors, dark } = useTheme();
  const reduced = useReducedMotion();
  // Inverted surface so it reads as transient system chrome.
  const bg = dark ? colors.elevated : colors.ink;
  const fg = dark ? colors.ink : colors.card;
  return (
    <Animated.View
      entering={
        reduced
          ? FadeIn.duration(180)
          : SlideInDown.springify().damping(springs.snappy.damping).stiffness(springs.snappy.stiffness)
      }
      exiting={reduced ? FadeOut.duration(150) : FadeOutDown.duration(180)}
      style={[styles.toast, { bottom, backgroundColor: bg }, elevation(3)]}
      accessibilityLiveRegion="polite">
      <AppText variant="callout" color={fg} numberOfLines={1} style={styles.msg}>
        {message}
      </AppText>
      <PressableScale
        onPress={onUndo}
        accessibilityRole="button"
        accessibilityLabel="Deshacer"
        hitSlop={12}
        style={styles.undo}>
        <AppText variant="callout" color={dark ? colors.accent : colors.accentSoft} style={styles.undoLabel}>
          Deshacer
        </AppText>
      </PressableScale>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: 20,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingLeft: space.lg + 2,
    paddingRight: space.sm,
    minHeight: 52,
    borderRadius: radius.md,
    borderCurve: 'continuous',
  },
  msg: { flex: 1 },
  undo: { paddingHorizontal: space.md, paddingVertical: space.sm },
  undoLabel: { fontFamily: fonts.semibold },
});
