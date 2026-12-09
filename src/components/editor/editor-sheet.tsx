import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState, type ReactNode } from 'react';
import {
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
} from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  ReduceMotion,
  interpolate,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { SHEET_MARGIN, useSheetColors } from './fields';
import { haptic } from './haptics';
import { useKeyboardHeight } from './use-keyboard-height';
import { withAlpha } from '@/components/ringing/color';
import { elevation, hairline, palette, space } from '@/theme/tokens';

/** Space kept above the expanded sheet. */
const TOP_GAP = 12;
/** Extra sheet below the screen edge so an overshooting spring never shows a gap. */
const UNDER = 120;
const HANDLE_H = 20;

const SHEET_SPRING = {
  duration: 420,
  dampingRatio: 0.86,
  reduceMotion: ReduceMotion.System,
};

/** Apple's momentum projection (decelerationRate 0.998). */
function project(velocity: number) {
  'worklet';
  const d = 0.998;
  return ((velocity / 1000) * d) / (1 - d);
}

export interface EditorSheetProps {
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
  /** Draggable top block (address, distance). */
  header: ReactNode;
  /** Always-visible block under the header that must NOT start a sheet drag (slider). */
  summary: ReactNode;
  /** Fields shown in the expanded state (scrollable). */
  children: ReactNode;
  /** Fixed action bar, always visible at the bottom, follows the keyboard. */
  footer: ReactNode;
  /** Reports the height the collapsed sheet covers at the bottom of the screen. */
  onPeekHeight?: (h: number) => void;
}

/**
 * Two-detent bottom sheet (compact / expanded) built with Gesture Handler + Reanimated.
 * Drag the header, flick, or tap the handle. Releases project momentum to pick the detent.
 */
export function EditorSheet({
  expanded,
  onExpandedChange,
  header,
  summary,
  children,
  footer,
  onPeekHeight,
}: EditorSheetProps) {
  const sc = useSheetColors();
  const insets = useSafeAreaInsets();
  const { height: screenH } = useWindowDimensions();
  const kb = useKeyboardHeight();

  // The screen may be presented as a page sheet, so measure the real container.
  const [containerH, setContainerH] = useState(screenH);
  const sheetH = containerH - insets.top - TOP_GAP;

  const [headerH, setHeaderH] = useState(0);
  const [summaryH, setSummaryH] = useState(0);
  const [footerH, setFooterH] = useState(0);
  const compactH = headerH + summaryH;
  const measured = headerH > 0 && summaryH > 0 && footerH > 0;
  const collapsedY = Math.max(0, sheetH - (HANDLE_H + compactH + footerH));

  const y = useSharedValue(screenH); // starts off-screen, springs in once measured
  const collapsed = useSharedValue(collapsedY);
  const startY = useSharedValue(0);

  useEffect(() => {
    collapsed.set(collapsedY);
  }, [collapsedY, collapsed]);

  useEffect(() => {
    if (!measured) return;
    y.set(withSpring(expanded ? 0 : collapsedY, SHEET_SPRING));
  }, [expanded, collapsedY, measured, y]);

  useEffect(() => {
    if (measured) onPeekHeight?.(HANDLE_H + compactH + footerH);
  }, [measured, compactH, footerH, onPeekHeight]);

  const progress = useDerivedValue(() =>
    interpolate(y.get(), [0, Math.max(1, collapsed.get())], [1, 0], Extrapolation.CLAMP),
  );

  const settle = (toExpanded: boolean) => {
    haptic.light();
    if (!toExpanded) Keyboard.dismiss();
    onExpandedChange(toExpanded);
  };

  const pan = usePanGesture({
    activeOffsetY: [-6, 6],
    onActivate: () => {
      'worklet';
      startY.set(y.get());
    },
    onUpdate: (e) => {
      'worklet';
      const max = collapsed.get();
      let next = startY.get() + e.translationY;
      // Rubber-band past both detents.
      if (next < 0) next = next * 0.25;
      if (next > max) next = max + (next - max) * 0.35;
      y.set(next);
    },
    onDeactivate: (e) => {
      'worklet';
      const max = collapsed.get();
      const projected = y.get() + project(e.velocityY);
      const toExpanded = projected < max / 2;
      y.set(
        withSpring(toExpanded ? 0 : max, {
          ...SHEET_SPRING,
          velocity: e.velocityY,
        }),
      );
      scheduleOnRN(settle, toExpanded);
    },
  });

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: y.get() }],
  }));

  const scrimStyle = useAnimatedStyle(() => ({
    opacity: progress.get() * (sc.dark ? 0.58 : 0.34),
  }));

  const fieldsStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0.15, 0.7], [0, 1], Extrapolation.CLAMP),
  }));

  const footerStyle = useAnimatedStyle(() => ({
    transform: [
      // Ride above the keyboard while editing fields (expanded); stay put while searching.
      {
        translateY: -Math.max(0, kb.height.get() - insets.bottom) * progress.get(),
      },
      // Slide in with the sheet on first appearance.
      {
        translateY: interpolate(y.get(), [collapsed.get(), screenH], [0, 160], Extrapolation.CLAMP),
      },
    ],
  }));

  return (
    <>
      <View
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
        onLayout={(e: LayoutChangeEvent) => setContainerH(e.nativeEvent.layout.height)}
      />
      <Animated.View
        pointerEvents={expanded ? 'auto' : 'none'}
        style={[StyleSheet.absoluteFill, { backgroundColor: palette.ink }, scrimStyle]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityLabel="Contraer"
          onPress={() => {
            Keyboard.dismiss();
            onExpandedChange(false);
          }}
        />
      </Animated.View>

      <Animated.View
        style={[
          styles.sheet,
          {
            height: sheetH + UNDER,
            bottom: -UNDER,
            backgroundColor: sc.sheet,
            borderColor: sc.dark ? sc.separator : 'transparent',
          },
          elevation(3),
          sheetStyle,
        ]}>
        <GestureDetector gesture={pan}>
          <View>
            <Pressable
              onPress={() => {
                if (expanded) Keyboard.dismiss();
                onExpandedChange(!expanded);
              }}
              accessibilityRole="button"
              accessibilityLabel={expanded ? 'Contraer panel' : 'Expandir panel'}
              style={styles.handleHit}>
              <View style={[styles.handle, { backgroundColor: sc.grabber }]} />
            </Pressable>
            <View onLayout={(e: LayoutChangeEvent) => setHeaderH(e.nativeEvent.layout.height)}>
              {header}
            </View>
          </View>
        </GestureDetector>
        <View onLayout={(e: LayoutChangeEvent) => setSummaryH(e.nativeEvent.layout.height)}>
          {summary}
        </View>

        <Animated.View
          style={[styles.fields, fieldsStyle]}
          pointerEvents={expanded ? 'auto' : 'none'}>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
            automaticallyAdjustKeyboardInsets
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              paddingHorizontal: SHEET_MARGIN,
              paddingTop: space.md,
              paddingBottom:
                UNDER + footerH + space.xl + (Platform.OS === 'android' ? kb.visibleHeight : 0),
            }}>
            {children}
          </ScrollView>
        </Animated.View>
      </Animated.View>

      <Animated.View
        onLayout={(e: LayoutChangeEvent) => setFooterH(e.nativeEvent.layout.height)}
        style={[
          styles.footer,
          {
            backgroundColor: sc.sheet,
            paddingBottom: Math.max(insets.bottom, space.lg),
          },
          footerStyle,
        ]}>
        <LinearGradient
          pointerEvents="none"
          colors={[withAlpha(sc.sheet, 0), sc.sheet]}
          style={styles.footerFade}
        />
        {footer}
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderCurve: 'continuous',
    borderWidth: hairline,
  },
  handleHit: {
    height: HANDLE_H,
    alignItems: 'center',
    justifyContent: 'center',
  },
  handle: { width: 36, height: 4, borderRadius: 2, opacity: 0.38 },
  fields: { flex: 1 },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: SHEET_MARGIN,
    paddingTop: space.sm,
  },
  footerFade: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: -22,
    height: 22,
  },
});
