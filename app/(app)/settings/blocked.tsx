import { StyleSheet, View } from 'react-native';

import { LoadError } from '@/components/feature/LoadError';
import { Avatar, Button, Screen, Skeleton, Text, useToast } from '@/components/ui';
import { useBlocked, useUnblock } from '@/hooks/queries';
import { useGoBack } from '@/hooks/use-go-back';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { space } from '@/theme';

const t = copy.blocked;

export default function BlockedScreen() {
  const goBack = useGoBack('/settings');
  const { showToast } = useToast();
  const people = useBlocked();
  const { mutate: unblock, isPending, variables } = useUnblock();
  return (
    <Screen name="blocked" header={{ title: t.title, onBack: goBack }} contentStyle={styles.page}>
      <Text color="muted">{t.text}</Text>
      {people.isError ? (
        <LoadError onRetry={() => people.refetch()} />
      ) : !people.data ? (
        [1, 2, 3].map((i) => <Skeleton key={i} height={44} />)
      ) : people.data.length === 0 ? (
        <Text>{t.empty}</Text>
      ) : (
        people.data.map(({ id, name }) => (
          <View key={id} style={styles.person}>
            <Avatar id={id} name={name} />
            <Text variant="headline" numberOfLines={1} style={styles.name}>
              {name}
            </Text>
            <Button
              size="sm"
              label={t.unblock}
              accessibilityLabel={t.unblockName(name)}
              loading={isPending && variables === id}
              testID={`unblock-${id}`}
              onPress={() =>
                unblock(id, {
                  onSuccess: () => showToast(t.unblocked(name.split(' ')[0])),
                  onError: (error) => showToast(errorText(error), 'error'),
                })
              }
            />
          </View>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { gap: space.xl },
  person: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  name: { flex: 1 },
});
