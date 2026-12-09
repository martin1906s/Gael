import { Platform } from 'react-native';

import { useAlarms } from '@/store/alarms';
import type { GeoAlarm } from '@/types/alarm';

import { destinoWidgetRepresentation } from './destino-widget';

export const WIDGET_NAME = 'Destino';
const DEBOUNCE_MS = 500;

export async function refreshDestinoWidget(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    const { requestWidgetUpdate } = await import('react-native-android-widget');
    await requestWidgetUpdate({
      widgetName: WIDGET_NAME,
      renderWidget: () => destinoWidgetRepresentation(useAlarms.getState().alarms),
    });
  } catch {}
}

let started = false;

export function startWidgetSync(): void {
  if (Platform.OS !== 'android' || started) return;
  started = true;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let last: GeoAlarm[] = useAlarms.getState().alarms;
  useAlarms.subscribe((state) => {
    if (state.alarms === last) return;
    last = state.alarms;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      void refreshDestinoWidget();
    }, DEBOUNCE_MS);
  });
}
