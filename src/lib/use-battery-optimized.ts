import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { getBatteryOptimized } from '@/engine';

/** Android only: true while battery optimization may stop background monitoring. Rechecks on foreground. */
export function useBatteryOptimized(): boolean | null {
  const [restricted, setRestricted] = useState<boolean | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    let alive = true;
    const check = () => {
      getBatteryOptimized()
        .then((v) => {
          if (alive) setRestricted(v);
        })
        .catch(() => {});
    };
    check();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);

  return restricted;
}
