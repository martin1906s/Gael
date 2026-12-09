import { BlurView } from 'expo-blur';
import { useCallback, useEffect } from 'react';
import {
  Keyboard,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { create } from 'zustand';

import { AppText } from './app-text';
import { Icon, type IconName } from './icon';
import { IconTile } from './icon-tile';
import { PressableScale } from './pressable-scale';
import { useHaptics } from './use-haptics';
import { elevation, fonts, hairline, radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

export type ModalTone = 'neutral' | 'accent' | 'danger' | 'warning';

export interface ModalAction {
  label: string;
  icon?: IconName;
  /** 'primary' = high-contrast obsidian/alabaster, 'destructive' = crimson, 'cancel' = subtle fill, 'row' = menu action row. */
  variant?: 'primary' | 'destructive' | 'cancel' | 'row';
  onPress?: () => void;
}

export interface ModalConfig {
  icon?: IconName;
  tone?: ModalTone;
  /** Optional custom tint hex (e.g. alarm mineral color) overriding `tone`. */
  customColor?: string;
  customSoft?: string;
  title: string;
  description?: string;
  /**
   * 'dialog' = compact confirmation tray with side-by-side / stacked pill buttons (default).
   * 'sheet' = floating action-menu sheet with hairline-separated icon rows + cancel pill.
   */
  layout?: 'dialog' | 'sheet';
  actions: ModalAction[];
}

interface ModalStore {
  current: (ModalConfig & { id: number }) | null;
  present: (config: ModalConfig) => void;
  dismiss: () => void;
}

let seq = 0;

export const useModalStore = create<ModalStore>((set) => ({
  current: null,
  present: (config) => {
    Keyboard.dismiss();
    seq += 1;
    set({ current: { ...config, id: seq } });
  },
  dismiss: () => set({ current: null }),
}));

/** Imperative helper to open a floating Apple-style confirmation dialog or action sheet from anywhere. */
export function showModal(config: ModalConfig) {
  useModalStore.getState().present(config);
}

export function closeModal() {
  useModalStore.getState().dismiss();
}

const DISMISS_OFFSET = 420;
const EASE_OUT = Easing.bezier(0.22, 1, 0.36, 1);
const OPEN_SPRING = { duration: 340, dampingRatio: 0.92 } as const;

function rubberband(overshoot: number, dimension: number) {
  'worklet';
  const c = 0.45;
  return (overshoot * dimension * c) / (dimension + c * Math.abs(overshoot));
}

function project(velocity: number) {
  'worklet';
  const d = 0.996;
  return ((velocity / 1000) * d) / (1 - d);
}

/**
 * Global floating modal host — mount once near the root of `_layout.tsx`.
 * Renders detached iOS 18-style floating trays with frosted backdrop, specular edge,
 * 1:1 interruptible drag-to-dismiss physics, and synchronized haptics.
 */
export function ModalHost() {
  const current = useModalStore((s) => s.current);
  if (!current) return null;
  return <ActiveModal key={current.id} modal={current} />;
}

function ActiveModal({ modal }: { modal: ModalConfig & { id: number } }) {
  const { colors, dark } = useTheme();
  const insets = useSafeAreaInsets();
  const haptics = useHaptics();
  const reduced = useReducedMotion();

  const translateY = useSharedValue(reduced ? 0 : DISMISS_OFFSET);
  const backdrop = useSharedValue(0);
  const closing = useSharedValue(false);

  const finishClose = useCallback((cb?: () => void) => {
    useModalStore.getState().dismiss();
    cb?.();
  }, []);

  const animateOut = useCallback(
    (cb?: () => void, velocity = 0) => {
      if (closing.get()) return;
      closing.set(true);
      backdrop.set(withTiming(0, { duration: 180, easing: EASE_OUT }));
      if (reduced) {
        setTimeout(() => finishClose(cb), 170);
        return;
      }
      translateY.set(
        withSpring(
          DISMISS_OFFSET,
          { duration: 260, dampingRatio: 1, velocity },
          (done) => {
            if (done) scheduleOnRN(finishClose, cb);
          },
        ),
      );
    },
    [backdrop, closing, finishClose, reduced, translateY],
  );

  useEffect(() => {
    backdrop.set(withTiming(1, { duration: 220, easing: EASE_OUT }));
    if (!reduced) {
      translateY.set(withSpring(0, OPEN_SPRING));
    }
  }, [backdrop, reduced, translateY]);

  const pan = usePanGesture({
    activeOffsetY: [-8, 8],
    onUpdate: (e) => {
      'worklet';
      if (closing.get()) return;
      const dy = e.translationY;
      translateY.set(dy < 0 ? rubberband(dy, 140) : dy);
      backdrop.set(interpolate(dy, [0, 260], [1, 0.25], Extrapolation.CLAMP));
    },
    onDeactivate: (e) => {
      'worklet';
      if (closing.get()) return;
      const projected = translateY.get() + project(e.velocityY);
      if (projected > 110 || e.velocityY > 850) {
        closing.set(true);
        backdrop.set(withTiming(0, { duration: 170 }));
        translateY.set(
          withSpring(
            DISMISS_OFFSET,
            { duration: 250, dampingRatio: 1, velocity: e.velocityY },
            (done) => {
              if (done) scheduleOnRN(finishClose, undefined);
            },
          ),
        );
      } else {
        backdrop.set(withTiming(1, { duration: 180 }));
        translateY.set(
          withSpring(0, { duration: 320, dampingRatio: 0.88, velocity: e.velocityY }),
        );
      }
    },
  });

  const scrimStyle = useAnimatedStyle(() => ({
    opacity: backdrop.get(),
  }));

  const cardStyle = useAnimatedStyle(() => ({
    opacity: reduced ? backdrop.get() : 1,
    transform: reduced
      ? [{ scale: 0.96 + backdrop.get() * 0.04 }]
      : [{ translateY: translateY.get() }],
  }));

  const tonePalette = (() => {
    if (modal.customColor) {
      return { fg: modal.customColor, bg: modal.customSoft ?? colors.fill };
    }
    switch (modal.tone) {
      case 'danger':
        return { fg: colors.danger, bg: colors.coralSoft };
      case 'warning':
        return { fg: colors.warning, bg: colors.sunSoft };
      case 'accent':
        return { fg: colors.accent, bg: colors.accentSoft };
      default:
        return { fg: colors.ink, bg: colors.fill };
    }
  })();

  const isSheet = modal.layout === 'sheet';
  const menuRows = isSheet ? modal.actions.filter((a) => a.variant !== 'cancel') : [];
  const cancelAction = modal.actions.find((a) => a.variant === 'cancel');
  const dialogButtons = !isSheet ? modal.actions : [];

  const handleAction = (action: ModalAction) => {
    if (action.variant === 'destructive') haptics.medium();
    else if (action.variant === 'cancel') haptics.selection();
    else haptics.light();
    animateOut(action.onPress);
  };

  return (
    <Modal
      visible
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="none"
      onRequestClose={() => animateOut()}>
      <GestureHandlerRootView style={styles.modalRoot}>
        {/* Frosted + dimmed backdrop scrim */}
      <Animated.View style={[StyleSheet.absoluteFill, scrimStyle]}>
        {Platform.OS === 'ios' ? (
          <BlurView
            intensity={18}
            tint={dark ? 'dark' : 'light'}
            style={StyleSheet.absoluteFill}
          />
        ) : null}
        <Pressable
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: dark ? 'rgba(0,0,0,0.64)' : 'rgba(9,9,13,0.36)' },
          ]}
          accessibilityRole="button"
          accessibilityLabel="Cerrar ventana"
          onPress={() => animateOut()}
        />
      </Animated.View>

      {/* Detached floating bottom tray */}
      <View
        pointerEvents="box-none"
        style={[
          styles.anchor,
          { paddingBottom: Math.max(insets.bottom, space.md) },
        ]}>
        <GestureDetector gesture={pan}>
          <Animated.View
            style={[
              styles.tray,
              {
                backgroundColor: dark ? '#16161C' : colors.card,
                borderColor: dark ? 'rgba(255,255,255,0.13)' : 'rgba(9,9,13,0.06)',
              },
              elevation(3),
              cardStyle,
            ]}>
            {/* Grabber + subtle top-right close */}
            <View style={styles.grabberRow}>
              <View style={[styles.grabber, { backgroundColor: colors.inkMuted }]} />
            </View>

            <Pressable
              hitSlop={10}
              onPress={() => {
                haptics.selection();
                animateOut();
              }}
              accessibilityRole="button"
              accessibilityLabel="Cerrar"
              style={({ pressed }) => [
                styles.closeCircle,
                { backgroundColor: colors.fill, opacity: pressed ? 0.65 : 1 },
              ]}>
              <Icon name="close" size={15} color={colors.inkSoft} strokeWidth={2.3} />
            </Pressable>

            {/* Header block */}
            <View style={[styles.header, isSheet && styles.headerSheet]}>
              {modal.icon ? (
                <IconTile
                  icon={modal.icon}
                  color={tonePalette.fg}
                  background={tonePalette.bg}
                  size={isSheet ? 42 : 46}
                  iconSize={isSheet ? 20 : 22}
                />
              ) : null}
              <View style={isSheet ? styles.sheetTitleCol : styles.dialogTitleCol}>
                <AppText
                  variant={isSheet ? 'headline' : 'title'}
                  center={!isSheet}
                  numberOfLines={2}
                  style={!isSheet ? styles.dialogTitle : undefined}>
                  {modal.title}
                </AppText>
                {modal.description ? (
                  <AppText
                    variant={isSheet ? 'caption' : 'callout'}
                    color={colors.inkSoft}
                    center={!isSheet}
                    numberOfLines={4}
                    style={!isSheet ? styles.dialogDesc : undefined}>
                    {modal.description}
                  </AppText>
                ) : null}
              </View>
            </View>

            {/* Body: Action Menu Sheet vs Confirmation Dialog Buttons */}
            {isSheet ? (
              <View style={styles.sheetActions}>
                <View
                  style={[
                    styles.menuGroup,
                    { borderTopColor: colors.line, borderBottomColor: colors.line },
                  ]}>
                  {menuRows.map((a, i) => {
                    const isDestructive = a.variant === 'destructive';
                    const fg = isDestructive ? colors.danger : colors.ink;
                    const iconColor = isDestructive ? colors.danger : colors.inkSoft;
                    return (
                      <View key={a.label}>
                        {i > 0 ? (
                          <View
                            style={[
                              styles.rowSep,
                              {
                                backgroundColor: colors.line,
                                marginLeft: a.icon ? 34 : 0,
                              },
                            ]}
                          />
                        ) : null}
                        <Pressable
                          onPress={() => handleAction(a)}
                          accessibilityRole="button"
                          accessibilityLabel={a.label}
                          style={({ pressed }) => [
                            styles.menuRow,
                            pressed && {
                              backgroundColor: dark
                                ? 'rgba(255,255,255,0.05)'
                                : 'rgba(9,9,13,0.04)',
                            },
                          ]}>
                          {a.icon ? (
                            <View style={styles.menuIcon}>
                              <Icon name={a.icon} size={19} color={iconColor} strokeWidth={2} />
                            </View>
                          ) : null}
                          <AppText variant="body" color={fg} style={styles.menuLabel}>
                            {a.label}
                          </AppText>
                        </Pressable>
                      </View>
                    );
                  })}
                </View>

                {cancelAction ? (
                  <PressableScale
                    onPress={() => handleAction(cancelAction)}
                    haptic="selection"
                    scaleTo={0.98}
                    accessibilityRole="button"
                    accessibilityLabel={cancelAction.label}
                    style={[styles.btn, { backgroundColor: colors.fill }]}>
                    <AppText variant="callout" color={colors.ink} style={styles.btnText}>
                      {cancelAction.label}
                    </AppText>
                  </PressableScale>
                ) : null}
              </View>
            ) : (
              <View
                style={[
                  styles.dialogBtns,
                  dialogButtons.length === 2 && styles.dialogBtnsRow,
                ]}>
                {dialogButtons.map((a) => {
                  const isDestructive = a.variant === 'destructive';
                  const isCancel = a.variant === 'cancel';
                  const bg = isDestructive
                    ? colors.danger
                    : isCancel
                      ? colors.fill
                      : colors.ink;
                  const fg = isDestructive
                    ? '#FFFFFF'
                    : isCancel
                      ? colors.ink
                      : colors.paper;

                  return (
                    <PressableScale
                      key={a.label}
                      onPress={() => handleAction(a)}
                      haptic={isDestructive ? 'medium' : 'light'}
                      scaleTo={0.97}
                      accessibilityRole="button"
                      accessibilityLabel={a.label}
                      style={[
                        styles.btn,
                        dialogButtons.length === 2 && styles.btnFlex,
                        { backgroundColor: bg },
                      ]}>
                      {a.icon ? <Icon name={a.icon} size={17} color={fg} strokeWidth={2.1} /> : null}
                      <AppText variant="callout" color={fg} style={styles.btnText}>
                        {a.label}
                      </AppText>
                    </PressableScale>
                  );
                })}
              </View>
            )}
          </Animated.View>
        </GestureDetector>
      </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
  },
  anchor: {
    flex: 1,
    justifyContent: 'flex-end',
    paddingHorizontal: 14,
  },
  tray: {
    borderRadius: 30,
    borderCurve: 'continuous',
    borderWidth: hairline,
    paddingHorizontal: space.lg + 4,
    paddingBottom: space.lg + 4,
    overflow: 'hidden',
  },
  grabberRow: {
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grabber: {
    width: 36,
    height: 4,
    borderRadius: 2,
    opacity: 0.35,
  },
  closeCircle: {
    position: 'absolute',
    top: 14,
    right: 16,
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  header: {
    alignItems: 'center',
    paddingTop: space.xs,
    paddingBottom: space.lg + 2,
    gap: space.md,
  },
  headerSheet: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 34,
    paddingBottom: space.md + 2,
  },
  dialogTitleCol: {
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: space.sm,
  },
  sheetTitleCol: {
    flex: 1,
    gap: 2,
  },
  dialogTitle: {
    fontSize: 21,
    lineHeight: 26,
    letterSpacing: -0.5,
  },
  dialogDesc: {
    lineHeight: 20,
  },
  dialogBtns: {
    gap: space.sm + 2,
  },
  dialogBtnsRow: {
    flexDirection: 'row',
  },
  btnFlex: {
    flex: 1,
  },
  btn: {
    height: 48,
    borderRadius: radius.md + 2,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    paddingHorizontal: space.lg,
  },
  btnText: {
    fontFamily: fonts.semibold,
    fontSize: 15,
  },
  sheetActions: {
    gap: space.md,
  },
  menuGroup: {
    borderTopWidth: hairline,
    borderBottomWidth: hairline,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 50,
    paddingVertical: 11,
  },
  menuIcon: {
    width: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuLabel: {
    flex: 1,
    fontFamily: fonts.medium,
  },
  rowSep: {
    height: hairline,
  },
});
