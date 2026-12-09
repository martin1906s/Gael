import * as Location from 'expo-location';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, View, type TextInputInstance } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AlarmForm, type AlarmDraft } from '@/components/editor/alarm-form';
import { EditorSheet } from '@/components/editor/editor-sheet';
import { SHEET_MARGIN } from '@/components/editor/fields';
import { useReverseGeocode, type SearchResult } from '@/components/editor/geocoding';
import { GlassButton, GlassSurface } from '@/components/editor/glass';
import { haptic } from '@/components/editor/haptics';
import { PlaceHeader } from '@/components/editor/place-header';
import { PrimaryButton } from '@/components/editor/primary-button';
import { RadiusSlider } from '@/components/editor/radius-slider';
import { SearchPill } from '@/components/editor/search-pill';
import { EditorMap, type EditorMapHandle } from '@/components/map/editor-map';
import { showModal } from '@/components/ui/action-modal';
import { AppText } from '@/components/ui/app-text';
import { Icon } from '@/components/ui/icon';
import { getTone, previewAlarm, useCurrentLocation } from '@/engine';
import { shareAlarm } from '@/lib/share';
import { deltaForRadius, distanceMeters, type LatLng } from '@/lib/geo';
import { useAlarms } from '@/store/alarms';
import { useSettings } from '@/store/settings';
import { useToneDraft } from '@/store/tone-draft';
import { isAlarmIcon } from '@/theme/alarm-icons';
import { alarmColors, radius as radii, space, type AlarmColor } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';
import type { GeoAlarm, TravelMode } from '@/types/alarm';

/** Used only when we have neither a preset, an alarm, nor the user's location. */
const DEFAULT_CENTER: LatLng = { latitude: -0.1807, longitude: -78.4678 };
/** Min ms between map re-frames while the radius slider moves. */
const FIT_THROTTLE_MS = 140;

type Params = {
  id?: string;
  lat?: string;
  lng?: string;
  r?: string;
  n?: string;
  i?: string;
  c?: string;
};

const SUGGESTED_RADIUS: Record<TravelMode, number> = { walk: 150, bus: 500, car: 1000 };
type PermissionStatus = 'unknown' | 'granted' | 'denied';

function parseCoord(lat?: string, lng?: string): LatLng | null {
  const la = lat != null ? Number(lat) : NaN;
  const lo = lng != null ? Number(lng) : NaN;
  if (!Number.isFinite(la) || !Number.isFinite(lo) || Math.abs(la) > 90 || Math.abs(lo) > 180)
    return null;
  return { latitude: la, longitude: lo };
}

function draftFrom(
  alarm: GeoAlarm | undefined,
  defaultRadius: number,
  shared: Partial<AlarmDraft>,
): AlarmDraft {
  return {
    name: alarm?.name ?? shared.name ?? '',
    icon: alarm?.icon ?? shared.icon ?? 'pin',
    color: alarm?.color ?? shared.color ?? 'sky',
    radius: alarm?.radius ?? shared.radius ?? defaultRadius,
    triggerOn: alarm?.triggerOn ?? 'enter',
    loud: alarm?.loud ?? true,
    vibrate: alarm?.vibrate ?? true,
    speak: alarm?.speak ?? false,
    oneShot: alarm?.oneShot ?? false,
    tone: alarm?.tone,
    note: alarm?.note ?? '',
    travelMode: alarm?.travelMode ?? 'walk',
    approach: alarm?.approach,
    schedule: alarm?.schedule,
    favorite: alarm?.favorite ?? false,
  };
}

function sharedDraft(p: Params): Partial<AlarmDraft> {
  const r = Number(p.r);
  return {
    name: p.n?.trim().slice(0, 40) || undefined,
    icon: isAlarmIcon(p.i) ? p.i : undefined,
    color: (alarmColors as readonly string[]).includes(p.c ?? '') ? (p.c as AlarmColor) : undefined,
    radius: Number.isFinite(r) && r >= 50 && r <= 5000 ? Math.round(r) : undefined,
  };
}

export default function CreateAlarmScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<Params>();
  const editing = useAlarms((s) =>
    params.id ? s.alarms.find((a) => a.id === params.id) : undefined,
  );
  const isEdit = !!editing;
  const defaultRadius = useSettings((s) => s.defaultRadius);
  const location = useCurrentLocation();

  const mapRef = useRef<EditorMapHandle>(null);
  const nameRef = useRef<TextInputInstance>(null);
  const userMoved = useRef(false);
  const radiusTouched = useRef(!!params.id || !!params.r);

  // ------------------------------------------------------------- initial state
  const [preset] = useState<LatLng | null>(() =>
    editing
      ? { latitude: editing.latitude, longitude: editing.longitude }
      : parseCoord(params.lat, params.lng),
  );
  const [draft, setDraft] = useState<AlarmDraft>(() =>
    draftFrom(editing, defaultRadius, editing ? {} : sharedDraft(params)),
  );
  const [initialRegion] = useState(() => {
    const c =
      preset ??
      (location ? { latitude: location.latitude, longitude: location.longitude } : DEFAULT_CENTER);
    return { ...c, ...deltaForRadius(draft.radius, c.latitude) };
  });
  const [center, setCenter] = useState<LatLng>({
    latitude: initialRegion.latitude,
    longitude: initialRegion.longitude,
  });
  // Open directly in expanded mode when editing an existing alarm so all fields are right in view.
  const [expanded, setExpanded] = useState(isEdit);
  const [everExpanded, setEverExpanded] = useState(isEdit);
  const [peek, setPeek] = useState(0);
  const [permission, setPermission] = useState<PermissionStatus>('unknown');
  const [hintDismissed, setHintDismissed] = useState(false);
  const [satellite, setSatellite] = useState(false);

  const patch = (p: Partial<AlarmDraft>) => setDraft((d) => ({ ...d, ...p }));

  // ------------------------------------------------------------- tone picker hand-off
  const toneKey = editing?.id ?? 'new';
  useEffect(
    () =>
      useToneDraft.subscribe((s) => {
        if (s.alarmId === toneKey)
          setDraft((d) => (d.tone === s.tone ? d : { ...d, tone: s.tone }));
      }),
    [toneKey],
  );
  useEffect(() => () => useToneDraft.setState({ alarmId: null, tone: undefined }), []);
  const openSounds = () => {
    useToneDraft.setState({ alarmId: toneKey, tone: draft.tone });
    router.push({ pathname: '/sounds', params: { alarmId: toneKey } });
  };
  const toneLabel = draft.tone ? getTone(draft.tone).name : 'Predeterminado';

  // ------------------------------------------------------------- permission
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        let res = await Location.getForegroundPermissionsAsync();
        if (res.status === 'undetermined' && res.canAskAgain) {
          res = await Location.requestForegroundPermissionsAsync();
        }
        if (alive) setPermission(res.granted ? 'granted' : 'denied');
      } catch {
        if (alive) setPermission('denied');
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  // Without a preset, jump to the user as soon as we know where they are
  // (last known position first, then the engine's live fix) — unless they already moved.
  const centeredOnUser = useRef(!!preset || !!location);
  useEffect(() => {
    if (preset || permission !== 'granted' || centeredOnUser.current) return;
    Location.getLastKnownPositionAsync()
      .then((p) => {
        if (!p || centeredOnUser.current || userMoved.current) return;
        centeredOnUser.current = true;
        mapRef.current?.flyTo(p.coords, undefined, 500);
      })
      .catch(() => {});
  }, [preset, permission]);

  useEffect(() => {
    if (!location || centeredOnUser.current || userMoved.current) return;
    centeredOnUser.current = true;
    mapRef.current?.flyTo(
      { latitude: location.latitude, longitude: location.longitude },
      undefined,
      500,
    );
  }, [location]);

  // ------------------------------------------------------------- address
  const { label, loading: geocoding } = useReverseGeocode(center);
  const addressTitle =
    label?.title ?? (isEdit && editing.address ? editing.address : 'Buscando dirección…');
  const addressSubtitle = label?.subtitle;
  const nameSuggestion = label?.suggestion ?? 'Mi destino';

  // Only worth showing when it changes what happens next: already inside the radius.
  const distance = location ? distanceMeters(location, center) : null;
  const distanceText = distance != null && distance <= draft.radius ? 'En destino' : null;

  // ------------------------------------------------------------- radius <-> map
  const lastFit = useRef(0);
  const zoomRelease = useRef<ReturnType<typeof setTimeout> | null>(null);

  const onRadiusChange = (m: number) => {
    patch({ radius: m });
    const now = Date.now();
    if (now - lastFit.current > FIT_THROTTLE_MS) {
      lastFit.current = now;
      mapRef.current?.fitRadius(m, 220);
    }
  };
  const onTravelMode = (mode: TravelMode) => {
    if (radiusTouched.current) {
      patch({ travelMode: mode });
      return;
    }
    const suggested = SUGGESTED_RADIUS[mode];
    patch({ travelMode: mode, radius: suggested });
    mapRef.current?.fitRadius(suggested, 320);
  };
  const onSlideStart = () => {
    radiusTouched.current = true;
    if (zoomRelease.current) clearTimeout(zoomRelease.current);
    mapRef.current?.setZooming(true);
  };
  const onSlideEnd = (m: number) => {
    radiusTouched.current = true;
    patch({ radius: m });
    mapRef.current?.fitRadius(m, 320);
    zoomRelease.current = setTimeout(() => mapRef.current?.setZooming(false), 700);
  };

  // ------------------------------------------------------------- actions
  const expand = (next: boolean) => {
    setExpanded(next);
    if (next) setEverExpanded(true);
  };

  const recenter = () => {
    if (location) {
      userMoved.current = true;
      mapRef.current?.flyTo({
        latitude: location.latitude,
        longitude: location.longitude,
      });
      return;
    }
    if (permission === 'denied') {
      showModal({
        icon: 'locationOff',
        tone: 'warning',
        title: 'Ubicación desactivada',
        description:
          'Permite el acceso a tu ubicación en Ajustes para centrar el mapa donde estás.',
        actions: [
          { label: 'Ahora no', variant: 'cancel' },
          {
            label: 'Abrir ajustes',
            variant: 'primary',
            onPress: () => Linking.openSettings(),
          },
        ],
      });
    }
  };

  const onPickResult = (r: SearchResult) => {
    userMoved.current = true;
    mapRef.current?.flyTo({ latitude: r.latitude, longitude: r.longitude });
  };

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const save = () => {
    const name =
      draft.name.trim() ||
      (label ? label.suggestion : '') ||
      (label ? label.title : '') ||
      'Mi destino';
    const address = label
      ? [label.title, label.subtitle].filter(Boolean).join(', ')
      : editing?.address;
    const note = draft.note.trim() || undefined;
    const fields = {
      name,
      icon: draft.icon,
      color: draft.color,
      latitude: center.latitude,
      longitude: center.longitude,
      radius: draft.radius,
      address,
      triggerOn: draft.triggerOn,
      oneShot: draft.oneShot,
      loud: draft.loud,
      vibrate: draft.vibrate,
      speak: draft.speak,
      tone: draft.tone,
      note,
      travelMode: draft.travelMode,
      approach: draft.triggerOn === 'enter' ? draft.approach : undefined,
      schedule: draft.schedule,
      favorite: draft.favorite,
    };
    const store = useAlarms.getState();
    let saved: string;
    if (editing) {
      store.update(editing.id, fields);
      saved = editing.id;
    } else {
      saved = store.add({ ...fields, enabled: true }).id;
    }
    if (draft.favorite) useAlarms.getState().setFavorite(saved);
    else if (editing?.favorite) useAlarms.getState().setFavorite(null);
    haptic.success();
    close();
  };

  const confirmDelete = () => {
    if (!editing) return;
    haptic.warning();
    showModal({
      icon: 'trash',
      tone: 'danger',
      title: '¿Eliminar destino?',
      description: `«${editing.name}» dejará de avisarte al llegar.`,
      actions: [
        { label: 'Cancelar', variant: 'cancel' },
        {
          label: 'Eliminar',
          variant: 'destructive',
          icon: 'trash',
          onPress: () => {
            useAlarms.getState().remove(editing.id);
            haptic.medium();
            close();
          },
        },
      ],
    });
  };

  const share = () => {
    if (!editing) return;
    shareAlarm(editing).catch(() => {});
  };

  const preview = () => {
    if (editing) previewAlarm(editing.id).catch(() => {});
  };

  const tint = colors[draft.color];
  const tintSoft = colors[`${draft.color}Soft` as `${AlarmColor}Soft`];
  const showHint = permission === 'denied' && !hintDismissed;

  return (
    <GestureHandlerRootView style={[styles.root, { backgroundColor: colors.paper }]}>
      <EditorMap
        ref={mapRef}
        initialRegion={initialRegion}
        radius={draft.radius}
        color={tint}
        icon={draft.icon}
        satellite={satellite}
        onCenterSettled={setCenter}
        onUserMove={() => {
          userMoved.current = true;
        }}
        // Map ends a little under the collapsed sheet so the pin sits in the visible center.
        style={[StyleSheet.absoluteFill, { bottom: peek > 0 ? peek - 28 : 0 }]}
      />

      {showHint ? (
        <Animated.View
          entering={FadeIn.duration(240).delay(200).reduceMotion(ReduceMotion.System)}
          exiting={FadeOut.duration(150)}
          style={[styles.hint, { top: insets.top + space.sm + 44 + space.md }]}>
          <GlassSurface rounded={radii.lg}>
            <View style={styles.hintRow}>
              <View style={[styles.hintTile, { backgroundColor: colors.sunSoft }]}>
                <Icon name="locationOff" size={20} color={colors.warning} />
              </View>
              <View style={styles.hintTexts}>
                <AppText variant="headline">Sin acceso a tu ubicación</AppText>
                <AppText variant="caption" color={colors.inkSoft}>
                  Mueve el mapa o busca una dirección.
                </AppText>
              </View>
              <Pressable
                hitSlop={12}
                onPress={() => setHintDismissed(true)}
                accessibilityRole="button"
                accessibilityLabel="Ocultar aviso">
                <Icon name="close" size={20} color={colors.inkMuted} />
              </Pressable>
            </View>
          </GlassSurface>
        </Animated.View>
      ) : null}

      {/* Top bar: close · search · recenter */}
      <Animated.View
        entering={FadeIn.duration(240).delay(60).reduceMotion(ReduceMotion.System)}
        style={[styles.topBar, { top: insets.top + space.sm }]}>
        <GlassButton icon="close" label="Cerrar" onPress={close} />
        <SearchPill
          onPick={onPickResult}
          onFocusChange={(f) => {
            if (f) expand(false);
          }}
        />
        <GlassButton
          icon={permission === 'denied' ? 'locationOff' : 'location'}
          label="Mi ubicación"
          onPress={recenter}
          badge={permission === 'denied'}
        />
      </Animated.View>

      {/* Floating satellite layer switch above the collapsed sheet */}
      {!expanded ? (
        <Animated.View
          entering={FadeIn.duration(200).delay(120).reduceMotion(ReduceMotion.System)}
          exiting={FadeOut.duration(140)}
          style={[styles.layerBtn, { bottom: (peek > 0 ? peek : 240) + space.md }]}>
          <GlassButton
            icon="layers"
            size={40}
            active={satellite}
            label={satellite ? 'Mapa estándar' : 'Vista satélite'}
            onPress={() => {
              haptic.selection();
              setSatellite((s) => !s);
            }}
          />
        </Animated.View>
      ) : null}

      <EditorSheet
        expanded={expanded}
        onExpandedChange={expand}
        onPeekHeight={setPeek}
        header={
          <PlaceHeader
            icon={draft.icon}
            color={tint}
            soft={tintSoft}
            title={addressTitle}
            subtitle={addressSubtitle}
            distance={distanceText}
            loading={geocoding && !label}
            expanded={expanded}
            onToggleExpand={() => {
              haptic.light();
              expand(!expanded);
            }}
            onClose={close}
          />
        }
        summary={
          <View style={styles.summary}>
            <RadiusSlider
              value={draft.radius}
              onChange={onRadiusChange}
              onSlideStart={onSlideStart}
              onSlideEnd={onSlideEnd}
            />
          </View>
        }
        footer={<PrimaryButton title="Guardar" onPress={save} />}>
        {everExpanded ? (
          <AlarmForm
            draft={draft}
            onChange={patch}
            nameSuggestion={nameSuggestion}
            nameRef={nameRef}
            onPreview={isEdit ? preview : undefined}
            onDelete={isEdit ? confirmDelete : undefined}
            onShare={isEdit ? share : undefined}
            onTravelMode={onTravelMode}
            toneLabel={toneLabel}
            onPickTone={openSounds}
          />
        ) : null}
      </EditorSheet>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: {
    position: 'absolute',
    left: space.lg,
    right: space.lg,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.sm,
  },
  hint: { position: 'absolute', left: space.lg, right: space.lg },
  hintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.lg,
  },
  hintTile: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hintTexts: { flex: 1, gap: 2 },
  layerBtn: { position: 'absolute', right: space.lg },
  summary: { paddingHorizontal: SHEET_MARGIN, paddingBottom: space.sm },
});
