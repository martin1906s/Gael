import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useRef, useState, type ReactNode } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View, useWindowDimensions, type ScrollViewInstance } from 'react-native';
import Animated, {
  Extrapolation,
  FadeIn,
  interpolate,
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Icon, type IconName } from '@/components/ui/icon';
import { IconTile } from '@/components/ui/icon-tile';
import { useHaptics } from '@/components/ui/use-haptics';
import { requestPermissions } from '@/engine';
import { useSettings } from '@/store/settings';
import { hairline, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

type Perms = { foreground: boolean; background: boolean; notifications: boolean };

const ART = {
  light: [
    require('../../assets/images/illustrations/onboarding-1.png'),
    require('../../assets/images/illustrations/onboarding-2.png'),
    require('../../assets/images/illustrations/onboarding-3.png'),
  ],
  dark: [
    require('../../assets/images/illustrations/onboarding-1-dark.png'),
    require('../../assets/images/illustrations/onboarding-2-dark.png'),
    require('../../assets/images/illustrations/onboarding-3-dark.png'),
  ],
} as const;

/** Illustrations are 1200×1000. */
const ART_RATIO = 1000 / 1200;
const MARGIN = 20;

const PAGES = [
  { title: 'Marca un lugar', body: 'Elige un punto en el mapa y el radio que quieres.' },
  { title: 'Suena al llegar', body: 'Una alarma te avisa al entrar en la zona.' },
  { title: 'Tu ubicación, solo para ti', body: 'Nunca sale de tu teléfono.' },
] as const;
const LAST = PAGES.length - 1;

export default function OnboardingScreen() {
  const { colors, dark } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: W } = useWindowDimensions();
  const haptics = useHaptics();
  const art = dark ? ART.dark : ART.light;

  const scrollRef = useRef<ScrollViewInstance>(null);
  const x = useSharedValue(0);
  const [page, setPage] = useState(0);
  const [perms, setPerms] = useState<Perms | null>(null);
  const [asking, setAsking] = useState(false);

  const onScroll = useAnimatedScrollHandler((e) => {
    x.set(e.contentOffset.x);
  });
  useAnimatedReaction(
    () => Math.round(x.get() / Math.max(1, W)),
    (p, prev) => {
      if (p !== prev) scheduleOnRN(setPage, p);
    },
  );

  const goTo = (p: number) => scrollRef.current?.scrollTo({ x: p * W, animated: true });

  const finish = () => {
    useSettings.getState().set({ onboarded: true });
    router.replace('/');
  };

  const ask = async () => {
    setAsking(true);
    try {
      const res = await requestPermissions();
      setPerms(res);
      if (res.foreground) {
        haptics.success();
        setTimeout(finish, 700);
      } else {
        haptics.warning();
      }
    } catch {
      setPerms({ foreground: false, background: false, notifications: false });
    } finally {
      setAsking(false);
    }
  };

  const last = page === LAST;
  const denied = perms !== null && !perms.foreground;
  const granted = perms?.foreground === true;

  let primary: { title: string; onPress: () => void };
  if (!last) primary = { title: 'Continuar', onPress: () => goTo(page + 1) };
  else if (denied) primary = { title: 'Abrir ajustes', onPress: () => Linking.openSettings() };
  else if (granted) primary = { title: 'Empezar', onPress: finish };
  else primary = { title: 'Permitir acceso', onPress: ask };

  const artW = W;
  const artH = W * ART_RATIO;

  return (
    <View style={[styles.root, { backgroundColor: colors.paper, paddingTop: insets.top }]}>
      <View style={styles.top}>
        {!last ? (
          <Pressable
            hitSlop={12}
            onPress={() => goTo(LAST)}
            accessibilityRole="button"
            accessibilityLabel="Omitir introducción"
            style={styles.skipTop}>
            <AppText variant="callout" color={colors.inkSoft}>
              Omitir
            </AppText>
          </Pressable>
        ) : null}
      </View>

      <Animated.ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        style={styles.pager}>
        {PAGES.slice(0, LAST).map((p, i) => (
          <View key={p.title} style={[styles.page, { width: W }]}>
            <Parallax index={i} x={x} width={W}>
              <Image source={art[i]} style={{ width: artW, height: artH }} contentFit="contain" accessible={false} />
            </Parallax>
            <PageText index={i} x={x} width={W} title={p.title} body={p.body} />
          </View>
        ))}

        <ScrollView
          style={{ width: W }}
          contentContainerStyle={styles.permScroll}
          showsVerticalScrollIndicator={false}>
          <Parallax index={LAST} x={x} width={W}>
            <Image
              source={art[LAST]}
              style={{ width: artW * 0.72, height: artH * 0.72 }}
              contentFit="contain"
              accessible={false}
            />
          </Parallax>
          <PageText index={LAST} x={x} width={W} title={PAGES[LAST].title} body={PAGES[LAST].body} />

          <Card style={styles.permCard}>
            <PermRow icon="location" title="Ubicación" state={perms ? perms.foreground : null} />
            <View style={[styles.sep, { backgroundColor: colors.line }]} />
            <PermRow icon="bell" title="Notificaciones" state={perms ? perms.notifications : null} />
            <View style={[styles.sep, { backgroundColor: colors.line }]} />
            <PermRow icon="shield" title="Segundo plano" state={perms ? perms.background : null} />
          </Card>
        </ScrollView>
      </Animated.ScrollView>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + space.lg }]}>
        <View style={styles.dots} accessibilityRole="adjustable" accessibilityLabel={`Página ${page + 1} de ${PAGES.length}`}>
          {PAGES.map((p, i) => (
            <Dot key={p.title} index={i} x={x} width={W} />
          ))}
        </View>

        {denied ? (
          <Animated.View entering={FadeIn.duration(200)}>
            <AppText variant="caption" color={colors.inkSoft} center>
              Sin ubicación no podemos avisarte.
            </AppText>
          </Animated.View>
        ) : null}

        <Button title={primary.title} loading={asking} onPress={primary.onPress} />

        {denied ? (
          <Button title="Continuar sin permiso" variant="plain" color={colors.inkSoft} onPress={finish} />
        ) : null}
      </View>
    </View>
  );
}

/** Illustration drifts slower than the page and fades out at the edges (opacity only under Reduce Motion). */
function Parallax({ index, x, width, children }: { index: number; x: SharedValue<number>; width: number; children: ReactNode }) {
  const reduced = useReducedMotion();
  const style = useAnimatedStyle(() => {
    const d = (x.get() - index * width) / Math.max(1, width); // -1 … 0 … 1
    return {
      opacity: interpolate(Math.abs(d), [0, 0.7], [1, 0], Extrapolation.CLAMP),
      transform: reduced ? [] : [{ translateX: d * width * 0.35 }],
    };
  });
  return <Animated.View style={style}>{children}</Animated.View>;
}

function PageText({ index, x, width, title, body }: { index: number; x: SharedValue<number>; width: number; title: string; body: string }) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const style = useAnimatedStyle(() => {
    const d = (x.get() - index * width) / Math.max(1, width);
    return {
      opacity: interpolate(Math.abs(d), [0, 0.5], [1, 0], Extrapolation.CLAMP),
      transform: reduced ? [] : [{ translateX: d * width * 0.12 }],
    };
  });
  return (
    <Animated.View style={[styles.text, style]}>
      <AppText variant="largeTitle" center accessibilityRole="header">
        {title}
      </AppText>
      <AppText variant="body" color={colors.inkSoft} center style={styles.body}>
        {body}
      </AppText>
    </Animated.View>
  );
}

/** Page indicator: small dots, the active one elongates into a capsule. */
function Dot({ index, x, width }: { index: number; x: SharedValue<number>; width: number }) {
  const { colors } = useTheme();
  const style = useAnimatedStyle(() => {
    const d = Math.abs(x.get() / Math.max(1, width) - index);
    const p = interpolate(d, [0, 1], [1, 0], Extrapolation.CLAMP);
    return { width: 7 + p * 13, opacity: 0.25 + p * 0.75 };
  });
  return <Animated.View style={[styles.dot, { backgroundColor: colors.ink }, style]} />;
}

function PermRow({ icon, title, state }: { icon: IconName; title: string; state: boolean | null }) {
  const { colors } = useTheme();
  const status = state === null ? '' : state ? ', permitido' : ', no permitido';
  return (
    <View style={styles.permRow} accessible accessibilityLabel={`${title}${status}`}>
      <IconTile icon={icon} color={colors.accent} background={colors.accentSoft} size={34} />
      <AppText variant="body" style={styles.permTitle}>
        {title}
      </AppText>
      {state !== null ? (
        <Animated.View
          entering={FadeIn.duration(200)}
          style={[styles.permState, { backgroundColor: state ? colors.success : colors.fill }]}>
          <Icon name={state ? 'check' : 'close'} size={13} strokeWidth={3} color={state ? '#FFFFFF' : colors.inkMuted} />
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  top: { height: 44, alignItems: 'flex-end', justifyContent: 'center', paddingHorizontal: MARGIN },
  skipTop: { minHeight: 44, justifyContent: 'center' },
  pager: { flex: 1 },
  page: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  text: { paddingHorizontal: space.xxl, marginTop: space.xl, alignItems: 'center' },
  body: { marginTop: space.sm, maxWidth: 320 },
  permScroll: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: space.lg,
  },
  permCard: { alignSelf: 'stretch', marginHorizontal: MARGIN, marginTop: space.xxl },
  permRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 54,
    paddingHorizontal: space.lg,
  },
  permTitle: { flex: 1 },
  permState: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  sep: { height: hairline, marginLeft: space.lg + 34 + space.md },
  bottom: { paddingHorizontal: MARGIN, paddingTop: space.lg, gap: space.md },
  dots: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, height: 8, marginBottom: space.sm },
  dot: { height: 7, borderRadius: 3.5 },
});
