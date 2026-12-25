import { PenLine } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  Button,
  Card,
  EmptyState,
  Skeleton,
  Text,
  TextField,
  useSheet,
  useToast,
} from '@/components/ui';
import { useMe, useRecommend, useUser } from '@/hooks/queries';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { timeAgo } from '@/lib/dates';
import type { UserView } from '@/services';
import { radius, space } from '@/theme';
import type { Recommendation } from '@/types/models';

import { LoadError } from '../LoadError';
import { PersonLine } from '../people/PersonCard';

const t = copy.profile;
const MAX_TEXT = 240;

/** What people who trained together say. Connections can add theirs. */
export function Recommendations({ user }: { user: UserView }) {
  const { openSheet } = useSheet();
  const me = useMe().data;
  const mine = user.recommendations.find(({ authorId }) => authorId === me?.id);
  const firstName = user.name.split(' ')[0];
  const canWrite = !user.isMe && user.connection === 'connected';
  return (
    <View style={styles.root} testID="profile-recommendations">
      {user.recommendations.map((recommendation) => (
        <Item key={recommendation.id} recommendation={recommendation} />
      ))}
      {user.recommendations.length === 0 ? (
        <EmptyState
          title={t.noRecommendations.title}
          text={user.isMe ? t.noRecommendations.mine : t.noRecommendations.theirs}
        />
      ) : null}
      {canWrite ? (
        <Button
          full
          variant="secondary"
          icon={PenLine}
          label={mine ? t.recommendEdit : t.recommend}
          testID="recommend"
          onPress={() =>
            openSheet(<Write userId={user.id} current={mine?.text ?? ''} />, {
              title: t.recommendTitle(firstName),
            })
          }
        />
      ) : user.isMe ? null : (
        <Text variant="callout" color="muted" align="center">
          {t.recommendConnect}
        </Text>
      )}
    </View>
  );
}

function Item({ recommendation }: { recommendation: Recommendation }) {
  const { authorId, text, createdAt } = recommendation;
  const query = useUser(authorId);
  const author = query.data;
  if (query.isError) return <LoadError onRetry={() => query.refetch()} />;
  if (!author) return <Skeleton height={132} round={radius.lg} />;
  return (
    <Card style={styles.card}>
      <Text>{text}</Text>
      <PersonLine
        user={author}
        text={`${author.headline.split(' · ')[0]} · ${timeAgo(createdAt)}`}
      />
    </Card>
  );
}

function Write({ userId, current }: { userId: string; current: string }) {
  const { closeSheet } = useSheet();
  const { showToast } = useToast();
  const { mutateAsync: recommend, isPending } = useRecommend();
  const [text, setText] = useState(current);
  const send = (value: string, message: string) =>
    recommend({ userId, text: value }).then(
      () => closeSheet(() => showToast(message)),
      (error: unknown) => showToast(errorText(error), 'error'),
    );
  return (
    <View style={styles.sheet}>
      <TextField
        multiline
        label={t.recommendLabel}
        placeholder={t.recommendPlaceholder}
        value={text}
        maxLength={MAX_TEXT}
        testID="recommend-text"
        onChangeText={setText}
      />
      <Button
        variant="primary"
        full
        size="lg"
        label={t.recommendSend}
        disabled={text.trim().length === 0 || text.trim() === current}
        loading={isPending}
        testID="recommend-send"
        onPress={() => void send(text, t.recommended)}
      />
      {current ? (
        <Button
          full
          variant="ghost"
          label={t.recommendRemove}
          testID="recommend-remove"
          onPress={() => void send('', t.recommendRemoved)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: space.md },
  card: { gap: space.md },
  sheet: { gap: space.lg },
});
