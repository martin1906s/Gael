import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  LinearTransition,
  useReducedMotion,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/empty-state';
import { showModal } from '@/components/ui/action-modal';
import { AppText } from '@/components/ui/app-text';
import { GlassHeader, LargeTitle, SCREEN_MARGIN, useLargeHeader } from '@/components/ui/glass-header';
import { Icon } from '@/components/ui/icon';
import { IconButton } from '@/components/ui/icon-button';
import { IconTile } from '@/components/ui/icon-tile';
import { dayHeading, formatTime } from '@/lib/time';
import { useAlarms } from '@/store/alarms';
import { hairline, space, springs } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';
import type { HistoryEntry } from '@/types/alarm';

const TILE = 34;
const GAP = 14;
const INSET = SCREEN_MARGIN + TILE + GAP;
const STAGGER_MS = 35;
const STAGGER_CAP = 6;

export default function HistoryScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const { scrollY, onScroll, contentTop } = useLargeHeader();
  const history = useAlarms((s) => s.history);
  const alarms = useAlarms((s) => s.alarms);
  const clearHistory = useAlarms((s) => s.clearHistory);

  const groups: { label: string; items: HistoryEntry[] }[] = [];
  for (const h of history) {
    const label = dayHeading(h.at);
    const g = groups[groups.length - 1];
    if (g && g.label === label) g.items.push(h);
    else groups.push({ label, items: [h] });
  }

  const confirmClear = () =>
    showModal({
      icon: 'trash',
      tone: 'danger',
      title: '¿Borrar historial?',
      description: 'Tus destinos guardados no cambian.',
      actions: [
        { label: 'Cancelar', variant: 'cancel' },
        {
          label: 'Borrar todo',
          variant: 'destructive',
          icon: 'trash',
          onPress: clearHistory,
        },
      ],
    });

  return (
    <View style={[styles.root, { backgroundColor: colors.paper }]}>
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingTop: contentTop, paddingBottom: insets.bottom + space.xxl }}
        showsVerticalScrollIndicator={false}>
        <LargeTitle scrollY={scrollY} title="Historial" />

        {history.length === 0 ? (
          <EmptyState icon="history" title="Aún no has llegado a ningún destino" />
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
                exiting={FadeOut.duration(150)}
                style={styles.group}>
                <AppText variant="overline" color={colors.inkMuted} style={styles.dayHeader}>
                  {g.label.toUpperCase()}
                </AppText>
                <View style={[styles.hairline, { backgroundColor: colors.line }]} />
                {g.items.map((h, i) => {
                  const alarm = alarms.find((a) => a.id === h.alarmId);
                  return (
                    <Entry
                      key={h.id}
                      entry={h}
                      first={i === 0}
                      last={i === g.items.length - 1}
                      onPress={
                        alarm
                          ? () => router.push({ pathname: '/alarm/[id]', params: { id: alarm.id } })
                          : undefined
                      }
                    />
                  );
                })}
                <View style={[styles.hairline, { backgroundColor: colors.line }]} />
              </Animated.View>
            ))}
          </View>
        )}
      </Animated.ScrollView>

      <GlassHeader
        scrollY={scrollY}
        title="Historial"
        left={
          <IconButton
            icon="back"
            variant="plain"
            accessibilityLabel="Volver"
            onPress={() => router.back()}
          />
        }
        right={
          history.length > 0 ? (
            <IconButton
              icon="trash"
              variant="plain"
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

/** Open timeline row: icon badge on a hairline vertical thread, place name, tabular timestamp. */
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
    <View>
      <Pressable
        disabled={!onPress}
        onPress={onPress}
        accessibilityRole={onPress ? 'button' : undefined}
        accessibilityLabel={`${entry.alarmName}, sonó a las ${time}`}
        style={({ pressed }) => [
          styles.row,
          pressed && {
            backgroundColor: dark ? 'rgba(255,255,255,0.05)' : 'rgba(9,9,13,0.035)',
          },
        ]}>
        <View style={styles.rail} pointerEvents="none">
          {!first ? <View style={[styles.railTop, { backgroundColor: colors.line }]} /> : null}
          {!last ? <View style={[styles.railBottom, { backgroundColor: colors.line }]} /> : null}
          <IconTile icon={entry.icon} color={tint} background={soft} size={TILE} iconSize={16} />
        </View>
        <AppText variant="body" numberOfLines={1} style={styles.name}>
          {entry.alarmName}
        </AppText>
        <AppText variant="callout" tabular color={colors.inkMuted}>
          {time}
        </AppText>
        {onPress ? <Icon name="forward" size={17} color={colors.inkMuted} strokeWidth={2} /> : null}
      </Pressable>
      {!last ? (
        <View style={[styles.hairline, { marginLeft: INSET, backgroundColor: colors.line }]} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { gap: space.xl + 4 },
  group: {},
  dayHeader: { paddingHorizontal: SCREEN_MARGIN, paddingBottom: space.sm },
  hairline: { height: hairline },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: GAP,
    paddingHorizontal: SCREEN_MARGIN,
    minHeight: 56,
  },
  rail: { width: TILE, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  railTop: { position: 'absolute', top: 0, height: '50%', width: hairline * 2 },
  railBottom: { position: 'absolute', bottom: 0, height: '50%', width: hairline * 2 },
  name: { flex: 1 },
});
