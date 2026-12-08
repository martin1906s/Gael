import { Text, type TextProps } from 'react-native';

import { useTheme } from '@/theme/use-theme';
import { type } from '@/theme/tokens';

export type AppTextVariant = keyof typeof type;

export interface AppTextProps extends TextProps {
  variant?: AppTextVariant;
  color?: string;
  center?: boolean;
  /** Fixed-width digits so live numbers (distances, counters) don't jitter. */
  tabular?: boolean;
}

/** Themed Inter text using the Apple-like type scale from tokens. */
export function AppText({ variant = 'body', color, center, tabular, style, ...rest }: AppTextProps) {
  const { colors } = useTheme();
  return (
    <Text
      {...rest}
      style={[
        type[variant],
        { color: color ?? colors.ink },
        center && { textAlign: 'center' },
        tabular && { fontVariant: ['tabular-nums'] },
        style,
      ]}
    />
  );
}
