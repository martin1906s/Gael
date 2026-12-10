// Entry point: install the crash recorder before anything else evaluates,
// then hand over to Expo Router (module evaluation follows import order).
import './src/lib/crash-report';
// Background tasks (location updates, geofences, periodic re-arm) must be defined on
// EVERY launch, including headless ones where Android wakes the app with no screen.
// Expo Router only loads route modules when the UI mounts, so define them here:
// otherwise TaskManager finds no handler, drops the event and unregisters the task.
import './src/engine/tasks';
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
