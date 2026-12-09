/**
 * Cross-platform map with one API:
 * - iOS: Apple Maps via react-native-maps (`gael-map.ios.tsx`).
 * - Android + web: MapLibre GL JS + OpenFreeMap in a WebView / iframe (`gael-map.tsx`).
 * No platform needs an API key.
 */
export { GaelMap } from './gael-map';
export type {
  GaelMapHandle,
  GaelMapProps,
  MapCircle,
  MapEdgePadding,
  MapMarker,
  MapRegion,
  RegionChangeDetails,
} from './types';
