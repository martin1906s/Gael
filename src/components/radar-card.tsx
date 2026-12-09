import { useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { AppText } from '@/components/ui/app-text';
import { SCREEN_MARGIN } from '@/components/ui/glass-header';
import { Icon } from '@/components/ui/icon';
import { openBatterySettings, requestPermissions, useEngineStatus } from '@/engine';
import { useBatteryOptimized } from '@/lib/use-battery-optimized';
import { useTheme } from '@/theme/use-theme';
import { fonts, hairline, radius, space } from '@/theme/tokens';
import type { GeoAlarm } from '@/types/alarm';

let batteryDismissed = false;

export interface RadarCardProps {
  alarms: GeoAlarm[];
}

/**
 * Compact, card-free inline status strip.
 * Renders only when location permission is missing or monitoring stopped while alarms are active.
 */
export function RadarCard({ alarms }: RadarCardProps) {
  const { colors } = useTheme();
  const { mode, permission } = useEngineStatus();

  const battery = useBatteryOptimized();
  const [dismissed, setDismissed] = useState(batteryDismissed);

  const hasActive = alarms.some((a) => a.enabled);
  const noPermission = permission === 'denied' || permission === 'undetermined';
  const stopped = !noPermission && mode === 'off' && hasActive;
  const batteryRisk = !noPermission && !stopped && hasActive && battery === true && !dismissed;
  if (!noPermission && !stopped && !batteryRisk) return null;

  const title = batteryRisk
    ? 'Gael puede dejar de vigilar en segundo plano'
    : noPermission
      ? 'Ubicación desactivada'
      : 'Monitoreo en pausa';
  const cta = batteryRisk ? 'Corregir' : permission === 'undetermined' ? 'Permitir' : 'Ajustes';

  const fix = async () => {
    if (batteryRisk) {
      openBatterySettings().catch(() => {});
      return;
    }
    if (permission === 'undetermined') {
      const res = await requestPermissions();
      if (!res.foreground) Linking.openSettings();
      return;
    }
    Linking.openSettings();
  };

  return (
    <Animated.View
      entering={FadeIn.duration(200)}
      exiting={FadeOut.duration(150)}
      style={[
        styles.strip,
        {
          backgroundColor: colors.fill,
          borderTopColor: colors.line,
          borderBottomColor: colors.line,
        },
      ]}>
      <Icon
        name={batteryRisk ? 'bolt' : 'locationOff'}
        size={18}
        color={colors.warning}
        strokeWidth={2.1}
      />
      <View style={styles.text}>
        <AppText variant="callout" style={styles.title} numberOfLines={batteryRisk ? 2 : 1}>
          {title}
        </AppText>
        {batteryRisk ? null : (
          <AppText variant="caption" color={colors.inkSoft} numberOfLines={1}>
            Actívala para recibir avisos al llegar.
          </AppText>
        )}
      </View>
      <Pressable
        onPress={fix}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={cta}
        style={({ pressed }) => [
          styles.cta,
          { backgroundColor: colors.card, opacity: pressed ? 0.75 : 1 },
        ]}>
        <AppText variant="caption" color={colors.ink} style={styles.ctaText}>
          {cta}
        </AppText>
      </Pressable>
      {batteryRisk ? (
        <Pressable
          onPress={() => {
            batteryDismissed = true;
            setDismissed(true);
          }}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Ocultar aviso"
          style={styles.dismiss}>
          <Icon name="close" size={18} color={colors.inkMuted} />
        </Pressable>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: SCREEN_MARGIN,
    paddingVertical: space.md,
    borderTopWidth: hairline,
    borderBottomWidth: hairline,
  },
  text: { flex: 1, gap: 1 },
  title: { fontFamily: fonts.semibold },
  cta: {
    paddingHorizontal: space.md,
    height: 30,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dismiss: { width: 32, height: 44, alignItems: 'center', justifyContent: 'center' },
  ctaText: { fontFamily: fonts.semibold },
});
