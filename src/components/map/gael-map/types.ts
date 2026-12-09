import type { Ref } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

import type { LatLng } from '@/lib/geo';
import type { AlarmIcon } from '@/theme/alarm-icons';

/** Center + span in degrees (same shape as react-native-maps' Region). */
export interface MapRegion {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
}

export interface MapEdgePadding {
  top?: number;
  right?: number;
  bottom?: number;
  left?: number;
}

/** Geodesic circle (geofence radius). Colors are resolved hex strings ("#RRGGBB"). */
export interface MapCircle {
  id: string;
  center: LatLng;
  /** Meters. */
  radius: number;
  color: string;
  /** 0–1, default 0.12. */
  fillOpacity?: number;
  /** 0–1, default 0.72. */
  strokeOpacity?: number;
  /** Points, default 1.75. */
  strokeWidth?: number;
  /**
   * Keep the circle glued to the camera center (editor radius).
   * Lets the web renderer redraw it every frame without a bridge round-trip.
   */
  followsCamera?: boolean;
}

/** Place marker: mineral disc with a white rim and the place glyph. */
export interface MapMarker {
  id: string;
  coordinate: LatLng;
  color: string;
  icon?: AlarmIcon;
  /** Disc diameter in points, default 30. */
  size?: number;
  /** Disabled alarm: rendered softer. */
  dimmed?: boolean;
  accessibilityLabel?: string;
}

export interface RegionChangeDetails {
  /** True when the move was started by the user's finger. */
  isGesture: boolean;
}

export interface GaelMapHandle {
  /** Animate the camera so `region` is framed. `duration` in ms (0 = jump). */
  animateToRegion: (region: MapRegion, duration?: number) => void;
}

export interface GaelMapProps {
  ref?: Ref<GaelMapHandle>;
  initialRegion: MapRegion;
  /** When this value changes, the camera animates to it (home "frame all"). */
  region?: MapRegion;
  /** Camera insets: the framed region stays clear of overlapping chrome. */
  padding?: MapEdgePadding;
  /** Pan / zoom / tap. Default true. */
  interactive?: boolean;
  satellite?: boolean;
  /** Show the blue user-location dot. */
  showsUserLocation?: boolean;
  /**
   * Known user position. On iOS the native dot is used; elsewhere this feeds the
   * dot directly (if omitted, the web map reads the device location itself when allowed).
   */
  userLocation?: LatLng | null;
  circles?: MapCircle[];
  markers?: MapMarker[];
  /** Extra offset for the "© OpenFreeMap © OpenStreetMap" caption (web renderer only). */
  attributionInset?: { bottom?: number; right?: number };
  onPress?: (coordinate: LatLng) => void;
  onMarkerPress?: (id: string) => void;
  onRegionChangeStart?: (region: MapRegion, details: RegionChangeDetails) => void;
  onRegionChange?: (region: MapRegion) => void;
  onRegionChangeComplete?: (region: MapRegion) => void;
  style?: StyleProp<ViewStyle>;
}
