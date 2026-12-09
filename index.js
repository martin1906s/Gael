// Entry point: install the crash recorder before anything else evaluates,
// then hand over to Expo Router (module evaluation follows import order).
import './src/lib/crash-report';
import 'expo-router/entry';
