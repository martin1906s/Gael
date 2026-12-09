import { BlurView } from 'expo-blur';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { PressableScale } from '@/components/ui/pressable-scale';
import { Icon, type IconName } from '@/components/ui/icon';
import { elevation, hairline, radius } from '@/theme/tokens';
import { withAlpha } from '@/components/ringing/color';
import { useTheme } from '@/theme/use-theme';

export interface GlassSurfaceProps {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Corner radius (default pill). */
  rounded?: number;
}

/**
 * Floating blur material over the map (iOS "regular material").
 * Android can't blur a live map surface, so it uses a near-opaque elevated fill.
 */
export function GlassSurface({ children, style, rounded = radius.pill }: GlassSurfaceProps) {
  const { colors, dark } = useTheme();
  const ios = Platform.OS === 'ios';
  return (
    <View style={[elevation(2), { borderRadius: rounded }, style]}>
      <View
        style={[
          styles.clip,
          {
            borderRadius: rounded,
            borderColor: withAlpha(colors.ink, dark ? 0.1 : 0.06),
            backgroundColor: ios
              ? withAlpha(colors.elevated, dark ? 0.55 : 0.62)
              : withAlpha(colors.elevated, 0.97),
          },
        ]}>
        {ios ? (
          <BlurView
            intensity={80}
            tint={dark ? 'systemMaterialDark' : 'systemMaterialLight'}
            style={StyleSheet.absoluteFill}
          />
        ) : null}
        {children}
      </View>
    </View>
  );
}

export interface GlassButtonProps {
  icon: IconName;
  label: string;
  onPress: () => void;
  size?: number;
  /** Highlight glyph in accent (e.g. active map layer). */
  active?: boolean;
  /** Small dot badge (e.g. permission problem). */
  badge?: boolean;
}

/** Round blur-material icon button (close, recenter, layers). */
export function GlassButton({ icon, label, onPress, size = 44, active, badge }: GlassButtonProps) {
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      scaleTo={0.92}>
      <GlassSurface rounded={size / 2} style={{ width: size, height: size }}>
        <View style={styles.center}>
          <Icon
            name={icon}
            size={size <= 40 ? 18 : 20}
            color={active ? colors.accent : colors.ink}
            strokeWidth={2}
          />
        </View>
      </GlassSurface>
      {badge ? (
        <View
          style={[styles.badge, { backgroundColor: colors.warning, borderColor: colors.card }]}
        />
      ) : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  clip: { flex: 1, overflow: 'hidden', borderWidth: hairline },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    top: 1,
    right: 1,
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 2,
  },
});
