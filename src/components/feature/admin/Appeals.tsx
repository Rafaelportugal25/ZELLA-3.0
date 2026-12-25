import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Card, Text, TextField, useToast } from '@/components/ui';
import { useAnswerAppeal, useAppeals } from '@/hooks/queries';
import { copy } from '@/lib/copy';
import { timeAgo } from '@/lib/dates';
import { errorText } from '@/lib/errors';
import type { Appeal } from '@/services';
import { space } from '@/theme';

import { Part } from './Part';

const t = copy.admin;

/** Who asked for another look at a decision. */
export function Appeals() {
  return (
    <Part query={useAppeals()} empty={t.noAppeals}>
      {(item) => <AppealCard key={item.id} item={item} />}
    </Part>
  );
}

function AppealCard({ item }: { item: Appeal }) {
  const { showToast } = useToast();
  const { mutateAsync, isPending } = useAnswerAppeal();
  const [text, setText] = useState('');
  const { id, target, action, note, appeal, appealedAt, isMine, subject } = item;
  const answer = (accept: boolean) =>
    // Not in the options of the mutation: they are skipped, as the answered card goes away first.
    void mutateAsync({ id, accept, answer: text.trim() || undefined }).then(
      () => showToast(t.answered),
      (error: unknown) => showToast(errorText(error), 'error'),
    );
  return (
    <Card style={styles.card} testID={`appeal-${id}`}>
      <Text variant="headline">{`${subject.name} · ${t.targets[target]}`}</Text>
      <Text variant="callout" color="muted">
        {[t.actions[action], note, timeAgo(appealedAt)].filter(Boolean).join(' · ')}
      </Text>
      <Text selectable>{`“${appeal}”`}</Text>
      {isMine ? <Text color="muted">{t.mine}</Text> : null}
      <TextField
        multiline
        label={t.answer}
        value={text}
        maxLength={500}
        testID="appeal-answer"
        onChangeText={setText}
      />
      <View style={styles.actions}>
        <Button
          size="sm"
          variant="primary"
          label={t.accept}
          disabled={isPending}
          testID="appeal-accept"
          onPress={() => answer(true)}
        />
        <Button
          size="sm"
          label={t.refuse}
          disabled={isPending}
          testID="appeal-refuse"
          onPress={() => answer(false)}
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
