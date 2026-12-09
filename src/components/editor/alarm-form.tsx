import { useState, type Ref } from 'react';
import { StyleSheet, View, type TextInputInstance } from 'react-native';
import Animated, { FadeIn, FadeInDown, ReduceMotion } from 'react-native-reanimated';

import { InsetGroup, Row, RowIcon, Section, TextField } from './fields';
import { SwitchRow } from './ios-switch';
import { ApproachField, ScheduleField } from './option-fields';
import { ColorPicker, IconPicker, PickerCard } from './pickers';
import { Segmented } from './segmented';
import { AppText } from '@/components/ui/app-text';
import { Icon } from '@/components/ui/icon';
import type { ToneId } from '@/engine/tones';
import type { AlarmIcon } from '@/theme/alarm-icons';
import { hairline, space, type AlarmColor } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';
import type { AlarmSchedule, Approach, TravelMode, TriggerOn } from '@/types/alarm';

export interface AlarmDraft {
  name: string;
  icon: AlarmIcon;
  color: AlarmColor;
  radius: number;
  triggerOn: TriggerOn;
  loud: boolean;
  vibrate: boolean;
  speak: boolean;
  oneShot: boolean;
  /** undefined = global tone from Ajustes. */
  tone?: ToneId;
  note: string;
  travelMode: TravelMode;
  approach?: Approach;
  schedule?: AlarmSchedule;
  favorite: boolean;
}

export interface AlarmFormProps {
  draft: AlarmDraft;
  onChange: (patch: Partial<AlarmDraft>) => void;
  nameSuggestion: string;
  nameRef?: Ref<TextInputInstance>;
  onPreview?: () => void;
  onDelete?: () => void;
  onShare?: () => void;
  /** Picks the travel mode (the screen also suggests a radius). */
  onTravelMode: (mode: TravelMode) => void;
  /** Label for the current tone ("Predeterminado" or a tone name). */
  toneLabel?: string;
  /** Opens the Sonidos picker for this alarm. */
  onPickTone?: () => void;
}

const TRAVEL_OPTIONS = [
  { value: 'walk', label: 'Caminando', icon: 'walk' },
  { value: 'bus', label: 'Bus', icon: 'bus' },
  { value: 'car', label: 'Auto', icon: 'car' },
] as const;

const TRIGGER_OPTIONS = [
  { value: 'enter', label: 'Al llegar' },
  { value: 'exit', label: 'Al salir' },
] as const;

/** Rows revealed by "Más opciones": quick cross-fade, 30 ms apart. */
const reveal = (i: number) =>
  FadeIn.duration(180)
    .delay(i * 30)
    .reduceMotion(ReduceMotion.System);

const enter = (i: number) =>
  FadeInDown.delay(30 + i * 30)
    .duration(240)
    .reduceMotion(ReduceMotion.System);

/**
 * Destination form on the open sheet canvas (no nested cards): name and trigger,
 * symbol and tone, then everything advanced collapsed under "Más opciones".
 */
export function AlarmForm({
  draft,
  onChange,
  nameSuggestion,
  nameRef,
  onPreview,
  onDelete,
  onShare,
  onTravelMode,
  toneLabel,
  onPickTone,
}: AlarmFormProps) {
  const { colors } = useTheme();
  const tint = colors[draft.color];
  // Open by default only when an advanced option already differs from the defaults.
  const [more, setMore] = useState(
    () =>
      !draft.loud ||
      !draft.vibrate ||
      draft.speak ||
      draft.oneShot ||
      draft.favorite ||
      !!draft.approach ||
      !!draft.schedule ||
      draft.note.trim().length > 0,
  );
  const exit = draft.triggerOn === 'exit';

  return (
    <View>
      {/* 1. Name & Trigger mode */}
      <Animated.View entering={enter(0)}>
        <Section title="Destino">
          <InsetGroup>
            <TextField
              ref={nameRef}
              value={draft.name}
              onChangeText={(name: string) => onChange({ name })}
              placeholder={nameSuggestion}
              returnKeyType="done"
              maxLength={40}
              accessibilityLabel="Nombre del destino"
            />
            <Row
              title="Avisar"
              trailing={
                <View style={styles.inlineSegmented}>
                  <Segmented
                    options={TRIGGER_OPTIONS}
                    value={draft.triggerOn}
                    onChange={(triggerOn) => onChange({ triggerOn })}
                  />
                </View>
              }
            />
          </InsetGroup>
        </Section>
      </Animated.View>

      <Animated.View entering={enter(1)}>
        <Section title="Cómo vas">
          <Segmented
            options={TRAVEL_OPTIONS}
            value={draft.travelMode}
            onChange={onTravelMode}
          />
        </Section>
      </Animated.View>

      {/* 2. Symbol & Mineral tone */}
      <Animated.View entering={enter(2)}>
        <Section title="Símbolo y tono">
          <PickerCard>
            <IconPicker value={draft.icon} color={tint} onChange={(icon) => onChange({ icon })} />
            <View style={[styles.divider, { backgroundColor: colors.line }]} />
            <ColorPicker value={draft.color} onChange={(color) => onChange({ color })} />
          </PickerCard>
        </Section>
      </Animated.View>

      {/* 3. Advanced options, collapsed (DESIGN: progressive disclosure) */}
      <Animated.View entering={enter(3)}>
        <Section>
          <InsetGroup inset={36}>
            <Row
              title="Más opciones"
              onPress={() => setMore((m) => !m)}
              accessibilityLabel={more ? 'Ocultar más opciones' : 'Mostrar más opciones'}
              trailing={
                <View style={more ? styles.chevronOpen : undefined}>
                  <Icon name="down" size={18} color={colors.inkMuted} strokeWidth={2} />
                </View>
              }
            />
            {more ? (
              <Animated.View entering={reveal(0)}>
                <SwitchRow
                  leading={<RowIcon name="volume" />}
                  label="Alarma sonora"
                  value={draft.loud}
                  onValueChange={(loud: boolean) => onChange({ loud })}
                />
              </Animated.View>
            ) : null}
            {more && draft.loud && onPickTone ? (
              <Animated.View entering={reveal(1)}>
                <Row
                  leading={<RowIcon name="bell" />}
                  title="Sonido"
                  onPress={onPickTone}
                  accessibilityLabel={toneLabel ? `Sonido, ${toneLabel}` : 'Sonido'}
                  trailing={
                    <View style={styles.valueRow}>
                      {toneLabel ? (
                        <AppText variant="callout" color={colors.inkMuted} numberOfLines={1}>
                          {toneLabel}
                        </AppText>
                      ) : null}
                      <Icon name="forward" size={18} color={colors.inkMuted} strokeWidth={2} />
                    </View>
                  }
                />
              </Animated.View>
            ) : null}
            {more ? (
              <Animated.View entering={reveal(2)}>
                <SwitchRow
                  leading={<RowIcon name="vibration" />}
                  label="Vibración"
                  value={draft.vibrate}
                  onValueChange={(vibrate: boolean) => onChange({ vibrate })}
                />
              </Animated.View>
            ) : null}
            {more ? (
              <Animated.View entering={reveal(3)}>
                <SwitchRow
                  leading={<RowIcon name="voice" />}
                  label="Anunciar con voz"
                  value={draft.speak}
                  onValueChange={(speak: boolean) => onChange({ speak })}
                />
              </Animated.View>
            ) : null}
            {more ? (
              <Animated.View entering={reveal(4)}>
                <SwitchRow
                  leading={<RowIcon name="repeat" />}
                  label="Solo una vez"
                  value={draft.oneShot}
                  onValueChange={(oneShot: boolean) => onChange({ oneShot })}
                />
              </Animated.View>
            ) : null}
            {more ? (
              <Animated.View entering={reveal(5)} style={styles.noteRow}>
                <View style={styles.noteIcon}>
                  <RowIcon name="edit" />
                </View>
                <View style={styles.noteField}>
                  <TextField
                    value={draft.note}
                    onChangeText={(note: string) => onChange({ note })}
                    placeholder={exit ? 'Nota al salir' : 'Nota al llegar'}
                    multiline
                    maxLength={200}
                    accessibilityLabel={exit ? 'Nota al salir' : 'Nota al llegar'}
                  />
                </View>
              </Animated.View>
            ) : null}
            {more && !exit ? (
              <Animated.View entering={reveal(6)}>
                <ApproachField
                  value={draft.approach}
                  onChange={(approach) => onChange({ approach })}
                />
              </Animated.View>
            ) : null}
            {more ? (
              <Animated.View entering={reveal(7)}>
                <ScheduleField
                  value={draft.schedule}
                  onChange={(schedule) => onChange({ schedule })}
                />
              </Animated.View>
            ) : null}
            {more ? (
              <Animated.View entering={reveal(8)}>
                <SwitchRow
                  leading={<RowIcon name="star" />}
                  label="Mostrar en el widget"
                  value={draft.favorite}
                  onValueChange={(favorite: boolean) => onChange({ favorite })}
                />
              </Animated.View>
            ) : null}
          </InsetGroup>
        </Section>
      </Animated.View>

      {/* 5. Edit-mode actions */}
      {onPreview || onShare || onDelete ? (
        <Animated.View entering={enter(4)}>
          <Section>
            <InsetGroup>
              {onPreview ? (
                <Row
                  title="Probar alarma"
                  onPress={onPreview}
                  trailing={<Icon name="play" size={18} color={colors.inkSoft} />}
                />
              ) : null}
              {onShare ? (
                <Row
                  title="Compartir"
                  onPress={onShare}
                  trailing={<Icon name="share" size={18} color={colors.inkSoft} />}
                />
              ) : null}
              {onDelete ? (
                <Row
                  title="Eliminar destino"
                  tint={colors.danger}
                  onPress={onDelete}
                  trailing={<Icon name="trash" size={18} color={colors.danger} />}
                />
              ) : null}
            </InsetGroup>
          </Section>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  inlineSegmented: { width: 176 },
  valueRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs, maxWidth: '55%' },
  divider: { height: hairline, marginVertical: space.md },
  chevronOpen: { transform: [{ rotate: '180deg' }] },
  noteRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  noteIcon: { paddingTop: space.md },
  noteField: { flex: 1 },
});
