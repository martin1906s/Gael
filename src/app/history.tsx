import { router } from 'expo-router';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, LinearTransition, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/empty-state';
import { AppText } from '@/components/ui/app-text';
import { GlassHeader, LargeTitle, SCREEN_MARGIN, useLargeHeader } from '@/components/ui/glass-header';
import { Icon } from '@/components/ui/icon';
import { IconButton } from '@/components/ui/icon-button';
import { IconTile } from '@/components/ui/icon-tile';
import { ListSection } from '@/components/ui/list';
import { dayHeading, formatTime } from '@/lib/time';
import { useAlarms } from '@/store/alarms';
import { useTheme } from '@/theme/use-theme';
import { hairline, space, springs } from '@/theme/tokens';
import type { HistoryEntry } from '@/types/alarm';

const ROW_PAD = 16;
const TILE = 36;
const STAGGER_MS = 40;
const STAGGER_CAP = 6;

export default function HistoryScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const { scrollY, onScroll, contentTop } = useLargeHeader();
  const history = useAlarms((s) => s.history);
  const alarms = useAlarms((s) => s.alarms);
  const clearHistory = useAlarms((s) => s.clearHistory);

  // Group consecutive entries by day ("Hoy", "Ayer", "martes, 8 de diciembre").
  const groups: { label: string; items: HistoryEntry[] }[] = [];
  for (const h of history) {
    const label = dayHeading(h.at);
    const g = groups[groups.length - 1];
    if (g && g.label === label) g.items.push(h);
    else groups.push({ label, items: [h] });
  }

  const confirmClear = () =>
    Alert.alert('¿Borrar historial?', 'Tus alarmas no cambian.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Borrar', style: 'destructive', onPress: clearHistory },
    ]);

  return (
    <View style={[styles.root, { backgroundColor: colors.paper }]}>
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingTop: contentTop, paddingBottom: insets.bottom + space.xxl }}
        showsVerticalScrollIndicator={false}>
        <LargeTitle scrollY={scrollY} title="Historial" />

        {history.length === 0 ? (
          <EmptyState icon="history" title="Aún no ha sonado ninguna alarma" />
        ) : (
          <View style={styles.content}>
            {groups.map((g, gi) => (
              <Animated.View
                key={g.label}
                layout={LinearTransition}
                entering={
                  reduced
                    ? FadeIn.duration(200)
                    : FadeInDown.springify()
                        .damping(springs.gentle.damping)
                        .stiffness(springs.gentle.stiffness)
                        .delay(Math.min(gi, STAGGER_CAP) * STAGGER_MS)
                }
                exiting={FadeOut.duration(150)}>
                <ListSection header={g.label} inset={ROW_PAD + TILE + 14}>
                  {g.items.map((h, i) => {
                    const alarm = alarms.find((a) => a.id === h.alarmId);
                    return (
                      <Entry
                        key={h.id}
                        entry={h}
                        first={i === 0}
                        last={i === g.items.length - 1}
                        onPress={
                          alarm ? () => router.push({ pathname: '/alarm/[id]', params: { id: alarm.id } }) : undefined
                        }
                      />
                    );
                  })}
                </ListSection>
              </Animated.View>
            ))}
          </View>
        )}
      </Animated.ScrollView>

      <GlassHeader
        scrollY={scrollY}
        title="Historial"
        left={<IconButton icon="back" accessibilityLabel="Volver" onPress={() => router.back()} />}
        right={
          history.length > 0 ? (
            <IconButton
              icon="trash"
              accessibilityLabel="Borrar historial"
              iconColor={colors.danger}
              onPress={confirmClear}
            />
          ) : null
        }
      />
    </View>
  );
}

/** Timeline row: icon tile on a hairline rail, alarm name, time. */
function Entry({
  entry,
  first,
  last,
  onPress,
}: {
  entry: HistoryEntry;
  first: boolean;
  last: boolean;
  onPress?: () => void;
}) {
  const { colors, dark } = useTheme();
  const alarm = useAlarms((s) => s.alarms.find((a) => a.id === entry.alarmId));
  const colorKey = entry.color ?? alarm?.color;
  const tint = colorKey ? colors[colorKey] : colors.inkSoft;
  const soft = colorKey ? colors[`${colorKey}Soft`] : colors.fill;
  const time = formatTime(entry.at);

  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${entry.alarmName}, sonó a las ${time}`}
      style={({ pressed }) => [
        styles.row,
        pressed && { backgroundColor: dark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)' },
      ]}>
      <View style={styles.rail} pointerEvents="none">
        {!first ? <View style={[styles.railTop, { backgroundColor: colors.line }]} /> : null}
        {!last ? <View style={[styles.railBottom, { backgroundColor: colors.line }]} /> : null}
        <IconTile icon={entry.icon} color={tint} background={soft} size={TILE} iconSize={18} />
      </View>
      <AppText variant="body" numberOfLines={1} style={styles.name}>
        {entry.alarmName}
      </AppText>
      <AppText variant="callout" tabular color={colors.inkMuted}>
        {time}
      </AppText>
      {onPress ? <Icon name="forward" size={18} color={colors.inkMuted} strokeWidth={2.2} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: SCREEN_MARGIN, gap: space.xxl },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: ROW_PAD,
    minHeight: 60,
  },
  rail: { width: TILE, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  railTop: { position: 'absolute', top: 0, height: '50%', width: hairline * 3 },
  railBottom: { position: 'absolute', bottom: 0, height: '50%', width: hairline * 3 },
  name: { flex: 1 },
});
