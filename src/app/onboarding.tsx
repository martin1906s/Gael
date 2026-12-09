import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState, type ReactNode } from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
  type ScrollViewInstance,
} from 'react-native';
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
import { GaelLogo } from '@/components/ui/brand-mark';
import { Button } from '@/components/ui/button';
import { Icon, type IconName } from '@/components/ui/icon';
import { useHaptics } from '@/components/ui/use-haptics';
import { requestPermissions } from '@/engine';
import { useSettings } from '@/store/settings';
import { hairline, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

type Perms = { foreground: boolean; background: boolean; notifications: boolean };

/** One illustration per page, in page order (the last one belongs to the permissions page). */
const ART = {
  light: [
    require('../../assets/images/illustrations/onboarding-1.png'),
    require('../../assets/images/illustrations/onboarding-radius.png'),
    require('../../assets/images/illustrations/onboarding-2.png'),
    require('../../assets/images/illustrations/onboarding-3.png'),
  ],
  dark: [
    require('../../assets/images/illustrations/onboarding-1-dark.png'),
    require('../../assets/images/illustrations/onboarding-radius-dark.png'),
    require('../../assets/images/illustrations/onboarding-2-dark.png'),
    require('../../assets/images/illustrations/onboarding-3-dark.png'),
  ],
} as const;

const ART_RATIO = 1000 / 1200;
const MARGIN = 20;

/** How it works — one idea per page, one sentence each. */
const STEPS = [
  { title: 'Marca tu destino', body: 'Busca un lugar o toca el mapa donde quieres bajarte.' },
  { title: 'Ajusta el radio', body: 'Elige qué tan cerca quieres que te avise.' },
  { title: 'Viaja tranquilo', body: 'Suena al llegar, aunque vayas dormido.' },
] as const;
const PERMS_PAGE = {
  title: 'Privado por diseño',
  body: 'Tu ubicación se procesa en tu teléfono y jamás sale de él.',
} as const;

export default function OnboardingScreen() {
  const { colors, dark } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: W } = useWindowDimensions();
  const haptics = useHaptics();
  const art = dark ? ART.dark : ART.light;
  // Replay from Ajustes: walkthrough only, no permissions page, and return where we came from.
  const replay = useLocalSearchParams<{ replay?: string }>().replay === '1';
  const pages = replay ? STEPS : [...STEPS, PERMS_PAGE];
  const LAST = pages.length - 1;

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

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const ask = async () => {
    setAsking(true);
    try {
      const res = await requestPermissions();
      setPerms(res);
      if (res.foreground) {
        haptics.success();
        setTimeout(finish, 650);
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
  else if (replay) primary = { title: 'Entendido', onPress: close };
  else if (denied) primary = { title: 'Abrir ajustes', onPress: () => Linking.openSettings() };
  else if (granted) primary = { title: 'Empezar', onPress: finish };
  else primary = { title: 'Activar permisos', onPress: ask };

  const artW = W * 0.92;
  const artH = artW * ART_RATIO;

  return (
    <View style={[styles.root, { backgroundColor: colors.paper, paddingTop: insets.top }]}>
      <View style={styles.top}>
        <GaelLogo size="sm" markVariant="badge" />
        {!last || replay ? (
          <Pressable
            hitSlop={12}
            onPress={replay ? close : () => goTo(LAST)}
            accessibilityRole="button"
            accessibilityLabel={replay ? 'Cerrar' : 'Omitir introducción'}
            style={styles.skipTop}>
            <AppText variant="callout" color={colors.inkMuted}>
              {replay ? 'Cerrar' : 'Omitir'}
            </AppText>
          </Pressable>
        ) : (
          <View />
        )}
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
        {STEPS.map((p, i) => (
          <View key={p.title} style={[styles.page, { width: W }]}>
            <Parallax index={i} x={x} width={W}>
              <Image
                source={art[i]}
                style={{ width: artW, height: artH }}
                contentFit="contain"
                accessible={false}
              />
            </Parallax>
            <PageText index={i} x={x} width={W} title={p.title} body={p.body} />
          </View>
        ))}

        {replay ? null : (
          <ScrollView
            style={{ width: W }}
            contentContainerStyle={styles.permScroll}
            showsVerticalScrollIndicator={false}>
            <Parallax index={LAST} x={x} width={W}>
              <Image
                source={art[STEPS.length]}
                style={{ width: artW * 0.68, height: artH * 0.68 }}
                contentFit="contain"
                accessible={false}
              />
            </Parallax>
            <PageText
              index={LAST}
              x={x}
              width={W}
              title={PERMS_PAGE.title}
              body={PERMS_PAGE.body}
            />

            {/* Open hairline permission list — no boxed card */}
            <View
              style={[
                styles.permList,
                { borderTopColor: colors.line, borderBottomColor: colors.line },
              ]}>
              <PermRow icon="location" title="Ubicación" state={perms ? perms.foreground : null} />
              <View style={[styles.sep, { backgroundColor: colors.line }]} />
              <PermRow
                icon="bellIdle"
                title="Notificaciones"
                state={perms ? perms.notifications : null}
              />
              <View style={[styles.sep, { backgroundColor: colors.line }]} />
              <PermRow
                icon="shield"
                title="Segundo plano"
                state={perms ? perms.background : null}
              />
            </View>
          </ScrollView>
        )}
      </Animated.ScrollView>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + space.lg }]}>
        <View
          style={styles.dots}
          accessibilityRole="adjustable"
          accessibilityLabel={`Página ${page + 1} de ${pages.length}`}>
          {pages.map((p, i) => (
            <Dot key={p.title} index={i} x={x} width={W} />
          ))}
        </View>

        {denied ? (
          <Animated.View entering={FadeIn.duration(200)}>
            <AppText variant="caption" color={colors.inkSoft} center>
              Necesitamos tu ubicación para avisarte al llegar.
            </AppText>
          </Animated.View>
        ) : null}

        <Button
          title={primary.title}
          color={colors.ink}
          textColor={colors.paper}
          loading={asking}
          onPress={primary.onPress}
        />

        {denied ? (
          <Button
            title="Continuar sin permiso"
            variant="plain"
            color={colors.inkSoft}
            onPress={finish}
          />
        ) : null}
      </View>
    </View>
  );
}

function Parallax({
  index,
  x,
  width,
  children,
}: {
  index: number;
  x: SharedValue<number>;
  width: number;
  children: ReactNode;
}) {
  const reduced = useReducedMotion();
  const style = useAnimatedStyle(() => {
    const d = (x.get() - index * width) / Math.max(1, width);
    return {
      opacity: interpolate(Math.abs(d), [0, 0.7], [1, 0], Extrapolation.CLAMP),
      transform: reduced ? [] : [{ translateX: d * width * 0.32 }],
    };
  });
  return <Animated.View style={style}>{children}</Animated.View>;
}

function PageText({
  index,
  x,
  width,
  title,
  body,
}: {
  index: number;
  x: SharedValue<number>;
  width: number;
  title: string;
  body: string;
}) {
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

function Dot({ index, x, width }: { index: number; x: SharedValue<number>; width: number }) {
  const { colors } = useTheme();
  const style = useAnimatedStyle(() => {
    const d = Math.abs(x.get() / Math.max(1, width) - index);
    const p = interpolate(d, [0, 1], [1, 0], Extrapolation.CLAMP);
    return { width: 6 + p * 14, opacity: 0.2 + p * 0.8 };
  });
  return <Animated.View style={[styles.dot, { backgroundColor: colors.ink }, style]} />;
}

function PermRow({ icon, title, state }: { icon: IconName; title: string; state: boolean | null }) {
  const { colors } = useTheme();
  const status = state === null ? '' : state ? ', permitido' : ', no permitido';
  return (
    <View style={styles.permRow} accessible accessibilityLabel={`${title}${status}`}>
      <View style={styles.permIcon}>
        <Icon name={icon} size={19} color={colors.inkSoft} strokeWidth={1.95} />
      </View>
      <AppText variant="body" style={styles.permTitle}>
        {title}
      </AppText>
      {state !== null ? (
        <Animated.View
          entering={FadeIn.duration(200)}
          style={[styles.permState, { backgroundColor: state ? colors.accent : colors.fill }]}>
          <Icon
            name={state ? 'check' : 'close'}
            size={12}
            strokeWidth={3}
            color={state ? '#FFFFFF' : colors.inkMuted}
          />
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  top: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: MARGIN,
  },
  skipTop: { minHeight: 44, justifyContent: 'center' },
  pager: { flex: 1 },
  page: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  text: { paddingHorizontal: space.xxl, marginTop: space.lg, alignItems: 'center' },
  body: { marginTop: space.sm, maxWidth: 310 },
  permScroll: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: space.lg,
  },
  permList: {
    alignSelf: 'stretch',
    marginHorizontal: MARGIN,
    marginTop: space.xl,
    borderTopWidth: hairline,
    borderBottomWidth: hairline,
  },
  permRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 48,
  },
  permIcon: { width: 24, alignItems: 'center', justifyContent: 'center' },
  permTitle: { flex: 1 },
  permState: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sep: { height: hairline, marginLeft: 36 },
  bottom: { paddingHorizontal: MARGIN, paddingTop: space.md, gap: space.md },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    height: 8,
    marginBottom: space.xs,
  },
  dot: { height: 6, borderRadius: 3 },
});
