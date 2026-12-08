import { BlurView } from 'expo-blur';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import MapView, { Circle, Marker, PROVIDER_DEFAULT, type Region } from 'react-native-maps';

import { darkMapStyle, lightMapStyle } from '@/components/map/map-style';
import { AppText } from '@/components/ui/app-text';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { PressableScale } from '@/components/ui/pressable-scale';
import { useTheme } from '@/theme/use-theme';
import { elevation, fonts, radius, space } from '@/theme/tokens';
import type { GeoAlarm } from '@/types/alarm';

const HEIGHT = 196;
const PIN = 28;

export interface HomeMapProps {
  alarms: GeoAlarm[];
  location: { latitude: number; longitude: number } | null;
  onPress: () => void;
}

/** Region that frames every alarm circle (and the user), rounded so GPS jitter doesn't re-pan. */
function frame(alarms: GeoAlarm[], location: HomeMapProps['location']): Region | null {
  const pts: { lat: number; lon: number; r: number }[] = alarms.map((a) => ({
    lat: a.latitude,
    lon: a.longitude,
    r: a.radius,
  }));
  if (location) pts.push({ lat: round(location.latitude), lon: round(location.longitude), r: 150 });
  if (pts.length === 0) return null;
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLon = Infinity;
  let maxLon = -Infinity;
  for (const p of pts) {
    const dLat = p.r / 111320;
    const dLon = dLat / Math.max(0.2, Math.cos((p.lat * Math.PI) / 180));
    minLat = Math.min(minLat, p.lat - dLat);
    maxLat = Math.max(maxLat, p.lat + dLat);
    minLon = Math.min(minLon, p.lon - dLon);
    maxLon = Math.max(maxLon, p.lon + dLon);
  }
  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLon + maxLon) / 2,
    latitudeDelta: Math.max(0.006, (maxLat - minLat) * 1.5),
    longitudeDelta: Math.max(0.006, (maxLon - minLon) * 1.5),
  };
}

const round = (n: number) => Math.round(n * 500) / 500; // ~200 m grid

/**
 * Custom map markers render SVG glyphs; let them track view changes briefly after
 * the set changes so the icon is drawn, then freeze them for performance.
 */
function useMarkerTracking(key: string) {
  const [settledKey, setSettledKey] = useState<string | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setSettledKey(key), 600);
    return () => clearTimeout(t);
  }, [key]);
  return settledKey !== key;
}

/** Small round place pin: alarm color, white Lucide glyph, white ring. */
export function PlacePin({ alarm, size = PIN }: { alarm: GeoAlarm; size?: number }) {
  const { colors } = useTheme();
  const tint = alarm.enabled ? colors[alarm.color] : colors.inkMuted;
  return (
    <View
      style={[
        styles.pin,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: tint, borderColor: colors.card },
      ]}>
      <Icon name={alarm.icon} size={Math.round(size * 0.5)} color="#FFFFFF" strokeWidth={2.2} />
    </View>
  );
}

/** Non-interactive overview of every alarm. Tapping it opens the editor. */
export function HomeMap({ alarms, location, onPress }: HomeMapProps) {
  const { colors, dark } = useTheme();
  const region = frame(alarms, location);
  const tracking = useMarkerTracking(alarms.map((a) => `${a.id}:${a.icon}:${a.color}:${a.enabled}`).join('|'));

  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Mapa de tus alarmas. Toca para marcar un lugar nuevo">
      <Card contentStyle={[styles.face, { backgroundColor: colors.fill }]}>
        {region ? (
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <MapView
              style={StyleSheet.absoluteFill}
              provider={PROVIDER_DEFAULT}
              region={region}
              scrollEnabled={false}
              zoomEnabled={false}
              pitchEnabled={false}
              rotateEnabled={false}
              toolbarEnabled={false}
              showsCompass={false}
              showsUserLocation={!!location}
              showsMyLocationButton={false}
              showsPointsOfInterests={false}
              userInterfaceStyle={dark ? 'dark' : 'light'}
              customMapStyle={Platform.OS === 'android' ? (dark ? darkMapStyle : lightMapStyle) : undefined}>
              {alarms.map((a) => {
                const tint = a.enabled ? colors[a.color] : colors.inkMuted;
                return (
                  <Circle
                    key={`c-${a.id}`}
                    center={a}
                    radius={a.radius}
                    strokeWidth={1.5}
                    strokeColor={tint}
                    fillColor={`${tint}26`}
                  />
                );
              })}
              {alarms.map((a) => (
                <Marker key={`m-${a.id}`} coordinate={a} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={tracking}>
                  <PlacePin alarm={a} />
                </Marker>
              ))}
            </MapView>
          </View>
        ) : (
          <View style={styles.placeholder}>
            <Icon name="map" size={22} color={colors.inkMuted} />
            <AppText variant="callout" color={colors.inkSoft} center>
              Buscando tu ubicación…
            </AppText>
          </View>
        )}
        <View style={[styles.pill, elevation(1)]}>
          <View style={[StyleSheet.absoluteFill, styles.pillClip]}>
            <BlurView
              tint={dark ? 'systemThickMaterialDark' : 'systemThickMaterialLight'}
              intensity={80}
              style={StyleSheet.absoluteFill}
            />
            <View
              style={[StyleSheet.absoluteFill, { backgroundColor: colors.card, opacity: Platform.OS === 'ios' ? 0.55 : 0.92 }]}
            />
          </View>
          <Icon name="add" size={16} color={colors.accent} strokeWidth={2.4} />
          <AppText variant="caption" color={colors.ink} style={styles.pillText}>
            Marcar un lugar
          </AppText>
        </View>
      </Card>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  face: { height: HEIGHT },
  placeholder: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.sm },
  pin: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
    elevation: 3,
  },
  pill: {
    position: 'absolute',
    left: space.md,
    bottom: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: space.md,
    height: 32,
    borderRadius: radius.pill,
  },
  pillClip: { borderRadius: radius.pill, overflow: 'hidden' },
  pillText: { fontFamily: fonts.semibold },
});
