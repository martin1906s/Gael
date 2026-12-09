import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Dynamic Expo config wrapping `app.json`.
 * Automatically injects `GOOGLE_MAPS_ANDROID_API_KEY` into the `react-native-maps`
 * native Android manifest plugin when defined in `.env` or EAS Environment Variables.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const googleMapsKey =
    process.env.GOOGLE_MAPS_ANDROID_API_KEY?.trim() ||
    process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY?.trim();

  const basePlugins = config.plugins ?? [];
  const plugins: ExpoConfig['plugins'] = googleMapsKey
    ? [
        ...basePlugins.filter(
          (p) => (Array.isArray(p) ? p[0] : p) !== 'react-native-maps',
        ),
        ['react-native-maps', { androidGoogleMapsApiKey: googleMapsKey }],
      ]
    : basePlugins;

  return {
    ...config,
    name: config.name ?? 'Gael',
    slug: config.slug ?? 'gael',
    plugins,
  };
};
