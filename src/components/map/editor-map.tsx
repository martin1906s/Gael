import { useImperativeHandle, useRef, useState, type Ref } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import MapView, { Circle, type Details, type MapPressEvent, type Region } from 'react-native-maps';
import {
  ReduceMotion,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { darkMapStyle, lightMapStyle } from './map-style';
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
  initialRegion: Region;
  radius: number;
  /** Resolved pin color (e.g. colors.coral). */
  color: string;
  icon: AlarmIcon;
  /** Called once the map settles on a new center (after pan, fly, or tap). */
  onCenterSettled: (center: LatLng) => void;
  /** Called when the user starts moving the map by hand. */
  onUserMove?: () => void;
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
  style,
}: EditorMapProps) {
  const { colors, dark } = useTheme();
  const reduced = useReducedMotion();
  const mapRef = useRef<MapView>(null);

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

  const handleRegionChangeStart = (_r: Region, details: Details) => {
    if (details?.isGesture) {
      onUserMove?.();
      liftPin();
    }
  };

  const handleRegionChange = (r: Region) => {
    const next = { latitude: r.latitude, longitude: r.longitude };
    centerRef.current = next;
    setCenter(next);
  };

  const handleRegionChangeComplete = (r: Region) => {
    const next = { latitude: r.latitude, longitude: r.longitude };
    centerRef.current = next;
    setCenter(next);
    dropPin();
    if (distanceMeters(settledRef.current, next) > MOVE_EPSILON_M) {
      settledRef.current = next;
      onCenterSettled(next);
    }
  };

  const handlePress = (e: MapPressEvent) => {
    const coord = e.nativeEvent.coordinate;
    if (!coord) return;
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
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={initialRegion}
        showsUserLocation
        showsMyLocationButton={false}
        showsCompass={false}
        showsPointsOfInterests={false}
        showsBuildings={false}
        showsTraffic={false}
        showsIndoors={false}
        toolbarEnabled={false}
        pitchEnabled={false}
        rotateEnabled={false}
        loadingEnabled
        loadingBackgroundColor={colors.paper}
        loadingIndicatorColor={colors.inkMuted}
        mapType={Platform.OS === 'ios' ? 'mutedStandard' : 'standard'}
        userInterfaceStyle={dark ? 'dark' : 'light'}
        customMapStyle={
          Platform.OS === 'android' ? (dark ? darkMapStyle : lightMapStyle) : undefined
        }
        onPanDrag={() => {
          onUserMove?.();
          liftPin();
        }}
        onRegionChangeStart={handleRegionChangeStart}
        onRegionChange={handleRegionChange}
        onRegionChangeComplete={handleRegionChangeComplete}
        onPress={handlePress}>
        <Circle
          center={center}
          radius={radius}
          fillColor={withAlpha(color, dark ? 0.16 : 0.12)}
          strokeColor={withAlpha(color, 0.7)}
          strokeWidth={1.5}
          zIndex={1}
        />
      </MapView>

      <View pointerEvents="none" style={styles.pinLayer}>
        <PlacePin color={color} icon={icon} lift={lift} />
      </View>
    </View>
  );
}

/** "#RRGGBB" + alpha -> "rgba(...)". */
function withAlpha(hex: string, alpha: number): string {
  const h = hex.replace('#', '');
  if (h.length !== 6) return hex;
  const n = parseInt(h, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  pinLayer: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
