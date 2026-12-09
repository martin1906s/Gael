import { Image, type ImageSource } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, ZoomIn, useReducedMotion } from 'react-native-reanimated';

import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/cartoon-button';
import { type IconName } from '@/components/ui/icon';
import { IconTile } from '@/components/ui/icon-tile';
import { useTheme } from '@/theme/use-theme';
import { hairline, radius, space, springs } from '@/theme/tokens';

export interface EmptyStateProps {
  /** Glyph at the center of the rings. */
  icon: IconName;
  title: string;
  /** Optional single short sentence (≤ 60 chars). Prefer none. */
  body?: string;
  /** Optional illustration that replaces the composed rings. */
  illustration?: ImageSource | number;
  action?: { title: string; onPress: () => void; icon?: IconName };
}

const SIZE = 176;
const RINGS = [1, 0.72, 0.46];

/** Calm empty state: illustration (or concentric hairline rings around a tinted glyph), one title, one action. */
export function EmptyState({ icon, title, body, illustration, action }: EmptyStateProps) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const ring = (i: number) =>
    reduced
      ? FadeIn.duration(200)
      : ZoomIn.springify().damping(springs.gentle.damping).stiffness(springs.gentle.stiffness).delay(80 + i * 40);

  return (
    <View style={styles.root}>
      {illustration ? (
        <Animated.View entering={FadeIn.duration(320)}>
          <Image source={illustration} style={styles.illustration} contentFit="contain" accessible={false} />
        </Animated.View>
      ) : (
        <View style={styles.art} importantForAccessibility="no-hide-descendants">
          {RINGS.map((k, i) => (
            <Animated.View
              key={k}
              entering={ring(RINGS.length - i)}
              style={[
                styles.ring,
                {
                  width: SIZE * k,
                  height: SIZE * k,
                  borderColor: colors.line,
                  backgroundColor: i === RINGS.length - 1 ? colors.card : 'transparent',
                },
              ]}
            />
          ))}
          <Animated.View entering={ring(0)}>
            <IconTile icon={icon} color={colors.accent} background={colors.accentSoft} size={60} iconSize={28} />
          </Animated.View>
        </View>
      )}
      <Animated.View entering={reduced ? FadeIn.duration(200) : FadeInDown.duration(360).delay(120)} style={styles.copy}>
        <AppText variant="title" center>
          {title}
        </AppText>
        {body ? (
          <AppText variant="body" color={colors.inkSoft} center style={styles.body}>
            {body}
          </AppText>
        ) : null}
      </Animated.View>
      {action ? (
        <Animated.View entering={reduced ? FadeIn.duration(200) : FadeInDown.duration(340).delay(140)}>
          <Button
            title={action.title}
            iconName={action.icon ?? 'add'}
            color={colors.ink}
            textColor={colors.paper}
            onPress={action.onPress}
            style={styles.cta}
          />
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', paddingHorizontal: space.xl, paddingTop: space.md, gap: space.lg },
  art: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', borderRadius: radius.pill, borderWidth: hairline * 1.5 },
  illustration: { width: 232, height: 186 },
  copy: { alignItems: 'center', gap: space.sm },
  body: { maxWidth: 300 },
  cta: { minWidth: 200 },
});
