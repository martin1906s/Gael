import { Platform, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import type { AlarmIcon } from '@/theme/alarm-icons';
import { useTheme } from '@/theme/use-theme';

export const MARKER_SIZE = 30;

/** Refined map marker (native renderer): anodized mineral disc, crisp white rim, soft shadow. */
export function MarkerPin({
  color,
  icon = 'pin',
  size = MARKER_SIZE,
  dimmed = false,
}: {
  color: string;
  icon?: AlarmIcon;
  size?: number;
  dimmed?: boolean;
}) {
  const { dark } = useTheme();
  return (
    <View style={[styles.wrap, dimmed && styles.dimmed]}>
      <View
        style={[
          styles.pin,
          { width: size, height: size, borderRadius: size / 2, backgroundColor: color },
        ]}>
        <Icon name={icon} size={Math.round(size * 0.48)} color="#FFFFFF" strokeWidth={2.2} />
      </View>
      <View
        style={[
          styles.tail,
          { backgroundColor: dark ? 'rgba(255,255,255,0.75)' : 'rgba(9,9,13,0.45)' },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center' },
  dimmed: { opacity: 0.65 },
  pin: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.22,
        shadowRadius: 5,
      },
      android: { elevation: 4 },
      default: {},
    }),
  },
  tail: { width: 2, height: 5, borderRadius: 1, marginTop: -1 },
});
