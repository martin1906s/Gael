import { useImperativeHandle, useRef, useState, type Ref } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import {
  ReduceMotion,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import {
  GaelMap,
  type GaelMapHandle,
  type MapRegion,
  type RegionChangeDetails,
} from './gael-map';
import { PlacePin } from './place-pin';
import { haptic } from '@/components/editor/haptics';
import { deltaForRadius, distanceMeters, type LatLng } from '@/lib/geo';
import type { AlarmIcon } from '@/theme/alarm-icons';
import { springs } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

export interface EditorMapHandle {
  /** Fly the map (and so the pin) to a coordinate, framing `radius` if given. */
  flyTo: (coord: LatLng, radius?: number, duration?: number) => void;
  /** Re-frame the current center so the circle of `radius` fits. Throttled by the caller. */
  fitRadius: (radius: number, duration?: number) => void;
  /** Tell the map the radius slider is being dragged (suppresses pin lift while zooming). */
  setZooming: (zooming: boolean) => void;
}

export interface EditorMapProps {
  ref?: Ref<EditorMapHandle>;
  initialRegion: MapRegion;
  radius: number;
  /** Resolved pin color (e.g. colors.coral). */
  color: string;
  icon: AlarmIcon;
  /** Called once the map settles on a new center (after pan, fly, or tap). */
  onCenterSettled: (center: LatLng) => void;
  /** Called when the user starts moving the map by hand. */
  onUserMove?: () => void;
  /** Hybrid satellite view (Apple Maps / Find My style toggle). */
  satellite?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Below this distance a settled region counts as "didn't move" (zoom jitter). */
const MOVE_EPSILON_M = 1.5;

/**
 * Full-bleed map with a fixed center pin (Apple/Uber style) and a live radius circle.
 * The pin lifts while the map moves and settles with a soft spring when it stops.
 */
export function EditorMap({
  ref,
  initialRegion,
  radius,
  color,
  icon,
  onCenterSettled,
  onUserMove,
  satellite = false,
  style,
}: EditorMapProps) {
  const { dark } = useTheme();
  const reduced = useReducedMotion();
  const mapRef = useRef<GaelMapHandle>(null);

  const [center, setCenter] = useState<LatLng>({
    latitude: initialRegion.latitude,
    longitude: initialRegion.longitude,
  });
  const centerRef = useRef<LatLng>(center);
  const settledRef = useRef<LatLng>(center);
  const lifted = useRef(false);
  const zooming = useRef(false);

  const lift = useSharedValue(0);

  const liftPin = () => {
    if (lifted.current || zooming.current) return;
    lifted.current = true;
    lift.set(
      reduced
        ? withTiming(1, { duration: 120 })
        : withSpring(1, {
            ...springs.snappy,
            reduceMotion: ReduceMotion.System,
          }),
    );
  };

  const dropPin = () => {
    if (!lifted.current) return;
    lifted.current = false;
    lift.set(
      reduced
        ? withTiming(0, { duration: 120 })
        : withSpring(0, {
            duration: 420,
            dampingRatio: 0.72,
            reduceMotion: ReduceMotion.System,
          }),
    );
    haptic.light();
  };

  /** If the camera was already there, no "complete" event arrives — drop anyway. */
  const dropSoon = (after: number) => {
    setTimeout(dropPin, (reduced ? 0 : after) + 450);
  };

  const animate = (coord: LatLng, r: number, duration: number) => {
    mapRef.current?.animateToRegion(
      {
        latitude: coord.latitude,
        longitude: coord.longitude,
        ...deltaForRadius(r, coord.latitude),
      },
      reduced ? 0 : duration,
    );
  };

  useImperativeHandle(ref, () => ({
    flyTo: (coord, r, duration = 650) => {
      liftPin();
      animate(coord, r ?? radius, duration);
      dropSoon(duration);
    },
    fitRadius: (r, duration = 260) => animate(centerRef.current, r, duration),
    setZooming: (z) => {
      zooming.current = z;
    },
  }));

  const handleRegionChangeStart = (_r: MapRegion, details: RegionChangeDetails) => {
    if (details.isGesture) {
      onUserMove?.();
      liftPin();
    }
  };

  const handleRegionChange = (r: MapRegion) => {
    const next = { latitude: r.latitude, longitude: r.longitude };
    centerRef.current = next;
    setCenter(next);
  };

  const handleRegionChangeComplete = (r: MapRegion) => {
    const next = { latitude: r.latitude, longitude: r.longitude };
    centerRef.current = next;
    setCenter(next);
    dropPin();
    if (distanceMeters(settledRef.current, next) > MOVE_EPSILON_M) {
      settledRef.current = next;
      onCenterSettled(next);
    }
  };

  const handlePress = (coord: LatLng) => {
    onUserMove?.();
    liftPin();
    mapRef.current?.animateToRegion(
      {
        latitude: coord.latitude,
        longitude: coord.longitude,
        ...deltaForRadius(radius, coord.latitude),
      },
      reduced ? 0 : 450,
    );
    dropSoon(450);
  };

  return (
    <View style={[styles.root, style]}>
      <GaelMap
        ref={mapRef}
        initialRegion={initialRegion}
        showsUserLocation
        satellite={satellite}
        // The bottom edge sits under the collapsed sheet: keep the credit visible above it.
        attributionInset={{ bottom: 30 }}
        circles={[
          {
            id: 'editor',
            center,
            radius,
            color,
            fillOpacity: satellite ? 0.2 : dark ? 0.15 : 0.1,
            strokeOpacity: satellite ? 0.92 : 0.72,
            strokeWidth: 1.75,
            followsCamera: true,
          },
        ]}
        onRegionChangeStart={handleRegionChangeStart}
        onRegionChange={handleRegionChange}
        onRegionChangeComplete={handleRegionChangeComplete}
        onPress={handlePress}
      />

      <View pointerEvents="none" style={styles.pinLayer}>
        <PlacePin color={color} icon={icon} lift={lift} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  pinLayer: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
