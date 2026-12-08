/**
 * Full-screen alarm. Registered by the root layout as a `fullScreenModal`
 * with gestures disabled; shown whenever `useAlarms().ringingId` is set.
 *
 * Content budget: time, alarm name, place, slide to stop, snooze. Nothing else.
 */
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { mix, withAlpha } from '@/components/ringing/color';
import { PlaceBeacon } from '@/components/ringing/place-beacon';
import { SlideToStop } from '@/components/ringing/slide-to-stop';
import { AppText } from '@/components/ui/app-text';
import { Icon } from '@/components/ui/icon';
import { PressableScale } from '@/components/ui/pressable-scale';
import { snoozeAlarm, stopRinging } from '@/engine';
import { useEngineStore } from '@/engine/status';
import { useAlarms } from '@/store/alarms';
import { palette, radius, space } from '@/theme/tokens';

const SNOOZE_MINUTES = 5;
/** Always-dark surface: white foreground at fixed opacities. */
const WHITE = palette.card;
const FG_SOFT = withAlpha(WHITE, 0.62);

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
  FadeIn.duration(420)
    .delay(80 + i * 40)
    .reduceMotion(ReduceMotion.System);

export default function RingingScreen() {
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const ringingId = useAlarms((s) => s.ringingId);
  const alarm = useAlarms((s) => s.alarms.find((a) => a.id === s.ringingId) ?? null);
  const ringing = useEngineStore((s) => s.ringing);
  const now = useNow();
  const leaving = useRef(false);

  // Closed from elsewhere (notification dismissed, alarm deleted…) → get out.
  useEffect(() => {
    if ((!ringingId || !alarm) && !leaving.current) {
      leaving.current = true;
      leave();
    }
  }, [ringingId, alarm]);

  if (!alarm) return <View style={[styles.root, { backgroundColor: palette.ink }]} />;

  const base = palette[alarm.color];
  // Deep, quiet gradient tinted by the alarm color — dark at the bottom for the controls.
  const top = mix(base, palette.ink, 0.5);
  const middle = mix(base, palette.ink, 0.8);
  const bottom = palette.ink;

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
    <View style={styles.root}>
      <LinearGradient
        colors={[top, middle, bottom]}
        locations={[0, 0.55, 1]}
        style={StyleSheet.absoluteFill}
      />

      <View
        style={[
          styles.content,
          { paddingTop: insets.top + space.xl, paddingBottom: insets.bottom + space.xl },
        ]}>
        {/* Time */}
        <Animated.View entering={enter(0)} style={styles.header}>
          <Text
            style={styles.clock}
            allowFontScaling={false}
            accessibilityLabel={`Son las ${timeFmt.format(now)}`}>
            {timeFmt.format(now)}
          </Text>
        </Animated.View>

        {/* Beacon + name */}
        <View style={styles.center}>
          <Animated.View entering={enter(1)}>
            <PlaceBeacon icon={alarm.icon} color={base} reducedMotion={reducedMotion} />
          </Animated.View>
          <Animated.View entering={enter(2)} style={styles.texts}>
            <AppText
              variant="largeTitle"
              color={WHITE}
              center
              numberOfLines={2}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
              accessibilityRole="header">
              {alarm.name}
            </AppText>
            <AppText variant="body" color={FG_SOFT} center numberOfLines={2}>
              {subtitle}
            </AppText>
            {silenced ? (
              <View style={styles.silenced}>
                <Icon name="bellOff" size={16} color={FG_SOFT} />
                <AppText variant="caption" color={FG_SOFT}>
                  Silenciada
                </AppText>
              </View>
            ) : null}
          </Animated.View>
        </View>

        {/* Controls */}
        <Animated.View entering={enter(3)} style={styles.controls}>
          <SlideToStop
            label="Desliza para detener"
            onComplete={stop}
            tint={base}
            textColor={WHITE}
            reducedMotion={reducedMotion}
          />
          {!isPreview && (
            <PressableScale
              onPress={snooze}
              haptic="light"
              scaleTo={0.97}
              accessibilityRole="button"
              accessibilityLabel={`Posponer ${SNOOZE_MINUTES} minutos`}
              hitSlop={8}
              style={styles.snooze}>
              {Platform.OS === 'ios' ? (
                <BlurView
                  intensity={40}
                  tint="systemUltraThinMaterialDark"
                  style={StyleSheet.absoluteFill}
                />
              ) : null}
              <Icon name="timer" size={18} color={WHITE} />
              <AppText variant="callout" color={WHITE}>
                Posponer {SNOOZE_MINUTES} min
              </AppText>
            </PressableScale>
          )}
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.ink },
  content: { flex: 1, paddingHorizontal: space.xl, justifyContent: 'space-between' },
  header: { alignItems: 'center' },
  // System font at a thin weight: SF Pro Thin on iOS, Roboto Thin on Android — iOS Clock numerals.
  clock: {
    color: WHITE,
    fontSize: 84,
    lineHeight: 96,
    fontWeight: '200',
    letterSpacing: -2,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  center: { alignItems: 'center' },
  texts: { alignItems: 'center', gap: space.sm, alignSelf: 'stretch', marginTop: -space.lg },
  silenced: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs + 2,
    marginTop: space.xs,
  },
  controls: { gap: space.lg, alignItems: 'stretch' },
  snooze: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 44,
    paddingHorizontal: space.xl,
    borderRadius: radius.pill,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: withAlpha(WHITE, 0.18),
    backgroundColor: withAlpha(WHITE, Platform.OS === 'ios' ? 0.08 : 0.12),
  },
});
