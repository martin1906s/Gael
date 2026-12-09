import type { ErrorBoundaryProps } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/cartoon-button';
import { Icon } from '@/components/ui/icon';
import { saveCrash } from '@/lib/crash-report';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

/**
 * Root error boundary (Expo Router): a render error shows this screen with the
 * message and a retry, instead of the system "app has stopped" dialog.
 */
export function AppErrorScreen({ error, retry }: ErrorBoundaryProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  saveCrash(error, false);

  return (
    <View
      style={[
        styles.root,
        { backgroundColor: colors.paper, paddingTop: insets.top + space.xxl, paddingBottom: insets.bottom + space.xl },
      ]}>
      <Icon name="info" size={34} color={colors.inkSoft} />
      <AppText variant="title" center style={styles.title}>
        Algo salió mal
      </AppText>
      <AppText variant="callout" color={colors.inkSoft} center>
        Tus alarmas siguen guardadas.
      </AppText>
      <ScrollView style={[styles.box, { backgroundColor: colors.fill }]} contentContainerStyle={styles.boxContent}>
        <AppText variant="caption" color={colors.inkSoft} selectable>
          {error.message}
        </AppText>
      </ScrollView>
      <Button title="Reintentar" onPress={retry} style={styles.button} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', paddingHorizontal: 20, gap: space.md },
  title: { marginTop: space.md },
  box: { alignSelf: 'stretch', maxHeight: 180, borderRadius: 14, marginTop: space.lg },
  boxContent: { padding: space.lg },
  button: { alignSelf: 'stretch', marginTop: 'auto' },
});
