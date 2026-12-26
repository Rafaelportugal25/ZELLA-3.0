import { StyleSheet, View } from 'react-native';

import { Button, Text, useToast } from '@/components/ui';
import { useSetCoachConsent } from '@/hooks/queries';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { space } from '@/theme';

const t = copy.coach;

/** What the coach reads and where it goes, before the first message. */
export function CoachConsent() {
  const { showToast } = useToast();
  const { mutate: allow, isPending } = useSetCoachConsent();
  return (
    <View style={styles.page} testID="coach-consent">
      <Text variant="title" accessibilityRole="header">
        {t.consent.title}
      </Text>
      <Text color="muted">{t.consent.text}</Text>
      {t.consent.points.map((point) => (
        <Text key={point}>{point}</Text>
      ))}
      <Text>{t.isAi}</Text>
      <Button
        variant="primary"
        label={t.consent.allow}
        loading={isPending}
        testID="coach-allow"
        onPress={() =>
          allow(true, { onError: (error: unknown) => showToast(errorText(error), 'error') })
        }
      />
      <Text variant="callout" color="muted">
        {t.consent.change}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({ page: { gap: space.lg } });
