import { useColorScheme } from 'react-native';

import { useSettings, type ThemeMode } from '@/store/settings';
import { darkPalette, palette, type Palette } from './tokens';

export function useTheme(): {
  colors: Palette;
  dark: boolean;
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  toggleTheme: () => void;
} {
  const systemScheme = useColorScheme();
  const themeMode = useSettings((s) => s.themeMode ?? 'system');
  const set = useSettings((s) => s.set);

  const dark =
    themeMode === 'dark' || (themeMode === 'system' && systemScheme === 'dark');

  const setThemeMode = (next: ThemeMode) => set({ themeMode: next });
  const toggleTheme = () => set({ themeMode: dark ? 'light' : 'dark' });

  return {
    colors: dark ? darkPalette : palette,
    dark,
    themeMode,
    setThemeMode,
    toggleTheme,
  };
}
