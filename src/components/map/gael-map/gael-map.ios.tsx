import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import MapView, { Circle, Marker, PROVIDER_DEFAULT } from 'react-native-maps';

import { withAlpha } from '@/components/ringing/color';
import { useTheme } from '@/theme/use-theme';
import { MarkerPin } from './marker-pin';
import type { GaelMapProps, MapMarker } from './types';

/** Snapshot custom marker views while their look changes, then stop tracking (perf). */
function useMarkerTracking(markers: MapMarker[] | undefined) {
  const key = (markers ?? [])
    .map((m) => `${m.id}:${m.icon}:${m.color}:${m.dimmed ? 1 : 0}:${m.size ?? ''}`)
    .join('|');
  const [settledKey, setSettledKey] = useState<string | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setSettledKey(key), 650);
    return () => clearTimeout(t);
  }, [key]);
  return settledKey !== key;
}

/**
 * iOS renderer: Apple Maps through react-native-maps (no API key needed).
 * Android and web use the MapLibre renderer in `gael-map.tsx`.
 */
export function GaelMap({
  ref,
  initialRegion,
  region,
  padding,
  interactive = true,
  satellite = false,
  showsUserLocation = false,
  circles,
  markers,
  onPress,
  onMarkerPress,
  onRegionChangeStart,
  onRegionChange,
  onRegionChangeComplete,
  style,
}: GaelMapProps) {
  const { dark } = useTheme();
  const mapRef = useRef<MapView>(null);
  const tracking = useMarkerTracking(markers);

  useImperativeHandle(ref, () => ({
    animateToRegion: (r, duration = 450) => mapRef.current?.animateToRegion(r, duration),
  }));

  return (
    <MapView
      ref={mapRef}
      style={[StyleSheet.absoluteFill, style]}
      provider={PROVIDER_DEFAULT}
      initialRegion={initialRegion}
      region={region}
      mapPadding={
        padding
          ? {
              top: padding.top ?? 0,
              right: padding.right ?? 0,
              bottom: padding.bottom ?? 0,
              left: padding.left ?? 0,
            }
          : undefined
      }
      scrollEnabled={interactive}
      zoomEnabled={interactive}
      pitchEnabled={false}
      rotateEnabled={false}
      toolbarEnabled={false}
      showsCompass={false}
      showsBuildings={false}
      showsTraffic={false}
      showsIndoors={false}
      showsPointsOfInterests={false}
      showsUserLocation={showsUserLocation}
      showsMyLocationButton={false}
      mapType={satellite ? 'hybrid' : 'mutedStandard'}
      userInterfaceStyle={satellite || dark ? 'dark' : 'light'}
      onPress={
        onPress
          ? (e) => {
              const c = e.nativeEvent.coordinate;
              if (c) onPress({ latitude: c.latitude, longitude: c.longitude });
            }
          : undefined
      }
      onRegionChangeStart={
        onRegionChangeStart
          ? (r, details) => onRegionChangeStart(r, { isGesture: !!details?.isGesture })
          : undefined
      }
      onRegionChange={onRegionChange ? (r) => onRegionChange(r) : undefined}
      onRegionChangeComplete={
        onRegionChangeComplete ? (r) => onRegionChangeComplete(r) : undefined
      }>
      {circles?.map((c) => (
        <Circle
          key={`c-${c.id}`}
          center={c.center}
          radius={c.radius}
          strokeWidth={c.strokeWidth ?? 1.75}
          strokeColor={withAlpha(c.color, c.strokeOpacity ?? 0.72)}
          fillColor={withAlpha(c.color, c.fillOpacity ?? 0.12)}
          zIndex={1}
        />
      ))}
      {markers?.map((m) => (
        <Marker
          key={`m-${m.id}`}
          coordinate={m.coordinate}
          anchor={{ x: 0.5, y: 0.85 }}
          tracksViewChanges={tracking}
          accessibilityLabel={m.accessibilityLabel}
          onPress={(e) => {
            e.stopPropagation();
            onMarkerPress?.(m.id);
          }}>
          <MarkerPin color={m.color} icon={m.icon} size={m.size} dimmed={m.dimmed} />
        </Marker>
      ))}
    </MapView>
  );
}
