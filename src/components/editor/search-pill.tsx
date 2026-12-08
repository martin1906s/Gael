import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Pressable,
  StyleSheet,
  TextInput,
  type TextInputInstance,
  View,
} from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, ReduceMotion } from 'react-native-reanimated';

import { GlassSurface } from './glass';
import { useAddressSearch, type SearchResult } from './geocoding';
import { haptic } from './haptics';
import { AppText } from '@/components/ui/app-text';
import { Icon } from '@/components/ui/icon';
import { fonts, hairline, radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

export interface SearchPillProps {
  onPick: (result: SearchResult) => void;
  onFocusChange?: (focused: boolean) => void;
}

const PILL_H = 44;

/** Blur-material search field with a blurred results card (max 5), Apple Maps style. */
export function SearchPill({ onPick, onFocusChange }: SearchPillProps) {
  const { colors } = useTheme();
  const inputRef = useRef<TextInputInstance>(null);
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const { state, submit, reset } = useAddressSearch(query);

  const open = focused && state.status !== 'idle';

  const pick = (r: SearchResult) => {
    haptic.light();
    setQuery(r.title);
    reset();
    inputRef.current?.blur();
    Keyboard.dismiss();
    onPick(r);
  };

  return (
    <View style={styles.root}>
      <GlassSurface style={styles.pill}>
        <View style={styles.row}>
          <Icon name="search" size={18} color={colors.inkMuted} strokeWidth={2.25} />
          <TextInput
            ref={inputRef}
            value={query}
            onChangeText={setQuery}
            placeholder="Buscar dirección"
            placeholderTextColor={colors.inkMuted}
            returnKeyType="search"
            autoCorrect={false}
            onSubmitEditing={submit}
            onFocus={() => {
              setFocused(true);
              onFocusChange?.(true);
            }}
            onBlur={() => {
              setFocused(false);
              onFocusChange?.(false);
            }}
            selectionColor={colors.accent}
            cursorColor={colors.accent}
            style={[styles.input, { color: colors.ink }]}
            accessibilityLabel="Buscar dirección"
          />
          {state.status === 'loading' ? (
            <ActivityIndicator size="small" color={colors.inkMuted} />
          ) : query.length > 0 ? (
            <Pressable
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Borrar búsqueda"
              onPress={() => {
                setQuery('');
                reset();
              }}>
              <Animated.View
                entering={FadeIn.duration(150)}
                style={[styles.clear, { backgroundColor: colors.inkMuted }]}>
                <Icon name="close" size={11} color={colors.card} strokeWidth={3} />
              </Animated.View>
            </Pressable>
          ) : null}
        </View>
      </GlassSurface>

      {open ? (
        <Animated.View
          entering={FadeInDown.duration(220).reduceMotion(ReduceMotion.System)}
          exiting={FadeOut.duration(140)}
          style={styles.dropdownWrap}>
          <GlassSurface rounded={radius.lg}>
            {state.status === 'loading' ? (
              <AppText variant="callout" color={colors.inkMuted} style={styles.message}>
                Buscando…
              </AppText>
            ) : state.status === 'error' ? (
              <AppText variant="callout" color={colors.inkMuted} style={styles.message}>
                Sin conexión. Inténtalo de nuevo.
              </AppText>
            ) : state.status === 'done' && state.results.length === 0 ? (
              <AppText variant="callout" color={colors.inkMuted} style={styles.message}>
                Sin resultados
              </AppText>
            ) : state.status === 'done' ? (
              state.results.map((r, i) => (
                <Pressable
                  key={r.key}
                  onPress={() => pick(r)}
                  style={({ pressed }) => [
                    styles.result,
                    pressed && { backgroundColor: colors.fill },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`${r.title}, ${r.subtitle}`}>
                  <View style={[styles.resultIcon, { backgroundColor: colors.fill }]}>
                    <Icon name="pin" size={18} color={colors.inkSoft} />
                  </View>
                  <View
                    style={[
                      styles.resultTexts,
                      i > 0 && {
                        borderTopColor: colors.line,
                        borderTopWidth: hairline,
                      },
                    ]}>
                    <AppText variant="body" numberOfLines={1}>
                      {r.title}
                    </AppText>
                    {r.subtitle ? (
                      <AppText variant="caption" color={colors.inkMuted} numberOfLines={1}>
                        {r.subtitle}
                      </AppText>
                    ) : null}
                  </View>
                </Pressable>
              ))
            ) : null}
          </GlassSurface>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  pill: { height: PILL_H },
  row: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.md + 2,
    gap: space.sm,
  },
  input: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 17,
    letterSpacing: -0.3,
    paddingVertical: 0,
    height: '100%',
  },
  clear: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // In flow (not absolute) so Android delivers touches to it.
  dropdownWrap: { marginTop: space.sm },
  message: { padding: space.lg, textAlign: 'center' },
  result: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingLeft: space.lg,
  },
  resultIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultTexts: {
    flex: 1,
    paddingVertical: space.md,
    paddingRight: space.lg,
    gap: 1,
  },
});
