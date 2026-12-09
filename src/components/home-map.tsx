import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { GaelMap, type GaelMapHandle, type MapRegion } from '@/components/map/gael-map';
import { withAlpha } from '@/components/ringing/color';
import { AppText } from '@/components/ui/app-text';
import { Icon } from '@/components/ui/icon';
import { PressableScale } from '@/components/ui/pressable-scale';
import { SCREEN_MARGIN } from '@/components/ui/glass-header';
import { useTheme } from '@/theme/use-theme';
import { elevation, fonts, hairline, radius, space } from '@/theme/tokens';
import type { GeoAlarm } from '@/types/alarm';

const STAGE_HEIGHT = 248;

export interface HomeMapProps {
  alarms: GeoAlarm[];
  location: { latitude: number; longitude: number } | null;
  onPressMap: () => void;
  onSelectAlarm?: (alarm: GeoAlarm) => void;
}

/** Region that frames every alarm circle (and the user), rounded so GPS jitter doesn't re-pan. */
function frame(alarms: GeoAlarm[], location: HomeMapProps['location']): MapRegion | null {
  const active = alarms.filter((a) => a.enabled);
  const source = active.length > 0 ? active : alarms;
  const pts: { lat: number; lon: number; r: number }[] = source.map((a) => ({
    lat: a.latitude,
    lon: a.longitude,
    r: a.radius,
  }));
  if (location) pts.push({ lat: round(location.latitude), lon: round(location.longitude), r: 160 });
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
    latitudeDelta: Math.max(0.006, (maxLat - minLat) * 1.65),
    longitudeDelta: Math.max(0.006, (maxLon - minLon) * 1.65),
  };
}

const round = (n: number) => Math.round(n * 500) / 500;

/**
 * Full-bleed panoramic map stage (Apple Find My style — no card box!).
 * Interactive pan/zoom, tap a destination pin to inspect it, recenter button, and quick-add glass pill.
 */
export function HomeMap({ alarms, location, onPressMap, onSelectAlarm }: HomeMapProps) {
  const { colors, dark } = useTheme();
  const mapRef = useRef<GaelMapHandle>(null);
  const [satellite, setSatellite] = useState(false);
  const region = frame(alarms, location);

  const fitAll = () => {
    if (region) mapRef.current?.animateToRegion(region, 420);
  };

  return (
    <View style={[styles.stage, { backgroundColor: colors.fill }]}>
      {region ? (
        <GaelMap
          ref={mapRef}
          initialRegion={region}
          region={region}
          satellite={satellite}
          showsUserLocation={!!location}
          userLocation={location}
          attributionInset={{ bottom: 6 }}
          circles={alarms.map((a) => {
            const tint = a.enabled ? colors[a.color] : colors.inkMuted;
            return {
              id: a.id,
              center: a,
              radius: a.radius,
              color: tint,
              strokeWidth: a.enabled ? 1.5 : 1,
              strokeOpacity: a.enabled ? 0.72 : 0.38,
              fillOpacity: a.enabled ? (dark ? 0.15 : 0.1) : 0.05,
            };
          })}
          markers={alarms.map((a) => ({
            id: a.id,
            coordinate: a,
            color: a.enabled ? colors[a.color] : colors.inkMuted,
            icon: a.icon,
            dimmed: !a.enabled,
            accessibilityLabel: a.name,
          }))}
          onPress={onPressMap}
          onMarkerPress={(id) => {
            const a = alarms.find((x) => x.id === id);
            if (a) onSelectAlarm?.(a);
          }}
        />
      ) : (
        <View style={styles.placeholder}>
          <Icon name="compass" size={22} color={colors.inkMuted} />
          <AppText variant="callout" color={colors.inkSoft} center>
            Localizando mapa…
          </AppText>
        </View>
      )}

      {/* Subtle top & bottom atmospheric edge fades so the map melts into the canvas */}
      <LinearGradient
        pointerEvents="none"
        colors={[withAlpha(colors.paper, 0.55), withAlpha(colors.paper, 0)]}
        style={styles.topFade}
      />
      <LinearGradient
        pointerEvents="none"
        colors={[withAlpha(colors.paper, 0), withAlpha(colors.paper, 0.75)]}
        style={styles.bottomFade}
      />

      {/* Top-right floating micro-controls: layers & fit-all */}
      {region ? (
        <View style={styles.controls}>
          <GlassMiniButton
            icon="layers"
            active={satellite}
            label={satellite ? 'Mapa estándar' : 'Vista satélite'}
            onPress={() => setSatellite((s) => !s)}
          />
          <GlassMiniButton icon="locate" label="Encuadrar destinos" onPress={fitAll} />
        </View>
      ) : null}

      {/* Bottom-left floating glass pill */}
      <PressableScale
        onPress={onPressMap}
        haptic="light"
        accessibilityRole="button"
        accessibilityLabel="Marcar nuevo destino en el mapa"
        style={[styles.pill, elevation(2)]}>
        <View style={[StyleSheet.absoluteFill, styles.pillClip]}>
          {Platform.OS === 'ios' ? (
            <BlurView
              tint={dark ? 'systemMaterialDark' : 'systemMaterialLight'}
              intensity={80}
              style={StyleSheet.absoluteFill}
            />
          ) : null}
          <View
            style={[
              StyleSheet.absoluteFill,
              {
                backgroundColor: dark
                  ? Platform.OS === 'ios'
                    ? 'rgba(24,24,30,0.62)'
                    : colors.elevated
                  : Platform.OS === 'ios'
                    ? 'rgba(255,255,255,0.72)'
                    : 'rgba(255,255,255,0.96)',
              },
            ]}
          />
        </View>
        <Icon name="add" size={15} color={colors.accent} strokeWidth={2.4} />
        <AppText variant="caption" color={colors.ink} style={styles.pillText}>
          Marcar destino
        </AppText>
      </PressableScale>

      <View style={[styles.hairlineBottom, { backgroundColor: colors.line }]} />
    </View>
  );
}

function GlassMiniButton({
  icon,
  label,
  active,
  onPress,
}: {
  icon: 'layers' | 'locate';
  label: string;
  active?: boolean;
  onPress: () => void;
}) {
  const { colors, dark } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      haptic="selection"
      scaleTo={0.92}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.miniBtn, elevation(2)]}>
      <View
        style={[
          StyleSheet.absoluteFill,
          styles.miniClip,
          {
            borderColor: dark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)',
            backgroundColor: dark
              ? Platform.OS === 'ios'
                ? 'rgba(24,24,30,0.62)'
                : colors.elevated
              : Platform.OS === 'ios'
                ? 'rgba(255,255,255,0.72)'
                : 'rgba(255,255,255,0.96)',
          },
        ]}>
        {Platform.OS === 'ios' ? (
          <BlurView
            tint={dark ? 'systemMaterialDark' : 'systemMaterialLight'}
            intensity={80}
            style={StyleSheet.absoluteFill}
          />
        ) : null}
      </View>
      <Icon
        name={icon}
        size={16}
        color={active ? colors.accent : colors.ink}
        strokeWidth={2.1}
      />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  stage: {
    height: STAGE_HEIGHT,
    width: '100%',
    overflow: 'hidden',
  },
  placeholder: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.sm },
  topFade: { position: 'absolute', top: 0, left: 0, right: 0, height: 24 },
  bottomFade: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 28 },
  hairlineBottom: { position: 'absolute', left: 0, right: 0, bottom: 0, height: hairline },
  controls: {
    position: 'absolute',
    top: space.md,
    right: SCREEN_MARGIN,
    gap: space.sm,
  },
  miniBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniClip: {
    borderRadius: 17,
    overflow: 'hidden',
    borderWidth: hairline,
  },
  pill: {
    position: 'absolute',
    left: SCREEN_MARGIN,
    bottom: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: space.md + 2,
    height: 34,
    borderRadius: radius.pill,
  },
  pillClip: {
    borderRadius: radius.pill,
    overflow: 'hidden',
    borderWidth: hairline,
    borderColor: 'rgba(128,128,136,0.16)',
  },
  pillText: { fontFamily: fonts.semibold },
});
