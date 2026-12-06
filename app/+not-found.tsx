import { Link, Stack } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { copy } from '@/constants/i18n';
import { theme } from '@/constants/theme';
import { useAppState } from '@/context/AppState';

export default function NotFoundScreen() {
  const { lang } = useAppState();
  const text = copy(lang);

  return (
    <>
      <Stack.Screen options={{ title: text.brand }} />
      <View style={styles.container}>
        <Text style={styles.title}>{text.notFound}</Text>
        <Link href="/" style={styles.link}>
          <Text style={styles.linkText}>{text.goHome}</Text>
        </Link>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    backgroundColor: theme.paper,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: theme.ink,
  },
  link: {
    marginTop: 16,
    paddingVertical: 12,
  },
  linkText: {
    fontSize: 16,
    color: theme.river,
    fontWeight: '700',
  },
});
