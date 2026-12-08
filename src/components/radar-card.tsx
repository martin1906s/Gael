import { Linking, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/cartoon-button';
import { Card } from '@/components/ui/card';
import { IconTile } from '@/components/ui/icon-tile';
import { requestPermissions, useEngineStatus } from '@/engine';
import { useTheme } from '@/theme/use-theme';
import { space } from '@/theme/tokens';
import type { GeoAlarm } from '@/types/alarm';

export interface RadarCardProps {
  alarms: GeoAlarm[];
}

/**
 * Contextual status card. Renders only when something needs fixing
 * (location permission missing, or monitoring stopped while alarms are on).
 * When everything works it renders nothing: the list speaks for itself.
 */
export function RadarCard({ alarms }: RadarCardProps) {
  const { colors } = useTheme();
  const { mode, permission } = useEngineStatus();

  const hasActive = alarms.some((a) => a.enabled);
  const noPermission = permission === 'denied' || permission === 'undetermined';
  const stopped = !noPermission && mode === 'off' && hasActive;
  if (!noPermission && !stopped) return null;

  const title = noPermission ? 'Ubicación desactivada' : 'Alarmas en pausa';
  const body = noPermission ? 'Sin ubicación no podemos avisarte.' : 'Abre los ajustes para reactivar la ubicación.';
  const cta = permission === 'undetermined' ? 'Permitir ubicación' : 'Abrir ajustes';

  const fix = async () => {
    if (permission === 'undetermined') {
      const res = await requestPermissions();
      if (!res.foreground) Linking.openSettings();
      return;
    }
    Linking.openSettings();
  };

  return (
    <Animated.View entering={FadeIn.duration(240)} exiting={FadeOut.duration(180)}>
      <Card contentStyle={styles.face}>
        <View style={styles.row}>
          <IconTile icon="locationOff" color={colors.danger} background={colors.coralSoft} size={40} iconSize={20} />
          <View style={styles.text}>
            <AppText variant="headline">{title}</AppText>
            <AppText variant="callout" color={colors.inkSoft}>
              {body}
            </AppText>
          </View>
        </View>
        <Button title={cta} variant="tinted" size="md" onPress={fix} />
      </Card>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  face: { padding: space.lg, gap: space.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  text: { flex: 1, gap: 2 },
});
