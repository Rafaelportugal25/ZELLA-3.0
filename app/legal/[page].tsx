import { Redirect, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { LegalText } from '@/components/feature/AuthParts';
import { SupportButton } from '@/components/feature/SupportButton';
import { Screen, Text } from '@/components/ui';
import { useGoBack } from '@/hooks/use-go-back';
import { copy } from '@/lib/copy';
import { space } from '@/theme';

const t = copy.legal;

/** Open to anybody, with or without an account: the stores and the law ask for an address. */
export default function LegalScreen() {
  const { page } = useLocalSearchParams<{ page: string }>();
  const goBack = useGoBack('/');
  if (page !== 'terms' && page !== 'privacy' && page !== 'delete') return <Redirect href="/" />;
  const title = page === 'delete' ? t.erase.title : copy.auth[page].title;
  return (
    <Screen name="legal" header={{ title, onBack: goBack }} contentStyle={styles.page}>
      {page === 'delete' ? (
        <View style={styles.list}>
          {t.erase.paragraphs.map((paragraph) => (
            <Text key={paragraph} color="muted">
              {paragraph}
            </Text>
          ))}
        </View>
      ) : (
        <LegalText kind={page} />
      )}
      <SupportButton />
    </Screen>
  );
}

const styles = StyleSheet.create({ page: { gap: space.xl }, list: { gap: space.md } });
