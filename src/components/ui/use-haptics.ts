import * as Haptics from 'expo-haptics';

import { useSettings } from '@/store/settings';

/** Haptics gated by the user's "Vibración y hápticos" setting. */
export function useHaptics() {
  const enabled = useSettings((s) => s.hapticsEnabled);
  return {
    selection: () => {
      if (enabled) Haptics.selectionAsync();
    },
    light: () => {
      if (enabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    },
    medium: () => {
      if (enabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    },
    success: () => {
      if (enabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    },
    warning: () => {
      if (enabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    },
  };
}
