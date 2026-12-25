import { Search } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  Avatar,
  EmptyState,
  PressableScale,
  Skeleton,
  Text,
  TextField,
  useSheet,
  useToast,
} from '@/components/ui';
import { useNetwork, useThreadWith } from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { matches } from '@/lib/people';
import { space } from '@/theme';

import { LoadError } from '../LoadError';

const t = copy.messages;

/** Sheet to choose who to write to. */
export function NewMessage() {
  const router = useAppRouter();
  const { closeSheet } = useSheet();
  const { showToast } = useToast();
  const network = useNetwork();
  const { mutateAsync: threadWith } = useThreadWith();
  const [search, setSearch] = useState('');

  if (network.isError) return <LoadError onRetry={() => network.refetch()} />;
  if (!network.data) {
    return (
      <View style={styles.list}>
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} height={44} />
        ))}
      </View>
    );
  }
  if (network.data.length === 0) {
    const { title, text, cta } = copy.people.noNetwork;
    return (
      <EmptyState
        title={title}
        text={text}
        cta={{ label: cta, onPress: () => closeSheet(() => router.push('/people')) }}
      />
    );
  }
  const open = (userId: string) =>
    threadWith(userId).then(
      (id) => closeSheet(() => router.push(`/messages/${id}`)),
      (error: unknown) => showToast(errorText(error), 'error'),
    );
  const found = network.data.filter((user) => matches(user.name, search));
  return (
    <View style={styles.list}>
      <TextField
        hideLabel
        icon={Search}
        label={t.newSearch}
        placeholder={t.newSearch}
        value={search}
        autoCorrect={false}
        testID="new-search"
        onChangeText={setSearch}
      />
      {found.length === 0 ? (
        <Text color="muted" align="center">
          {copy.people.none.title}
        </Text>
      ) : null}
      {found.map((user) => (
        <PressableScale
          key={user.id}
          onPress={() => void open(user.id)}
          accessibilityLabel={copy.people.messageTo(user.name)}
          testID={`to-${user.id}`}
          style={styles.row}
        >
          <Avatar id={user.id} name={user.name} />
          <View style={styles.text}>
            <Text variant="headline">{user.name}</Text>
            <Text variant="callout" color="muted" numberOfLines={1}>
              {user.headline}
            </Text>
          </View>
        </PressableScale>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44 },
  text: { flex: 1 },
});
