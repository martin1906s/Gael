/**
 * Full-screen arrival alarm ("Tu destino te despierta").
 *
 * Content budget: time, alarm name, place, slide to stop, snooze. The user's own
 * arrival note is the only extra, shown large, and only when they wrote one.
 * Map backdrop veiled by a gradient; adaptive to light and dark.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  ReduceMotion,
  useReducedMotion,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GaelMap } from '@/components/map/gael-map';
import { withAlpha } from '@/components/ringing/color';
import { PlaceBeacon } from '@/components/ringing/place-beacon';
import { SlideToStop } from '@/components/ringing/slide-to-stop';
import { AppText } from '@/components/ui/app-text';
import { Icon } from '@/components/ui/icon';
import { PressableScale } from '@/components/ui/pressable-scale';
import { snoozeAlarm, stopRinging } from '@/engine';
import { useEngineStore } from '@/engine/status';
import { deltaForRadius } from '@/lib/geo';
import { useAlarms } from '@/store/alarms';
import { fonts, hairline, radius, space, type as typeScale } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

const SNOOZE_MINUTES = 5;
const timeFmt = new Intl.DateTimeFormat('es', { hour: '2-digit', minute: '2-digit' });

function useNow(intervalMs = 10_000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

function leave() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

const enter = (i: number) =>
  FadeInDown.duration(380)
    .delay(60 + i * 40)
    .reduceMotion(ReduceMotion.System);

export default function RingingScreen() {
  const { colors, dark } = useTheme();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const ringingId = useAlarms((s) => s.ringingId);
  const alarm = useAlarms((s) => s.alarms.find((a) => a.id === s.ringingId) ?? null);
  const ringing = useEngineStore((s) => s.ringing);
  const now = useNow();
  const leaving = useRef(false);

  useEffect(() => {
    if ((!ringingId || !alarm) && !leaving.current) {
      leaving.current = true;
      leave();
    }
  }, [ringingId, alarm]);

  if (!alarm) return <View style={[styles.root, { backgroundColor: colors.paper }]} />;

  const tint = colors[alarm.color];
  const isPreview = ringing?.alarmId === alarm.id && ringing.preview;
  const silenced = ringing?.alarmId === alarm.id && ringing.silenced;
  const place = alarm.address?.split(',')[0]?.trim();

  const subtitle = isPreview
    ? 'Prueba de alarma'
    : alarm.triggerOn === 'exit'
      ? place
        ? `Saliste de ${place}`
        : 'Saliste de la zona'
      : place
        ? `Llegaste a ${place}`
        : 'Llegaste a tu destino';

  const stop = async () => {
    if (leaving.current) return;
    leaving.current = true;
    await stopRinging();
    leave();
  };

  const snooze = async () => {
    if (leaving.current) return;
    leaving.current = true;
    await snoozeAlarm(alarm.id, SNOOZE_MINUTES);
    leave();
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.paper }]}>
      {/* Upper atmospheric live cartographic backdrop */}
      <View pointerEvents="none" style={styles.mapStage}>
        <GaelMap
          style={StyleSheet.absoluteFill}
          interactive={false}
          initialRegion={{
            latitude: alarm.latitude,
            longitude: alarm.longitude,
            ...deltaForRadius(alarm.radius, alarm.latitude),
          }}
          circles={[
            {
              id: alarm.id,
              center: { latitude: alarm.latitude, longitude: alarm.longitude },
              radius: alarm.radius,
              color: tint,
              fillOpacity: dark ? 0.2 : 0.12,
              strokeOpacity: 0.72,
              strokeWidth: 1.75,
            },
          ]}
        />

        <LinearGradient
          colors={[
            withAlpha(colors.paper, dark ? 0.28 : 0.22),
            withAlpha(colors.paper, dark ? 0.82 : 0.78),
            colors.paper,
          ]}
          locations={[0, 0.62, 0.96]}
          style={StyleSheet.absoluteFill}
        />
      </View>

      <View
        style={[
          styles.content,
          {
            paddingTop: insets.top + space.md,
            paddingBottom: insets.bottom + space.xl,
          },
        ]}>
        {/* Time: large light numerals, iOS Clock style */}
        <Animated.View
          entering={FadeIn.duration(320).reduceMotion(ReduceMotion.System)}
          style={styles.topRow}>
          <Text
            allowFontScaling={false}
            accessibilityLabel={`Son las ${timeFmt.format(now)}`}
            style={[styles.clock, { color: colors.ink }]}>
            {timeFmt.format(now)}
          </Text>
        </Animated.View>

        {/* Beacon, name, place */}
        <View style={styles.center}>
          <Animated.View entering={enter(0)}>
            <PlaceBeacon icon={alarm.icon} color={tint} reducedMotion={reducedMotion} />
          </Animated.View>

          <Animated.View entering={enter(1)} style={styles.texts}>
            <AppText
              variant="largeTitle"
              color={colors.ink}
              center
              numberOfLines={2}
              adjustsFontSizeToFit
              minimumFontScale={0.72}
              accessibilityRole="header">
              {alarm.name}
            </AppText>

            <AppText variant="body" color={colors.inkSoft} center numberOfLines={2}>
              {subtitle}
            </AppText>

            {alarm.note?.trim() ? (
              <AppText
                variant="title"
                color={colors.ink}
                center
                numberOfLines={4}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
                style={styles.note}>
                {alarm.note.trim()}
              </AppText>
            ) : null}

            {silenced ? (
              <View style={styles.silenced}>
                <Icon name="bellOff" size={15} color={colors.inkMuted} />
                <AppText variant="caption" color={colors.inkMuted}>
                  Silenciada
                </AppText>
              </View>
            ) : null}
          </Animated.View>
        </View>

        {/* Tactile Bottom Controls */}
        <Animated.View entering={enter(2)} style={styles.controls}>
          <SlideToStop
            label="Desliza para detener"
            onComplete={stop}
            tint={tint}
            reducedMotion={reducedMotion}
          />

          {!isPreview ? (
            <PressableScale
              onPress={snooze}
              haptic="light"
              scaleTo={0.97}
              accessibilityRole="button"
              accessibilityLabel={`Posponer ${SNOOZE_MINUTES} minutos`}
              hitSlop={8}
              style={[
                styles.snooze,
                {
                  backgroundColor: colors.fill,
                  borderColor: colors.line,
                },
              ]}>
              <Icon name="timer" size={17} color={colors.ink} strokeWidth={2} />
              <AppText variant="callout" color={colors.ink} style={styles.semibold}>
                Posponer {SNOOZE_MINUTES} min
              </AppText>
            </PressableScale>
          ) : null}
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  mapStage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '62%',
  },
  content: {
    flex: 1,
    paddingHorizontal: space.xl,
    justifyContent: 'space-between',
  },
  topRow: { alignItems: 'center' },
  // System font at a light weight (SF Pro / Roboto) — the iOS Clock numerals.
  clock: {
    fontSize: typeScale.hero.fontSize * 2,
    lineHeight: typeScale.hero.lineHeight * 2,
    fontWeight: '200',
    letterSpacing: typeScale.hero.letterSpacing * 1.5,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  center: { alignItems: 'center' },
  texts: {
    alignItems: 'center',
    gap: space.sm,
    alignSelf: 'stretch',
    marginTop: -space.md,
  },
  note: { marginTop: space.md, alignSelf: 'stretch' },
  silenced: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs + 2,
    marginTop: space.xs,
  },
  controls: { gap: space.md + 2, alignItems: 'stretch' },
  snooze: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 44,
    paddingHorizontal: space.xl,
    borderRadius: radius.pill,
    borderWidth: hairline,
  },
  semibold: { fontFamily: fonts.semibold },
});
