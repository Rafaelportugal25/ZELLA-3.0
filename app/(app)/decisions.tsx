import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { LoadError } from '@/components/feature/LoadError';
import {
  Button,
  Card,
  EmptyState,
  Screen,
  Skeleton,
  Text,
  TextField,
  useSheet,
  useToast,
} from '@/components/ui';
import { useAppeal, useDecisions } from '@/hooks/queries';
import { useGoBack } from '@/hooks/use-go-back';
import { copy } from '@/lib/copy';
import { formatDay, timeAgo } from '@/lib/dates';
import { errorText } from '@/lib/errors';
import type { Decision } from '@/services';
import { space } from '@/theme';

const t = copy.decisions;
const APPEAL_DAYS = 30;
const DAY_MS = 86_400_000;

/** What the moderation decided about this person, and the way to answer it. */
export default function DecisionsScreen() {
  const goBack = useGoBack('/settings');
  const decisions = useDecisions();
  return (
    <Screen
      name="decisions"
      header={{ title: t.title, onBack: goBack }}
      contentStyle={styles.page}
      onRefresh={() => void decisions.refetch()}
      refreshing={decisions.isRefetching}
    >
      {decisions.data ? (
        decisions.data.length === 0 ? (
          <EmptyState title={t.title} text={t.empty} />
        ) : (
          <>
            <Text color="muted">{t.text}</Text>
            {decisions.data.map((decision) => (
              <DecisionCard key={decision.id} decision={decision} />
            ))}
          </>
        )
      ) : decisions.isError ? (
        <LoadError onRetry={() => decisions.refetch()} />
      ) : (
        <Skeleton height={140} />
      )}
    </Screen>
  );
}

function DecisionCard({ decision }: { decision: Decision }) {
  const { openSheet } = useSheet();
  const { id, target, action, note, until, createdAt, appeal, answer, accepted } = decision;
  const [now] = useState(Date.now);
  const canAppeal =
    !appeal &&
    (action === 'remove' || action === 'warn' || action === 'suspend') &&
    now - Date.parse(createdAt) < APPEAL_DAYS * DAY_MS;
  return (
    <Card style={styles.card} testID="decision">
      <Text variant="headline">{t.actions[action](t.things[target])}</Text>
      {note ? <Text>{t.note(note)}</Text> : null}
      <Text variant="callout" color="muted">
        {[timeAgo(createdAt), until ? t.until(formatDay(until)) : null].filter(Boolean).join(' · ')}
      </Text>
      {appeal ? (
        <Text variant="callout" color="blueText">
          {accepted === undefined ? t.waiting : accepted ? t.accepted : t.refused}
        </Text>
      ) : null}
      {answer ? <Text>{answer}</Text> : null}
      {canAppeal ? (
        <Button
          size="sm"
          label={t.appeal}
          testID="decision-appeal"
          onPress={() => openSheet(<AppealForm id={id} />, { title: t.appealTitle })}
        />
      ) : null}
    </Card>
  );
}

function AppealForm({ id }: { id: string }) {
  const { closeSheet } = useSheet();
  const { showToast } = useToast();
  const { mutate: appeal, isPending } = useAppeal();
  const [text, setText] = useState('');
  return (
    <View style={styles.sheet}>
      <Text color="muted">{t.appealText}</Text>
      <TextField
        multiline
        label={t.appealField}
        value={text}
        maxLength={1000}
        testID="appeal-text"
        onChangeText={setText}
      />
      <Button
        full
        variant="primary"
        size="lg"
        label={t.send}
        loading={isPending}
        disabled={text.trim().length < 3}
        testID="appeal-send"
        onPress={() =>
          appeal(
            { id, text: text.trim() },
            {
              onSuccess: () => closeSheet(() => showToast(t.sent)),
              onError: (error) => showToast(errorText(error), 'error'),
            },
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: space.lg },
  card: { gap: space.sm, alignItems: 'flex-start' },
  sheet: { gap: space.lg },
});
