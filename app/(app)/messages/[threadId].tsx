import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { LoadMore } from '@/components/feature/LoadMore';
import { RequestCard } from '@/components/feature/messages/RequestCard';
import { SafetyButton } from '@/components/feature/safety/SafetyButton';
import { LoadError } from '@/components/feature/LoadError';
import { AttachSheet } from '@/components/feature/messages/AttachSheet';
import { Messages } from '@/components/feature/messages/Bubbles';
import {
  Avatar,
  EmptyState,
  IconButton,
  PressableScale,
  Screen,
  SendField,
  Skeleton,
  Text,
  useSheet,
  useToast,
} from '@/components/ui';
import {
  useMarkThreadRead,
  useMessages,
  useSendMessage,
  useTellTyping,
  useThread,
} from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { useFollowEnd } from '@/hooks/use-follow-end';
import { useGoBack } from '@/hooks/use-go-back';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { isServiceError, type ThreadInfo } from '@/services';
import { useTyping } from '@/store/typing';
import { space } from '@/theme';
import type { Message, User } from '@/types/models';

const t = copy.messages;

export default function ThreadScreen() {
  const router = useAppRouter();
  const goBack = useGoBack('/messages');
  const { threadId } = useLocalSearchParams<{ threadId: string }>();
  const thread = useThread(threadId);
  const messages = useMessages(threadId);
  const typingId = useTyping((s) => s[threadId]);
  const { scroller, follow } = useFollowEnd(`${messages.data?.at(-1)?.id}:${typingId}`);
  const typing = thread.data?.members.find(({ id }) => id === typingId);

  const { mutate: markRead } = useMarkThreadRead();
  const unread = thread.data?.unread ?? 0;
  // Only while the conversation is on top: an answer that arrives behind another screen stays new.
  useFocusEffect(
    useCallback(() => {
      if (unread > 0) markRead(threadId);
    }, [markRead, threadId, unread]),
  );

  const missing = isServiceError(thread.error, 'not_found');
  /** Nobody is left when the other account was erased. */
  const person = thread.data?.members[0];

  return (
    <Screen
      name="thread"
      header={{
        title: thread.data ? undefined : t.title,
        center: thread.data ? <Who thread={thread.data} typing={typing} /> : undefined,
        onBack: goBack,
        actions:
          thread.data && !thread.data.communityId && person ? (
            <SafetyButton target="profile" id={person.id} person={person} onBlocked={goBack} />
          ) : undefined,
      }}
      scrollRef={scroller}
      onContentSizeChange={messages.data ? follow : undefined}
      contentStyle={messages.data ? styles.page : styles.loading}
      footer={
        !thread.data || !messages.data ? undefined : thread.data.isRequest ? (
          <RequestCard thread={thread.data} onRefused={goBack} />
        ) : !person ? (
          <Text color="muted" align="center">
            {t.readOnly}
          </Text>
        ) : (
          <Composer threadId={threadId} />
        )
      }
    >
      {thread.data && messages.data ? (
        messages.data.length === 0 ? (
          <Text color="muted" align="center" style={styles.empty}>
            {t.start(thread.data.title.split(' ')[0])}
          </Text>
        ) : (
          <>
            <LoadMore list={messages} label={t.earlier} />
            <Messages
              messages={messages.data}
              isGroup={thread.data.communityId !== undefined}
              typing={typing}
            />
          </>
        )
      ) : missing ? (
        <EmptyState
          {...t.notFound}
          cta={{ label: t.toInbox, onPress: () => router.dismissTo('/messages') }}
        />
      ) : thread.isError || messages.isError ? (
        <LoadError
          onRetry={() => {
            void thread.refetch();
            void messages.refetch();
          }}
        />
      ) : (
        <>
          <Skeleton height={44} width="60%" />
          <View style={styles.right}>
            <Skeleton height={64} width="70%" />
          </View>
          <Skeleton height={44} width="50%" />
        </>
      )}
    </Screen>
  );
}

/** Title of the conversation. Leads to the person or to the community. */
function Who({ thread, typing }: { thread: ThreadInfo; typing: User | undefined }) {
  const router = useAppRouter();
  const { communityId, members, title } = thread;
  const person = members[0] as User | undefined;
  const names = members.map(({ name }) => name.split(' ')[0]).join(', ');
  const line = typing
    ? communityId
      ? t.typingName(typing.name.split(' ')[0])
      : t.typing
    : communityId
      ? t.members(names)
      : person?.headline;
  const href = communityId
    ? (`/community/${communityId}` as const)
    : person && (`/profile/${person.id}` as const);
  return (
    <PressableScale
      disabled={!href}
      onPress={() => href && router.push(href)}
      accessibilityLabel={[title, line].filter(Boolean).join('. ')}
      testID="thread-who"
      style={styles.who}
    >
      <Avatar id={communityId ?? person?.id ?? thread.id} name={title} />
      <View style={styles.flex}>
        <Text variant="headline" numberOfLines={1}>
          {title}
        </Text>
        <Text variant="callout" color={typing ? 'blueText' : 'muted'} numberOfLines={1}>
          {line}
        </Text>
      </View>
    </PressableScale>
  );
}

function Composer({ threadId }: { threadId: string }) {
  const { openSheet } = useSheet();
  const { showToast } = useToast();
  const { mutateAsync: send } = useSendMessage();
  const [text, setText] = useState('');
  const ready = text.trim().length > 0;
  const tellTyping = useTellTyping();

  const failed = (error: unknown) => showToast(errorText(error), 'error');
  const sendText = () => {
    if (!ready) return;
    setText('');
    send({ threadId, text }).catch((error: unknown) => {
      // Nothing typed is lost.
      setText((now) => now || text);
      failed(error);
    });
  };
  const attach = (attachment: NonNullable<Message['attachment']>) => {
    send({ threadId, text: '', attachment }).catch(failed);
  };
  return (
    <View style={styles.composer}>
      <IconButton
        icon={Plus}
        label={t.attach}
        testID="attach"
        onPress={() => openSheet(<AttachSheet onPick={attach} />, { title: t.attach })}
      />
      <SendField
        value={text}
        onChangeText={(next) => {
          setText(next);
          if (next) tellTyping(threadId);
        }}
        onSend={sendText}
        ready={ready}
        placeholder={t.placeholder}
        sendLabel={t.send}
        testID="message"
        style={styles.flex}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { justifyContent: 'flex-end' },
  loading: { gap: space.lg },
  right: { alignItems: 'flex-end' },
  empty: { paddingVertical: space.xxxl },
  who: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  composer: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
