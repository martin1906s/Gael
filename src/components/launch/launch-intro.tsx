import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useRef, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  ClipPath,
  Defs,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
} from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { AppText } from '@/components/ui/app-text';
import { DART_RIGHT_WING, DART_SILHOUETTE, ECLIPSE_RING } from '@/components/ui/brand-mark';
import { useHaptics } from '@/components/ui/use-haptics';
import { isExpoGo } from '@/lib/env';
import { BRAND, fonts, launch } from '@/theme/tokens';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const MARK = launch.markSize;
const AURORA = MARK * 3.4;
/** Mark + wordmark block is centered as a group once the words arrive. */
const LIFT = 44;

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);

/** Center of the eclipse cavity (100-unit mark space) — the dart's pivot and the pulse origin. */
const CAVITY = { x: 51.9, y: 48.1, r: 35.6 };
const SWEEP_C = 2 * Math.PI * CAVITY.r;
const SWEEP_ARC = 46;

/**
 * Timeline (ms after the overlay's first layout — the moment the native splash is released):
 *   0      identical frame to the native splash; splash fades out over it (200 ms)
 *   160    light sweeps once around the eclipse ring        (900 ms)
 *   180    dart swings -14° then settles, critically damped  (≈ 640 ms) — light haptic at 800
 *   200    aurora blooms behind the mark                     (700 ms)
 *   420    mark lifts to make room for the wordmark          (spring 600 ms)
 *   560    "Gael" fades / rises                              (420 ms)
 *   740    slogan fades / rises                              (420 ms)
 *   780    one radar pulse expands outward                   (900 ms)
 *   1220   reveal: overlay fades + scales to 1.04, mark to 1.08, Home 0.98 → 1 (420 ms)
 * Tap anywhere to jump straight to the reveal. Reduced motion: 250 ms hold + 250 ms crossfade.
 */
const T = {
  sweep: 160,
  dart: 180,
  aurora: 200,
  lift: 420,
  word: 560,
  slogan: 740,
  pulse: 780,
  haptic: 800,
  exit: 1220,
  exitDur: 420,
  skipDur: 300,
} as const;

/** Snappier native-splash exit: both frames are identical, so a short fade is invisible. */
export function configureLaunchSplash() {
  if (isExpoGo) return; // setOptions is unsupported there; the default exit is fine.
  try {
    SplashScreen.setOptions({ duration: 200, fade: true });
  } catch {
    // Not available in this runtime (web); the default exit is fine.
  }
}

export interface LaunchIntroProps {
  /** Show the intro overlay above the app. Flip to false to remove it instantly (e.g. an alarm rings). */
  visible: boolean;
  /** Called when the reveal completes (or the user skipped and the reveal completed). */
  onDone: () => void;
  /** The app (navigator). It receives the subtle 0.98 → 1 reveal scale. */
  children: ReactNode;
}

/**
 * Cold-start intro: picks up the native splash frame-for-frame (same navy, same mark,
 * same size and position), plays a short choreography, then reveals the app.
 */
export function LaunchIntro({ visible, onDone, children }: LaunchIntroProps) {
  const reduced = useReducedMotion();
  const home = useSharedValue(visible && !reduced ? 0 : 1);

  useEffect(() => {
    if (!visible) home.set(1);
  }, [visible, home]);

  const homeStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 0.98 + 0.02 * home.get() }],
  }));

  return (
    <>
      <Animated.View style={[styles.fill, homeStyle]}>{children}</Animated.View>
      {visible ? <IntroOverlay home={home} reduced={reduced} onDone={onDone} /> : null}
    </>
  );
}

function IntroOverlay({
  home,
  reduced,
  onDone,
}: {
  home: SharedValue<number>;
  reduced: boolean;
  onDone: () => void;
}) {
  const haptics = useHaptics();
  const started = useRef(false);
  const exiting = useRef(false);
  const hapticTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const sweep = useSharedValue(0);
  const dart = useSharedValue(0);
  const aurora = useSharedValue(0);
  const lift = useSharedValue(0);
  const word = useSharedValue(0);
  const slogan = useSharedValue(0);
  const pulse = useSharedValue(0);
  const exit = useSharedValue(0);

  useEffect(
    () => () => {
      if (hapticTimer.current) clearTimeout(hapticTimer.current);
      SplashScreen.hideAsync().catch(() => {});
    },
    [],
  );

  const finish = (finished?: boolean) => {
    'worklet';
    if (finished) scheduleOnRN(onDone);
  };

  const runExit = (delay: number, duration: number) => {
    const cfg = {
      duration,
      easing: EASE_OUT,
      reduceMotion: ReduceMotion.Never,
    };
    exit.set(withDelay(delay, withTiming(1, cfg, finish)));
    home.set(withDelay(delay, withTiming(1, cfg)));
  };

  const start = () => {
    if (started.current) return;
    started.current = true;
    // The first frame is now laid out and identical to the native splash: release it.
    SplashScreen.hideAsync().catch(() => {});

    if (reduced) {
      runExit(250, 250);
      return;
    }

    const never = ReduceMotion.Never;
    sweep.set(
      withDelay(
        T.sweep,
        withTiming(1, {
          duration: 900,
          easing: EASE_IN_OUT,
          reduceMotion: never,
        }),
      ),
    );
    dart.set(
      withDelay(
        T.dart,
        withSequence(
          withTiming(-14, {
            duration: 240,
            easing: EASE_OUT,
            reduceMotion: never,
          }),
          withSpring(0, {
            duration: 560,
            dampingRatio: 1,
            reduceMotion: never,
          }),
        ),
      ),
    );
    aurora.set(
      withDelay(T.aurora, withTiming(1, { duration: 700, easing: EASE_OUT, reduceMotion: never })),
    );
    lift.set(
      withDelay(T.lift, withSpring(1, { duration: 600, dampingRatio: 1, reduceMotion: never })),
    );
    word.set(
      withDelay(T.word, withTiming(1, { duration: 420, easing: EASE_OUT, reduceMotion: never })),
    );
    slogan.set(
      withDelay(T.slogan, withTiming(1, { duration: 420, easing: EASE_OUT, reduceMotion: never })),
    );
    pulse.set(
      withDelay(T.pulse, withTiming(1, { duration: 900, easing: EASE_OUT, reduceMotion: never })),
    );
    runExit(T.exit, T.exitDur);

    // Same moment the dart visibly comes to rest.
    hapticTimer.current = setTimeout(() => {
      if (!exiting.current) haptics.light();
    }, T.haptic);
  };

  const skip = () => {
    if (!started.current || exiting.current) return;
    exiting.current = true;
    runExit(0, reduced ? 200 : T.skipDur);
  };

  const overlayStyle = useAnimatedStyle(() => ({
    opacity: 1 - exit.get(),
    transform: reduced ? [] : [{ scale: 1 + 0.04 * exit.get() }],
  }));
  const stageStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -LIFT * lift.get() }],
  }));
  const markStyle = useAnimatedStyle(() => ({
    transform: reduced ? [] : [{ scale: 1 + 0.08 * exit.get() }],
  }));
  const dartStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${dart.get()}deg` }],
  }));
  const auroraStyle = useAnimatedStyle(() => ({
    opacity: aurora.get(),
    transform: [{ scale: 0.85 + 0.15 * aurora.get() }],
  }));
  const pulseStyle = useAnimatedStyle(() => {
    const p = pulse.get();
    return {
      opacity: p === 0 ? 0 : 0.55 * (1 - p),
      transform: [{ scale: 1 + 1.15 * p }],
    };
  });
  const wordStyle = useAnimatedStyle(() => ({
    opacity: word.get(),
    transform: [{ translateY: 10 * (1 - word.get()) }],
  }));
  const sloganStyle = useAnimatedStyle(() => ({
    opacity: slogan.get(),
    transform: [{ translateY: 8 * (1 - slogan.get()) }],
  }));
  const sweepProps = useAnimatedProps(() => {
    const s = sweep.get();
    return {
      strokeDashoffset: -s * SWEEP_C,
      strokeOpacity: s === 0 ? 0 : 0.9 * Math.sin(Math.PI * s),
    };
  });

  return (
    <Animated.View style={[styles.overlay, overlayStyle]} onLayout={start}>
      <Pressable
        style={styles.center}
        onPress={skip}
        accessibilityRole="button"
        accessibilityLabel={`${BRAND.name}. ${BRAND.slogan}`}
        accessibilityHint="Toca para continuar">
        <Animated.View style={[styles.stage, stageStyle]}>
          <Animated.View style={[styles.fill, markStyle]}>
            {/* Aurora bloom behind the mark */}
            <Animated.View pointerEvents="none" style={[styles.aurora, auroraStyle]}>
              <Svg width={AURORA} height={AURORA} viewBox="0 0 100 100">
                <Defs>
                  <RadialGradient id="li-aurora" cx="0.5" cy="0.5" r="0.5">
                    <Stop offset="0" stopColor={launch.aurora} stopOpacity="0.34" />
                    <Stop offset="0.45" stopColor={launch.aurora} stopOpacity="0.12" />
                    <Stop offset="1" stopColor={launch.aurora} stopOpacity="0" />
                  </RadialGradient>
                </Defs>
                <Circle cx="50" cy="50" r="50" fill="url(#li-aurora)" />
              </Svg>
            </Animated.View>

            {/* One radar pulse from the cavity */}
            <Animated.View pointerEvents="none" style={[styles.layer, styles.pivot, pulseStyle]}>
              <Svg width={MARK} height={MARK} viewBox="0 0 100 100">
                <Circle
                  cx={CAVITY.x}
                  cy={CAVITY.y}
                  r={CAVITY.r}
                  fill="none"
                  stroke={launch.pulse}
                  strokeWidth={1.1}
                />
              </Svg>
            </Animated.View>

            {/* Eclipse ring — same geometry and gradient as assets/images/splash-icon.png */}
            <View pointerEvents="none" style={styles.layer}>
              <Svg width={MARK} height={MARK} viewBox="0 0 100 100">
                <Defs>
                  <LinearGradient id="li-ring" x1="0.15" y1="0.85" x2="0.85" y2="0.15">
                    <Stop offset="0" stopColor="#FFFFFF" />
                    <Stop offset="0.65" stopColor="#DCE6FF" />
                    <Stop offset="1" stopColor="#7CA4FF" />
                  </LinearGradient>
                  <ClipPath id="li-ring-clip">
                    <Path d={ECLIPSE_RING} clipRule="evenodd" />
                  </ClipPath>
                </Defs>
                <Path d={ECLIPSE_RING} fill="url(#li-ring)" fillRule="evenodd" />
                <G clipPath="url(#li-ring-clip)">
                  <G rotation={-135} origin={`${CAVITY.x}, ${CAVITY.y}`}>
                    <AnimatedCircle
                      cx={CAVITY.x}
                      cy={CAVITY.y}
                      r={CAVITY.r}
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth={14}
                      strokeLinecap="round"
                      strokeDasharray={[SWEEP_ARC, SWEEP_C]}
                      animatedProps={sweepProps}
                    />
                  </G>
                </G>
              </Svg>
            </View>

            {/* Compass dart — swings and settles about the cavity center */}
            <Animated.View pointerEvents="none" style={[styles.layer, styles.pivot, dartStyle]}>
              <Svg width={MARK} height={MARK} viewBox="0 0 100 100">
                <Defs>
                  <LinearGradient id="li-dart" x1="0" y1="0" x2="1" y2="1">
                    <Stop offset="0" stopColor="#FFFFFF" />
                    <Stop offset="1" stopColor="#E4EBFF" />
                  </LinearGradient>
                  <LinearGradient id="li-wing" x1="0.2" y1="0.2" x2="0.9" y2="0.9">
                    <Stop offset="0" stopColor="#8FB3FF" />
                    <Stop offset="1" stopColor="#2759E3" />
                  </LinearGradient>
                </Defs>
                <Path d={DART_SILHOUETTE} fill="url(#li-dart)" />
                <Path d={DART_RIGHT_WING} fill="url(#li-wing)" />
              </Svg>
            </Animated.View>
          </Animated.View>

          {/* Wordmark + slogan, below the mark */}
          <View pointerEvents="none" style={styles.words}>
            <Animated.View style={wordStyle}>
              <AppText style={styles.wordmark} color={launch.ink} center>
                {BRAND.name}
              </AppText>
            </Animated.View>
            <Animated.View style={sloganStyle}>
              <AppText variant="callout" color={launch.inkSoft} center style={styles.slogan}>
                {BRAND.slogan}
              </AppText>
            </Animated.View>
          </View>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

const WORDS_W = 320;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: launch.background,
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  stage: { width: MARK, height: MARK },
  layer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  pivot: { transformOrigin: `${CAVITY.x}% ${CAVITY.y}%` },
  aurora: {
    position: 'absolute',
    width: AURORA,
    height: AURORA,
    left: (MARK - AURORA) / 2 + (CAVITY.x - 50) * (MARK / 100),
    top: (MARK - AURORA) / 2 + (CAVITY.y - 50) * (MARK / 100),
  },
  words: {
    position: 'absolute',
    top: MARK + 22,
    width: WORDS_W,
    left: (MARK - WORDS_W) / 2,
    alignItems: 'center',
  },
  wordmark: {
    fontFamily: fonts.bold,
    fontSize: 34,
    lineHeight: 40,
    letterSpacing: -1.2,
  },
  slogan: { marginTop: 6 },
});
