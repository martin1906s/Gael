import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, StyleSheet, View } from 'react-native';
import MapView, { Circle, Marker, PROVIDER_DEFAULT } from 'react-native-maps';
import Animated, {
  Extrapolation,
  FadeIn,
  FadeInDown,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/empty-state';
import { PlacePin } from '@/components/home-map';
import { darkMapStyle, lightMapStyle } from '@/components/map/map-style';
import { AppText } from '@/components/ui/app-text';
import { Switch } from '@/components/ui/cartoon-switch';
import { SCREEN_MARGIN } from '@/components/ui/glass-header';
import { IconButton } from '@/components/ui/icon-button';
import { IconTile } from '@/components/ui/icon-tile';
import { ListRow, ListSection } from '@/components/ui/list';
import { useHaptics } from '@/components/ui/use-haptics';
import { previewAlarm, useEngineStatus } from '@/engine';
import { deltaForRadius, distanceMeters, formatDistance } from '@/lib/geo';
import { relativeTime } from '@/lib/time';
import { useAlarms } from '@/store/alarms';
import { useTheme } from '@/theme/use-theme';
import { radius, space, springs } from '@/theme/tokens';

const HERO = 300;
const NEAR_KM = 30;

export default function AlarmDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors, dark } = useTheme();
  const insets = useSafeAreaInsets();
  const haptics = useHaptics();
  const reduced = useReducedMotion();
  const alarm = useAlarms((s) => s.alarms.find((a) => a.id === id));
  const toggle = useAlarms((s) => s.toggle);
  const remove = useAlarms((s) => s.remove);
  const { location } = useEngineStatus();
  const [testing, setTesting] = useState(false);

  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.set(e.contentOffset.y);
  });
  // Map stretches on pull-down and parallaxes on scroll.
  const heroStyle = useAnimatedStyle(() => {
    const y = scrollY.get();
    return {
      transform: [
        { translateY: y < 0 ? y / 2 : y * 0.45 },
        { scale: interpolate(y, [-200, 0], [1.4, 1], Extrapolation.CLAMP) },
      ],
    };
  });

  if (!alarm) {
    return (
      <View style={[styles.root, styles.missing, { backgroundColor: colors.paper }]}>
        <EmptyState
          icon="locationOff"
          title="Esta alarma ya no existe"
          action={{ title: 'Volver', icon: 'back', onPress: () => router.back() }}
        />
      </View>
    );
  }

  const tint = colors[alarm.color];
  const soft = colors[`${alarm.color}Soft`];
  const distance = location ? distanceMeters(location, alarm) : null;
  const inside = distance !== null && distance <= alarm.radius;
  const near = distance !== null && distance - alarm.radius < NEAR_KM * 1000;

  const confirmDelete = () => {
    haptics.warning();
    Alert.alert('¿Eliminar alarma?', `«${alarm.name}» se borrará.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: () => {
          router.back();
          remove(alarm.id);
        },
      },
    ]);
  };

  const test = async () => {
    setTesting(true);
    try {
      await previewAlarm(alarm.id);
    } catch (e) {
      Alert.alert('No se pudo probar', e instanceof Error ? e.message : 'Inténtalo de nuevo.');
    } finally {
      setTesting(false);
    }
  };

  const enter = (i: number) =>
    reduced
      ? FadeIn.duration(200)
      : FadeInDown.springify()
          .damping(springs.gentle.damping)
          .stiffness(springs.gentle.stiffness)
          .delay(60 + i * 40);

  return (
    <View style={[styles.root, { backgroundColor: colors.paper }]}>
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingBottom: insets.bottom + space.xxl }}
        showsVerticalScrollIndicator={false}>
        <Animated.View style={[styles.hero, { height: HERO + insets.top }, heroStyle]} pointerEvents="none">
          <MapView
            style={StyleSheet.absoluteFill}
            provider={PROVIDER_DEFAULT}
            initialRegion={{
              latitude: alarm.latitude,
              longitude: alarm.longitude,
              ...deltaForRadius(alarm.radius, alarm.latitude),
            }}
            scrollEnabled={false}
            zoomEnabled={false}
            pitchEnabled={false}
            rotateEnabled={false}
            toolbarEnabled={false}
            showsUserLocation={!!location}
            showsMyLocationButton={false}
            showsPointsOfInterests={false}
            userInterfaceStyle={dark ? 'dark' : 'light'}
            customMapStyle={Platform.OS === 'android' ? (dark ? darkMapStyle : lightMapStyle) : undefined}
            mapPadding={{ top: insets.top, right: 0, bottom: radius.xl, left: 0 }}>
            <Circle center={alarm} radius={alarm.radius} strokeWidth={1.5} strokeColor={tint} fillColor={`${tint}26`} />
            <Marker coordinate={alarm} anchor={{ x: 0.5, y: 0.5 }}>
              <PlacePin alarm={alarm} size={36} />
            </Marker>
          </MapView>
        </Animated.View>

        <View style={[styles.sheet, { backgroundColor: colors.paper }]}>
          <Animated.View entering={enter(0)} style={styles.head}>
            <IconTile icon={alarm.icon} color={tint} background={soft} size={52} iconSize={26} />
            <View style={styles.headText}>
              <AppText variant="title" numberOfLines={2}>
                {alarm.name}
              </AppText>
              {alarm.address ? (
                <AppText variant="callout" color={colors.inkSoft} numberOfLines={1}>
                  {alarm.address}
                </AppText>
              ) : null}
            </View>
          </Animated.View>

          <Animated.View entering={enter(1)}>
            <ListSection inset={16}>
              <ListRow
                title="Activa"
                trailing={
                  <Switch value={alarm.enabled} onValueChange={(v) => toggle(alarm.id, v)} accessibilityLabel="Activa" />
                }
              />
            </ListSection>
          </Animated.View>

          <Animated.View entering={enter(2)}>
            <ListSection>
              <ListRow icon="radius" title="Radio" iconTone="neutral" value={formatDistance(alarm.radius)} />
              <ListRow
                icon={alarm.triggerOn === 'enter' ? 'target' : 'route'}
                title="Suena" iconTone="neutral"
                value={alarm.triggerOn === 'enter' ? 'Al llegar' : 'Al salir'}
              />
              <ListRow
                icon={alarm.loud ? 'alarm' : 'bellIdle'}
                title="Aviso" iconTone="neutral"
                value={alarm.loud ? 'Alarma' : 'Notificación'}
              />
              {alarm.oneShot ? <ListRow icon="repeat" title="Repetir" iconTone="neutral" value="Solo una vez" /> : null}
              {near && distance !== null ? (
                <ListRow
                  icon="location"
                  title="Distancia" iconTone="neutral"
                  value={inside ? 'Estás dentro' : formatDistance(distance - alarm.radius)}
                />
              ) : null}
              {alarm.lastTriggeredAt ? (
                <ListRow icon="clock" title="Última vez" iconTone="neutral" value={relativeTime(alarm.lastTriggeredAt)} />
              ) : null}
            </ListSection>
          </Animated.View>

          {alarm.note ? (
            <Animated.View entering={enter(3)}>
              <ListSection header="Nota" inset={16}>
                <View style={styles.note}>
                  <AppText variant="body">{alarm.note}</AppText>
                </View>
              </ListSection>
            </Animated.View>
          ) : null}

          <Animated.View entering={enter(4)} style={styles.actions}>
            <ListSection>
              <ListRow
                icon="edit"
                title="Editar"
                onPress={() => router.push({ pathname: '/create', params: { id: alarm.id } })}
              />
              <ListRow icon="play" title="Probar alarma" onPress={test} loading={testing} chevron={false} />
            </ListSection>
            <ListSection>
              <ListRow icon="trash" title="Eliminar alarma" destructive onPress={confirmDelete} chevron={false} />
            </ListSection>
          </Animated.View>
        </View>
      </Animated.ScrollView>

      <View style={[styles.back, { top: insets.top + space.sm }]}>
        <IconButton icon="back" variant="blur" accessibilityLabel="Volver" onPress={() => router.back()} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  missing: { justifyContent: 'center' },
  hero: { width: '100%', overflow: 'hidden' },
  sheet: {
    marginTop: -radius.xl,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderCurve: 'continuous',
    paddingHorizontal: SCREEN_MARGIN,
    paddingTop: space.xl,
    gap: space.xl,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingBottom: space.xs },
  headText: { flex: 1, gap: 2 },
  note: { paddingHorizontal: space.lg, paddingVertical: space.md + 2 },
  actions: { gap: space.xl },
  back: { position: 'absolute', left: space.lg },
});
