import { StyleSheet, View } from 'react-native';

import { PersonLine } from '@/components/feature/people/PersonCard';
import { Button, Card, Text, useToast } from '@/components/ui';
import { useAnswerMember, usePendingMembers } from '@/hooks/queries';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import type { CommunityView } from '@/services';
import { space } from '@/theme';

const t = copy.community.pending;

/** Who asked to join a private community. Only for who runs it. */
export function PendingMembers({ community }: { community: CommunityView }) {
  const { id, role, isPrivate } = community;
  const runs = role === 'founder' || role === 'moderator';
  const pending = usePendingMembers(id, runs && isPrivate).data;
  const { showToast } = useToast();
  const { mutate, isPending } = useAnswerMember();
  if (!pending?.length) return null;
  const answer = (person: string, accept: boolean) =>
    mutate(
      { id, person, accept },
      {
        onSuccess: () => showToast(accept ? t.accepted : t.refused),
        onError: (error) => showToast(errorText(error), 'error'),
      },
    );
  return (
    <View style={styles.list} testID="pending-members">
      <Text variant="headline" accessibilityRole="header">
        {t.title(pending.length)}
      </Text>
      {pending.map((user) => (
        <Card key={user.id} style={styles.card}>
          <PersonLine user={user} text={user.headline} />
          <View style={styles.actions}>
            <Button
              size="sm"
              variant="primary"
              label={t.accept}
              disabled={isPending}
              testID={`accept-${user.id}`}
              onPress={() => answer(user.id, true)}
            />
            <Button
              size="sm"
              variant="secondary"
              label={t.refuse}
              disabled={isPending}
              testID={`refuse-${user.id}`}
              onPress={() => answer(user.id, false)}
            />
          </View>
        </Card>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.md },
  card: { gap: space.md },
  actions: { flexDirection: 'row', gap: space.sm },
});
