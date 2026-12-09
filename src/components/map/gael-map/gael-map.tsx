import * as Location from 'expo-location';
import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { AppText } from '@/components/ui/app-text';
import { Icon } from '@/components/ui/icon';
import type { LatLng } from '@/lib/geo';
import { durations, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';
import { MapFrame, type MapFrameHandle } from './map-frame';
import { ATTRIBUTION_URLS, buildMapHtml, type MapTheme } from './map-html';
import { PLACE_ICON_SVG } from './place-icon-svg';
import type { GaelMapProps, MapRegion } from './types';

type Inbound =
  | { type: 'ready'; region: MapRegion }
  | { type: 'regionChangeStart'; region: MapRegion; isGesture: boolean }
  | { type: 'regionChange'; region: MapRegion }
  | { type: 'regionChangeComplete'; region: MapRegion }
  | { type: 'press'; latitude: number; longitude: number }
  | { type: 'markerPress'; id: string }
  | { type: 'offline' }
  | { type: 'online' }
  | { type: 'openUrl'; url: string };

/** Live device position for the blue dot, only when location is already allowed (never prompts). */
function useDeviceLocation(enabled: boolean): LatLng | null {
  const [pos, setPos] = useState<LatLng | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    let sub: Location.LocationSubscription | null = null;
    (async () => {
      try {
        const perm = await Location.getForegroundPermissionsAsync();
        if (!alive || !perm.granted) return;
        const last = await Location.getLastKnownPositionAsync();
        if (alive && last) setPos({ latitude: last.coords.latitude, longitude: last.coords.longitude });
        const s = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.Balanced, distanceInterval: 10, timeInterval: 5_000 },
          (p) => setPos({ latitude: p.coords.latitude, longitude: p.coords.longitude }),
        );
        if (alive) sub = s;
        else s.remove();
      } catch {
        // No location: the dot simply isn't shown.
      }
    })();
    return () => {
      alive = false;
      sub?.remove();
    };
  }, [enabled]);
  return pos;
}

/**
 * Android + web renderer: MapLibre GL JS with OpenFreeMap tiles inside a WebView.
 * No Google Maps, no API key; works in Expo Go and in release builds.
 * iOS uses Apple Maps (`gael-map.ios.tsx`) behind the same props.
 */
export function GaelMap({
  ref,
  initialRegion,
  region,
  padding,
  interactive = true,
  satellite = false,
  showsUserLocation = false,
  userLocation,
  circles,
  markers,
  attributionInset,
  onPress,
  onMarkerPress,
  onRegionChangeStart,
  onRegionChange,
  onRegionChangeComplete,
  style,
}: GaelMapProps) {
  const { colors, dark } = useTheme();
  const reduced = useReducedMotion();
  const frameRef = useRef<MapFrameHandle>(null);
  const [ready, setReady] = useState(false);
  const [offline, setOffline] = useState(false);
  const [generation, setGeneration] = useState(0);
  const opacity = useSharedValue(0);

  const theme: MapTheme = {
    dark,
    satellite,
    paper: colors.paper,
    caption: colors.inkSoft,
    user: colors.accent,
  };

  // The document is built once; everything after that travels as messages.
  const [html] = useState(() =>
    buildMapHtml({
      region: initialRegion,
      padding: padding ?? {},
      interactive,
      theme,
      attributionInset: {
        bottom: attributionInset?.bottom ?? 0,
        right: attributionInset?.right ?? 0,
      },
    }),
  );

  const post = (msg: object) => frameRef.current?.send(JSON.stringify(msg));

  useImperativeHandle(ref, () => ({
    animateToRegion: (r, duration = 450) =>
      post({ type: 'camera', region: r, duration: reduced ? 0 : duration }),
  }));

  const deviceLocation = useDeviceLocation(showsUserLocation && userLocation === undefined);
  const me = showsUserLocation ? (userLocation === undefined ? deviceLocation : userLocation) : null;

  // ------------------------------------------------------------- state -> page
  const themeJson = JSON.stringify(theme);
  useEffect(() => {
    if (ready) frameRef.current?.send(JSON.stringify({ type: 'theme', theme: JSON.parse(themeJson) }));
  }, [ready, themeJson]);

  const paddingJson = JSON.stringify(padding ?? {});
  useEffect(() => {
    if (ready) frameRef.current?.send(`{"type":"padding","padding":${paddingJson}}`);
  }, [ready, paddingJson]);

  useEffect(() => {
    if (ready) frameRef.current?.send(JSON.stringify({ type: 'interactive', value: interactive }));
  }, [ready, interactive]);

  // Camera-following circles leave their center out so panning doesn't resend them.
  const circlesJson = JSON.stringify(
    (circles ?? []).map((c) => ({
      id: c.id,
      lat: c.followsCamera ? 0 : c.center.latitude,
      lng: c.followsCamera ? 0 : c.center.longitude,
      radius: c.radius,
      color: c.color,
      fillOpacity: c.fillOpacity ?? 0.12,
      strokeOpacity: c.strokeOpacity ?? 0.72,
      strokeWidth: c.strokeWidth ?? 1.75,
      followsCamera: !!c.followsCamera,
    })),
  );
  useEffect(() => {
    if (ready) frameRef.current?.send(`{"type":"circles","circles":${circlesJson}}`);
  }, [ready, circlesJson]);

  const markersJson = JSON.stringify(
    (markers ?? []).map((m) => ({
      id: m.id,
      lat: m.coordinate.latitude,
      lng: m.coordinate.longitude,
      color: m.color,
      size: m.size ?? 30,
      dimmed: !!m.dimmed,
      glyph: PLACE_ICON_SVG[m.icon ?? 'pin'],
      label: m.accessibilityLabel ?? '',
    })),
  );
  useEffect(() => {
    if (ready) frameRef.current?.send(`{"type":"markers","markers":${markersJson}}`);
  }, [ready, markersJson]);

  const userJson = JSON.stringify(me ? { lat: me.latitude, lng: me.longitude } : null);
  useEffect(() => {
    if (ready) frameRef.current?.send(`{"type":"user","user":${userJson}}`);
  }, [ready, userJson]);

  // `region` prop: animate whenever its value changes (the first value is the initial frame).
  const regionJson = region ? JSON.stringify(region) : null;
  const lastRegion = useRef(regionJson);
  useEffect(() => {
    if (!ready || !regionJson || regionJson === lastRegion.current) return;
    lastRegion.current = regionJson;
    frameRef.current?.send(
      JSON.stringify({ type: 'camera', region: JSON.parse(regionJson), duration: reduced ? 0 : 420 }),
    );
  }, [ready, regionJson, reduced]);

  // ------------------------------------------------------------- fade in
  useEffect(() => {
    opacity.set(
      withTiming(ready ? 1 : 0, {
        duration: ready ? durations.slow : 0,
        reduceMotion: ReduceMotion.System,
      }),
    );
  }, [ready, opacity]);
  const fade = useAnimatedStyle(() => ({ opacity: opacity.get() }));

  // ------------------------------------------------------------- page -> RN
  const handleMessage = (json: string) => {
    let msg: Inbound;
    try {
      msg = JSON.parse(json) as Inbound;
    } catch {
      return;
    }
    switch (msg.type) {
      case 'ready':
        setOffline(false);
        setReady(true);
        break;
      case 'regionChangeStart':
        onRegionChangeStart?.(msg.region, { isGesture: msg.isGesture });
        break;
      case 'regionChange':
        onRegionChange?.(msg.region);
        break;
      case 'regionChangeComplete':
        onRegionChangeComplete?.(msg.region);
        break;
      case 'press':
        onPress?.({ latitude: msg.latitude, longitude: msg.longitude });
        break;
      case 'markerPress':
        onMarkerPress?.(msg.id);
        break;
      case 'offline':
        if (!ready) setOffline(true);
        break;
      case 'online':
        if (offline) retry();
        break;
      case 'openUrl':
        if (ATTRIBUTION_URLS.includes(msg.url)) Linking.openURL(msg.url).catch(() => {});
        break;
    }
  };

  const retry = () => {
    setOffline(false);
    setReady(false);
    setGeneration((g) => g + 1);
  };

  return (
    <View
      style={[styles.root, { backgroundColor: colors.paper }, style]}
      pointerEvents={interactive || onPress || onMarkerPress ? 'auto' : 'none'}>
      <Animated.View style={[StyleSheet.absoluteFill, fade]}>
        <MapFrame
          key={generation}
          ref={frameRef}
          html={html}
          background={colors.paper}
          onMessage={handleMessage}
        />
      </Animated.View>

      {offline ? (
        <Pressable
          onPress={retry}
          accessibilityRole="button"
          accessibilityLabel="Sin conexión. Toca para reintentar cargar el mapa"
          style={styles.offline}>
          <Icon name="map" size={20} color={colors.inkMuted} strokeWidth={1.85} />
          <AppText variant="caption" color={colors.inkSoft} center>
            Sin conexión. El mapa aparecerá al volver la red.
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  offline: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    paddingHorizontal: space.xxl,
  },
});
