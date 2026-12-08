import { useState, type Ref } from 'react';
import { StyleSheet, View, type TextInputInstance } from 'react-native';
import Animated, { FadeIn, FadeInDown, ReduceMotion } from 'react-native-reanimated';

import { InsetGroup, Row, RowIcon, Section, TextField } from './fields';
import { SwitchRow } from './ios-switch';
import { ColorPicker, IconPicker, PickerCard } from './pickers';
import { Segmented } from './segmented';
import { Icon } from '@/components/ui/icon';
import type { AlarmIcon } from '@/theme/alarm-icons';
import { hairline, space, type AlarmColor } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';
import type { TriggerOn } from '@/types/alarm';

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
  note: string;
}

export interface AlarmFormProps {
  draft: AlarmDraft;
  onChange: (patch: Partial<AlarmDraft>) => void;
  /** Placeholder for the name, from reverse geocoding. */
  nameSuggestion: string;
  nameRef?: Ref<TextInputInstance>;
  /** Edit mode only. */
  onPreview?: () => void;
  onDelete?: () => void;
}

const TRIGGER_OPTIONS = [
  { value: 'enter', label: 'Al llegar' },
  { value: 'exit', label: 'Al salir' },
] as const;

/** Staggered entrance, 40 ms apart, critically damped. */
const enter = (i: number) =>
  FadeInDown.delay(40 + i * 40)
    .duration(280)
    .reduceMotion(ReduceMotion.System);

/** Every alarm field for the expanded sheet, as iOS inset grouped sections. */
export function AlarmForm({
  draft,
  onChange,
  nameSuggestion,
  nameRef,
  onPreview,
  onDelete,
}: AlarmFormProps) {
  const { colors } = useTheme();
  const tint = colors[draft.color];
  // Open by default when an advanced option is already in use (edit mode).
  const [more, setMore] = useState(
    () => !draft.loud || !draft.vibrate || draft.speak || draft.oneShot || draft.note.length > 0,
  );

  return (
    <View>
      <Animated.View entering={enter(0)}>
        <Section title="Nombre">
          <InsetGroup>
            <TextField
              ref={nameRef}
              value={draft.name}
              onChangeText={(name: string) => onChange({ name })}
              placeholder={nameSuggestion}
              returnKeyType="done"
              maxLength={40}
              accessibilityLabel="Nombre de la alarma"
            />
          </InsetGroup>
        </Section>
      </Animated.View>

      <Animated.View entering={enter(1)}>
        <Section title="Apariencia">
          <PickerCard>
            <IconPicker value={draft.icon} color={tint} onChange={(icon) => onChange({ icon })} />
            <View style={[styles.divider, { backgroundColor: colors.line }]} />
            <ColorPicker value={draft.color} onChange={(color) => onChange({ color })} />
          </PickerCard>
        </Section>
      </Animated.View>

      <Animated.View entering={enter(2)}>
        <Section title="Avisarme">
          <Segmented
            options={TRIGGER_OPTIONS}
            value={draft.triggerOn}
            onChange={(triggerOn) => onChange({ triggerOn })}
          />
        </Section>
      </Animated.View>

      <Animated.View entering={enter(3)}>
        <Section>
          <InsetGroup inset={64}>
            <Row
              title="Más opciones"
              onPress={() => setMore((m) => !m)}
              accessibilityLabel={more ? 'Ocultar más opciones' : 'Mostrar más opciones'}
              trailing={
                <View style={more ? styles.chevronOpen : undefined}>
                  <Icon name="down" size={20} color={colors.inkMuted} />
                </View>
              }
            />
            {more ? (
              <Animated.View entering={FadeIn.duration(200).reduceMotion(ReduceMotion.System)}>
                <SwitchRow
                  leading={<RowIcon name="volume" />}
                  label="Alarma fuerte"
                  value={draft.loud}
                  onValueChange={(loud: boolean) => onChange({ loud })}
                />
              </Animated.View>
            ) : null}
            {more ? (
              <Animated.View
                entering={FadeIn.duration(200).delay(30).reduceMotion(ReduceMotion.System)}>
                <SwitchRow
                  leading={<RowIcon name="vibration" />}
                  label="Vibrar"
                  value={draft.vibrate}
                  onValueChange={(vibrate: boolean) => onChange({ vibrate })}
                />
              </Animated.View>
            ) : null}
            {more ? (
              <Animated.View
                entering={FadeIn.duration(200).delay(60).reduceMotion(ReduceMotion.System)}>
                <SwitchRow
                  leading={<RowIcon name="voice" />}
                  label="Decir en voz alta"
                  value={draft.speak}
                  onValueChange={(speak: boolean) => onChange({ speak })}
                />
              </Animated.View>
            ) : null}
            {more ? (
              <Animated.View
                entering={FadeIn.duration(200).delay(90).reduceMotion(ReduceMotion.System)}>
                <SwitchRow
                  leading={<RowIcon name="repeat" />}
                  label="Solo una vez"
                  value={draft.oneShot}
                  onValueChange={(oneShot: boolean) => onChange({ oneShot })}
                />
              </Animated.View>
            ) : null}
            {more ? (
              <Animated.View
                entering={FadeIn.duration(200).delay(120).reduceMotion(ReduceMotion.System)}>
                <TextField
                  value={draft.note}
                  onChangeText={(note: string) => onChange({ note })}
                  placeholder="Nota"
                  multiline
                  maxLength={200}
                  accessibilityLabel="Nota"
                />
              </Animated.View>
            ) : null}
          </InsetGroup>
        </Section>
      </Animated.View>

      {onPreview || onDelete ? (
        <Animated.View entering={enter(4)}>
          <Section>
            <InsetGroup>
              {onPreview ? (
                <Row
                  title="Probar alarma"
                  tint={colors.accent}
                  onPress={onPreview}
                  trailing={<Icon name="play" size={20} color={colors.accent} />}
                />
              ) : null}
              {onDelete ? (
                <Row
                  title="Eliminar alarma"
                  tint={colors.danger}
                  onPress={onDelete}
                  trailing={<Icon name="trash" size={20} color={colors.danger} />}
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
  divider: { height: hairline, marginVertical: space.lg },
  chevronOpen: { transform: [{ rotate: '180deg' }] },
});
