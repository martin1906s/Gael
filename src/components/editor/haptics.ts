import * as Haptics from 'expo-haptics';

import { useSettings } from '@/store/settings';

/**
 * Fire-and-forget haptics that respect the user's "haptics" setting.
 * Plain functions (not hooks) so they can be scheduled from worklets with scheduleOnRN.
 */
const enabled = () => useSettings.getState().hapticsEnabled;

export const haptic = {
  selection() {
    if (enabled()) Haptics.selectionAsync().catch(() => {});
  },
  light() {
    if (enabled()) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  },
  medium() {
    if (enabled()) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  },
  success() {
    if (enabled())
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  },
  warning() {
    if (enabled())
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
  },
};
