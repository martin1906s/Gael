import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlassHeader, LargeTitle, SCREEN_MARGIN, useLargeHeader } from '@/components/ui/glass-header';
import { Icon } from '@/components/ui/icon';
import { IconButton } from '@/components/ui/icon-button';
import { ListRow, ListSection } from '@/components/ui/list';
import { useHaptics } from '@/components/ui/use-haptics';
import { TONES, getTone, previewTone, stopPreview, type ToneId } from '@/engine';
import { useAlarms } from '@/store/alarms';
import { useSettings } from '@/store/settings';
import { useToneDraft } from '@/store/tone-draft';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

type Params = { alarmId?: string };

/** Sentinel for the "use global tone" row in per-alarm mode. */
const DEFAULT_ROW = 'default';
type RowKey = ToneId | typeof DEFAULT_ROW;

export default function SoundsScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const haptics = useHaptics();
  const { scrollY, onScroll, contentTop } = useLargeHeader();
  const { alarmId } = useLocalSearchParams<Params>();

  const globalTone = useSettings((s) => s.tone);
  const setSettings = useSettings((s) => s.set);
  // Per-alarm mode: the editor's unsaved draft when it opened us, else the saved alarm.
  const bridged = useToneDraft((s) => !!alarmId && s.alarmId === alarmId);
  const draftTone = useToneDraft((s) => s.tone);
  const savedTone = useAlarms((s) => s.alarms.find((a) => a.id === alarmId)?.tone);

  const perAlarm = !!alarmId;
  const selected: RowKey = perAlarm
    ? ((bridged ? draftTone : savedTone) ?? DEFAULT_ROW)
    : getTone(globalTone).id;

  const [playing, setPlaying] = useState<RowKey | null>(null);

  // Stop the preview whenever the screen loses focus (back, swipe, push).
  useFocusEffect(
    useCallback(
      () => () => {
        stopPreview();
        setPlaying(null);
      },
      [],
    ),
  );

  const choose = (key: RowKey) => {
    haptics.selection();
    if (perAlarm) {
      const tone = key === DEFAULT_ROW ? undefined : key;
      if (bridged) useToneDraft.setState({ tone });
      else if (alarmId) useAlarms.getState().update(alarmId, { tone });
    } else if (key !== DEFAULT_ROW) {
      setSettings({ tone: key });
    }
    const id = key === DEFAULT_ROW ? getTone(globalTone).id : key;
    setPlaying(key);
    previewTone(id, { onEnd: () => setPlaying((p) => (p === key ? null : p)) });
  };

  const rows: { key: RowKey; title: string; subtitle: string }[] = [
    ...(perAlarm
      ? [
          {
            key: DEFAULT_ROW as RowKey,
            title: `Predeterminado (${getTone(globalTone).name})`,
            subtitle: 'El sonido de Ajustes',
          },
        ]
      : []),
    ...TONES.map((t) => ({ key: t.id as RowKey, title: t.name, subtitle: t.description })),
  ];

  return (
    <View style={[styles.root, { backgroundColor: colors.paper }]}>
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingTop: contentTop, paddingBottom: insets.bottom + space.xxl }}
        showsVerticalScrollIndicator={false}>
        <LargeTitle scrollY={scrollY} title="Sonido" />

        <View style={styles.content}>
          <ListSection inset={0}>
            {rows.map((r) => {
              const isSelected = r.key === selected;
              const isPlaying = r.key === playing;
              return (
                <ListRow
                  key={r.key}
                  title={r.title}
                  subtitle={r.subtitle}
                  onPress={() => choose(r.key)}
                  accessibilityLabel={isSelected ? `${r.title}, seleccionado` : r.title}
                  trailing={
                    <View style={styles.trailing}>
                      {isPlaying ? <Equalizer color={colors.accent} /> : null}
                      <View style={styles.check}>
                        {isSelected ? (
                          <Icon name="check" size={20} color={colors.accent} strokeWidth={2.2} />
                        ) : null}
                      </View>
                    </View>
                  }
                />
              );
            })}
          </ListSection>
        </View>
      </Animated.ScrollView>

      <GlassHeader
        scrollY={scrollY}
        title="Sonido"
        left={
          <IconButton
            icon="back"
            variant="plain"
            accessibilityLabel="Volver"
            onPress={() => router.back()}
          />
        }
      />
    </View>
  );
}

const BAR_W = 3;
const BAR_H = 14;

/** Three softly bouncing bars: "this row is playing". Static when motion is reduced. */
function Equalizer({ color }: { color: string }) {
  return (
    <View style={styles.eq} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Bar color={color} delay={0} period={420} />
      <Bar color={color} delay={140} period={360} />
      <Bar color={color} delay={70} period={480} />
    </View>
  );
}

function Bar({ color, delay, period }: { color: string; delay: number; period: number }) {
  const reduced = useReducedMotion();
  const level = useSharedValue(0.5);

  useEffect(() => {
    if (reduced) return;
    const ease = Easing.inOut(Easing.quad);
    level.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(1, { duration: period, easing: ease }),
          withTiming(0.3, { duration: period, easing: ease }),
        ),
        -1,
        true,
      ),
    );
    return () => cancelAnimation(level);
  }, [reduced, delay, period, level]);

  const style = useAnimatedStyle(() => ({ transform: [{ scaleY: level.value }] }));

  return <Animated.View style={[styles.bar, { backgroundColor: color }, style]} />;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: SCREEN_MARGIN },
  trailing: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  check: { width: 22, alignItems: 'center' },
  eq: { flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: BAR_H },
  bar: { width: BAR_W, height: BAR_H, borderRadius: BAR_W / 2, transformOrigin: 'bottom' },
});
