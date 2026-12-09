// Entry point: install the crash recorder before anything else evaluates,
// then hand over to Expo Router (module evaluation follows import order).
import './src/lib/crash-report';
import { Platform } from 'react-native';
import 'expo-router/entry';

if (Platform.OS === 'android') {
  try {
    const { registerWidgetTaskHandler } = require('react-native-android-widget');
    const { widgetTaskHandler } = require('./src/widget/task-handler');
    const { startWidgetSync } = require('./src/widget/refresh');
    registerWidgetTaskHandler(widgetTaskHandler);
    startWidgetSync();
  } catch {}
}
