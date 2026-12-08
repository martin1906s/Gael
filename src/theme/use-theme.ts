import { useColorScheme } from 'react-native';

import { darkPalette, palette, type Palette } from './tokens';

export function useTheme(): { colors: Palette; dark: boolean } {
  const dark = useColorScheme() === 'dark';
  return { colors: dark ? darkPalette : palette, dark };
}
