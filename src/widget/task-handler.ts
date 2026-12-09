import AsyncStorage from '@react-native-async-storage/async-storage';
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';

import { ALARMS_STORAGE_KEY, useAlarms } from '@/store/alarms';

import { destinoWidgetRepresentation } from './destino-widget';

async function toggleAlarm(id: string): Promise<void> {
  await useAlarms.persist.rehydrate();
  useAlarms.getState().toggle(id);
  await AsyncStorage.getItem(ALARMS_STORAGE_KEY);
  try {
    const { syncNow } = await import('@/engine');
    await syncNow();
  } catch {}
}

export async function widgetTaskHandler(props: WidgetTaskHandlerProps): Promise<void> {
  switch (props.widgetAction) {
    case 'WIDGET_ADDED':
    case 'WIDGET_UPDATE':
    case 'WIDGET_RESIZED': {
      await useAlarms.persist.rehydrate();
      props.renderWidget(destinoWidgetRepresentation(useAlarms.getState().alarms));
      break;
    }
    case 'WIDGET_CLICK': {
      if (props.clickAction === 'TOGGLE') {
        const id = props.clickActionData?.id;
        if (typeof id === 'string') await toggleAlarm(id);
      }
      props.renderWidget(destinoWidgetRepresentation(useAlarms.getState().alarms));
      break;
    }
    default:
      break;
  }
}
