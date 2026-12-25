import { MessageCircle, Search, UserMinus } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card, EmptyState, IconButton, Text, TextField, useToast } from '@/components/ui';
import { useDisconnect } from '@/hooks/queries';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { formatNumber } from '@/lib/format';
import { matches } from '@/lib/people';
import type { UserView } from '@/services';
import { space } from '@/theme';
import type { User } from '@/types/models';

import { useConfirm } from '../create/use-leave-guard';
import { PersonLine } from './PersonCard';
import { usePeopleActions } from './use-people-actions';

const t = copy.people;

interface NetworkProps {
  me: User;
  /** Whole network, and the part of it that passes the filters. */
  network: UserView[];
  shown: UserView[];
  onSuggestions: () => void;
  onClear: () => void;
}

export function Network({ me, network, shown, onSuggestions, onClear }: NetworkProps) {
  const confirm = useConfirm();
  const { showToast } = useToast();
  const { message } = usePeopleActions();
  const { mutateAsync: disconnect } = useDisconnect();
  const [search, setSearch] = useState('');

  if (network.length === 0) {
    const { title, text, cta } = t.noNetwork;
    return <EmptyState title={title} text={text} cta={{ label: cta, onPress: onSuggestions }} />;
  }
  const found = shown.filter((user) => matches(`${user.name} ${user.headline}`, search));
  const isWhole = found.length === network.length;
  const rest = me.connectionsCount - network.length;

  const askToDisconnect = (user: UserView) =>
    confirm({
      title: t.disconnectTitle(user.name.split(' ')[0]),
      text: t.disconnectText,
      action: t.disconnect,
      cancel: t.keep,
      onConfirm: () => {
        disconnect(user.id).then(
          () => showToast(t.disconnected),
          (error: unknown) => showToast(errorText(error), 'error'),
        );
      },
    });

  return (
    <View style={styles.list}>
      <TextField
        hideLabel
        icon={Search}
        label={t.searchNetwork}
        placeholder={t.searchNetwork}
        value={search}
        autoCorrect={false}
        testID="network-search"
        onChangeText={setSearch}
      />
      {isWhole ? (
        <Text variant="label" color="subtle" testID="network-count">
          {t.networkCount(formatNumber(me.connectionsCount), me.connectionsCount === 1)}
        </Text>
      ) : null}
      {found.length === 0 ? (
        <EmptyState
          {...t.none}
          cta={{
            label: t.clear,
            onPress: () => {
              setSearch('');
              onClear();
            },
          }}
        />
      ) : null}
      {found.map((user) => (
        <Card key={user.id} style={styles.row}>
          <PersonLine user={user} text={user.headline} />
          <IconButton
            icon={MessageCircle}
            label={t.messageTo(user.name)}
            testID={`message-${user.id}`}
            onPress={() => message(user.id)}
          />
          <IconButton
            icon={UserMinus}
            label={t.disconnectFrom(user.name)}
            testID={`disconnect-${user.id}`}
            onPress={() => askToDisconnect(user)}
          />
        </Card>
      ))}
      {isWhole && rest > 0 ? (
        <Text variant="callout" color="muted" align="center">
          {t.more(formatNumber(rest), rest === 1)}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.md },
});
