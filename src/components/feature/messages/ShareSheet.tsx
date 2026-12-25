import { Link2, Share2 } from 'lucide-react-native';
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { Avatar, Button, Skeleton, Text, useSheet, useToast } from '@/components/ui';
import { useNetwork, useSendMessage, useThreads, useThreadWith } from '@/hooks/queries';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { share } from '@/lib/share';
import { space } from '@/theme';
import type { Message } from '@/types/models';

import { LoadError } from '../LoadError';

const t = copy.share;
const isWeb = Platform.OS === 'web';

interface Shareable {
  attachment: NonNullable<Message['attachment']>;
  /** What goes with the link outside the app. */
  text: string;
  path: string;
}

/** Opens the sheet that sends something to a conversation, or its link anywhere else. */
export function useShareSheet() {
  const { openSheet } = useSheet();
  return (shareable: Shareable) => openSheet(<ShareSheet {...shareable} />, { title: t.title });
}

function ShareSheet({ attachment, text, path }: Shareable) {
  const { closeSheet } = useSheet();
  const { showToast } = useToast();
  const talks = useThreads();
  const people = useNetwork();
  const threads = talks.data;
  const network = people.data;
  const { mutateAsync: threadWith } = useThreadWith();
  const { mutateAsync: send } = useSendMessage();
  const [status, setStatus] = useState<Record<string, 'sending' | 'sent' | undefined>>({});
  const failed = (error: unknown) => showToast(errorText(error), 'error');

  const shareLink = () =>
    share(text, path).then(({ copied }) => {
      if (copied) closeSheet(() => showToast(copy.post.copied));
    }, failed);

  // Conversations first, then the rest of the network. Sending does not change the order.
  const [order, setOrder] = useState<Target[] | null>(null);
  if (!order && threads && network) {
    // An account that was erased leaves the conversation with nobody to send to.
    const open = threads.filter((c) => c.communityId || c.members.length > 0);
    const talking = new Set(open.filter((c) => !c.communityId).map((c) => c.members[0].id));
    setOrder([
      ...open.map(({ id, title, communityId, members }) => ({
        id: communityId ?? members[0].id,
        name: title,
        threadId: id,
      })),
      ...network.filter(({ id }) => !talking.has(id)).map(({ id, name }) => ({ id, name })),
    ]);
  }

  const sendTo = async ({ id, threadId }: Target) => {
    setStatus((now) => ({ ...now, [id]: 'sending' }));
    try {
      await send({ threadId: threadId ?? (await threadWith(id)), text: '', attachment });
      setStatus((now) => ({ ...now, [id]: 'sent' }));
    } catch (error) {
      setStatus((now) => ({ ...now, [id]: undefined }));
      failed(error);
    }
  };

  return (
    <View style={styles.root}>
      <Button
        full
        variant="secondary"
        icon={isWeb ? Link2 : Share2}
        label={isWeb ? t.link : t.outside}
        testID="share-link"
        onPress={() => void shareLink()}
      />
      <Text variant="headline">{t.to}</Text>
      {order ? (
        order.length === 0 ? (
          <Text color="muted">{t.nobody}</Text>
        ) : (
          order.map((target) => {
            const isSent = status[target.id] === 'sent';
            return (
              <View key={target.id} style={styles.row}>
                <Avatar id={target.id} name={target.name} />
                <Text variant="headline" numberOfLines={1} style={styles.name}>
                  {target.name}
                </Text>
                <Button
                  size="sm"
                  variant={isSent ? 'secondary' : 'secondary'}
                  disabled={isSent}
                  loading={status[target.id] === 'sending'}
                  label={isSent ? t.sent : t.send}
                  accessibilityLabel={isSent ? `${t.sent}: ${target.name}` : t.sendTo(target.name)}
                  testID={`send-${target.id}`}
                  onPress={() => void sendTo(target)}
                />
              </View>
            );
          })
        )
      ) : talks.isError || people.isError ? (
        <LoadError
          onRetry={() => {
            void talks.refetch();
            void people.refetch();
          }}
        />
      ) : (
        [1, 2, 3, 4].map((i) => <Skeleton key={i} height={44} />)
      )}
    </View>
  );
}

interface Target {
  /** Person or community. */
  id: string;
  name: string;
  threadId?: string;
}

const styles = StyleSheet.create({
  root: { gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44 },
  name: { flex: 1 },
});
