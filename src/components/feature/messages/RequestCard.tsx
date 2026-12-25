import { StyleSheet, View } from 'react-native';

import { Button, Text, useToast } from '@/components/ui';
import { useAnswerMessageRequest } from '@/hooks/queries';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import type { ThreadInfo } from '@/services';
import { space } from '@/theme';

const t = copy.messages.request;

/** In place of the field: somebody without a connection wrote, and I decide if we talk. */
export function RequestCard({ thread, onRefused }: { thread: ThreadInfo; onRefused: () => void }) {
  const { showToast } = useToast();
  const { mutateAsync, isPending } = useAnswerMessageRequest();
  const answer = (accept: boolean) =>
    // Not in the options of the mutation: they are skipped, as this card goes away first.
    void mutateAsync({ threadId: thread.id, accept }).then(
      () => (accept ? undefined : onRefused()),
      (error: unknown) => showToast(errorText(error), 'error'),
    );
  return (
    <View style={styles.card} testID="message-request">
      <Text variant="callout" color="muted" align="center">
        {t.text(thread.title.split(' ')[0])}
      </Text>
      <View style={styles.actions}>
        <Button
          style={styles.flex}
          variant="secondary"
          label={t.refuse}
          disabled={isPending}
          testID="request-refuse"
          onPress={() => answer(false)}
        />
        <Button
          style={styles.flex}
          variant="primary"
          label={t.accept}
          disabled={isPending}
          testID="request-accept"
          onPress={() => answer(true)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: space.md },
  actions: { flexDirection: 'row', gap: space.md },
});
