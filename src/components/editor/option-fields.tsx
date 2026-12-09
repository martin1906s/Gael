import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Row, RowIcon } from './fields';
import { haptic } from './haptics';
import { SwitchRow } from './ios-switch';
import { AppText } from '@/components/ui/app-text';
import { Icon } from '@/components/ui/icon';
import {
  WEEKDAY_INITIAL,
  WEEKDAY_NAME,
  WEEK_ORDER,
  formatMinutes,
} from '@/lib/schedule-format';
import { fonts, radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';
import type { AlarmSchedule, Approach, Weekday } from '@/types/alarm';

const STEP_MIN = 15;
const DEFAULT_SCHEDULE: AlarmSchedule = { days: [1, 2, 3, 4, 5], startMin: 420, endMin: 540 };

interface ChipProps {
  label: string;
  selected: boolean;
  onPress: () => void;
  accessibilityLabel?: string;
  round?: boolean;
}

function Chip({ label, selected, onPress, accessibilityLabel, round }: ChipProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={() => {
        haptic.selection();
        onPress();
      }}
      hitSlop={{ top: 4, bottom: 4, left: 2, right: 2 }}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected }}
      style={[
        round ? styles.chipRound : styles.chip,
        { backgroundColor: selected ? colors.ink : colors.fill },
      ]}>
      <AppText
        variant="callout"
        color={selected ? colors.paper : colors.inkSoft}
        style={selected ? styles.chipSelected : undefined}
        tabular>
        {label}
      </AppText>
    </Pressable>
  );
}

const APPROACH_OPTIONS: readonly { approach: Approach; label: string; spoken: string }[] = [
  { approach: { kind: 'distance', meters: 500 }, label: '500 m', spoken: '500 metros' },
  { approach: { kind: 'distance', meters: 1000 }, label: '1 km', spoken: '1 kilómetro' },
  { approach: { kind: 'distance', meters: 2000 }, label: '2 km', spoken: '2 kilómetros' },
  { approach: { kind: 'distance', meters: 5000 }, label: '5 km', spoken: '5 kilómetros' },
  { approach: { kind: 'time', minutes: 2 }, label: '2 min', spoken: '2 minutos' },
  { approach: { kind: 'time', minutes: 5 }, label: '5 min', spoken: '5 minutos' },
  { approach: { kind: 'time', minutes: 10 }, label: '10 min', spoken: '10 minutos' },
];

const sameApproach = (a?: Approach, b?: Approach) =>
  !!a &&
  !!b &&
  (a.kind === 'distance' && b.kind === 'distance'
    ? a.meters === b.meters
    : a.kind === 'time' && b.kind === 'time' && a.minutes === b.minutes);

export function ApproachField({
  value,
  onChange,
}: {
  value?: Approach;
  onChange: (a: Approach | undefined) => void;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(!!value);
  const current = APPROACH_OPTIONS.find((o) => sameApproach(o.approach, value));

  return (
    <View>
      <Row
        leading={<RowIcon name="bellIdle" />}
        title="Avisar antes"
        onPress={() => setOpen((o) => !o)}
        accessibilityLabel={`Avisar antes, ${current ? current.spoken : 'desactivado'}`}
        trailing={
          <View style={styles.valueRow}>
            <AppText variant="callout" color={colors.inkMuted} tabular>
              {current ? current.label : 'No'}
            </AppText>
            <View style={open ? styles.chevronOpen : undefined}>
              <Icon name="down" size={18} color={colors.inkMuted} strokeWidth={2} />
            </View>
          </View>
        }
      />
      {open ? (
        <View style={styles.chips}>
          <Chip label="No" selected={!value} onPress={() => onChange(undefined)} />
          {APPROACH_OPTIONS.map((o) => (
            <Chip
              key={o.label + o.approach.kind}
              label={o.label}
              selected={sameApproach(o.approach, value)}
              accessibilityLabel={`Avisar ${o.spoken} antes`}
              onPress={() => onChange(o.approach)}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function TimeStepper({
  title,
  value,
  onChange,
}: {
  title: string;
  value: number;
  onChange: (min: number) => void;
}) {
  const { colors } = useTheme();
  const step = (delta: number) => {
    haptic.selection();
    onChange((((value + delta) % 1440) + 1440) % 1440);
  };
  return (
    <Row
      title={title}
      accessibilityLabel={`${title}, ${formatMinutes(value)}`}
      trailing={
        <View style={styles.stepper}>
          <Pressable
            onPress={() => step(-STEP_MIN)}
            accessibilityRole="button"
            accessibilityLabel={`${title}: 15 minutos menos`}
            style={styles.stepBtn}>
            <Icon name="minus" size={18} color={colors.inkSoft} strokeWidth={2.25} />
          </Pressable>
          <AppText variant="headline" tabular style={styles.time}>
            {formatMinutes(value)}
          </AppText>
          <Pressable
            onPress={() => step(STEP_MIN)}
            accessibilityRole="button"
            accessibilityLabel={`${title}: 15 minutos más`}
            style={styles.stepBtn}>
            <Icon name="add" size={18} color={colors.inkSoft} strokeWidth={2.25} />
          </Pressable>
        </View>
      }
    />
  );
}

export function ScheduleField({
  value,
  onChange,
}: {
  value?: AlarmSchedule;
  onChange: (s: AlarmSchedule | undefined) => void;
}) {
  const toggleDay = (d: Weekday) => {
    if (!value) return;
    const has = value.days.includes(d);
    if (has && value.days.length === 1) return;
    onChange({
      ...value,
      days: has ? value.days.filter((x) => x !== d) : [...value.days, d],
    });
  };

  return (
    <View>
      <SwitchRow
        leading={<RowIcon name="calendar" />}
        label="Horario"
        value={!!value}
        onValueChange={(on) => onChange(on ? DEFAULT_SCHEDULE : undefined)}
      />
      {value ? (
        <View>
          <View style={styles.days}>
            {WEEK_ORDER.map((d) => (
              <Chip
                key={d}
                round
                label={WEEKDAY_INITIAL[d]}
                accessibilityLabel={WEEKDAY_NAME[d]}
                selected={value.days.includes(d)}
                onPress={() => toggleDay(d)}
              />
            ))}
          </View>
          <TimeStepper
            title="Desde"
            value={value.startMin}
            onChange={(startMin) => onChange({ ...value, startMin })}
          />
          <TimeStepper
            title="Hasta"
            value={value.endMin}
            onChange={(endMin) => onChange({ ...value, endMin })}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  valueRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  chevronOpen: { transform: [{ rotate: '180deg' }] },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.sm,
    paddingBottom: space.md,
  },
  chip: {
    minWidth: 52,
    height: 36,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipRound: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipSelected: { fontFamily: fonts.semibold },
  days: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingBottom: space.sm,
  },
  stepper: { flexDirection: 'row', alignItems: 'center' },
  stepBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
  },
  time: { minWidth: 52, textAlign: 'center' },
});
