import { useEffect, useState } from 'react';
import { Keyboard, Platform, type KeyboardEvent } from 'react-native';
import { Easing, useSharedValue, withTiming } from 'react-native-reanimated';

const EASE_KEYBOARD = Easing.bezier(0.17, 0.59, 0.4, 0.77);

/**
 * Keyboard height as both a shared value (for UI-thread transforms, eased like the
 * system keyboard) and React state (for padding that only changes on show/hide).
 */
export function useKeyboardHeight() {
  const height = useSharedValue(0);
  const [visibleHeight, setVisibleHeight] = useState(0);

  useEffect(() => {
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const onShow = (e: KeyboardEvent) => {
      const h = e.endCoordinates.height;
      height.set(withTiming(h, { duration: e.duration || 250, easing: EASE_KEYBOARD }));
      setVisibleHeight(h);
    };
    const onHide = (e: KeyboardEvent) => {
      height.set(withTiming(0, { duration: e?.duration || 220, easing: EASE_KEYBOARD }));
      setVisibleHeight(0);
    };

    const a = Keyboard.addListener(showEvt, onShow);
    const b = Keyboard.addListener(hideEvt, onHide);
    return () => {
      a.remove();
      b.remove();
    };
  }, [height]);

  return { height, visibleHeight };
}
