import { Search, SquarePen } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { LoadError } from '@/components/feature/LoadError';
import { NewMessage } from '@/components/feature/messages/NewMessage';
import { previewOf } from '@/components/feature/messages/preview';
import {
  Avatar,
  EmptyState,
  IconButton,
  PressableScale,
  Screen,
  Skeleton,
  Text,
  TextField,
  useSheet,
} from '@/components/ui';
import { useMe, useThreads } from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { useGoBack } from '@/hooks/use-go-back';
import { copy } from '@/lib/copy';
import { shortWhen } from '@/lib/dates';
import { matches } from '@/lib/people';
import type { ThreadView } from '@/services';
import { useTyping } from '@/store/typing';
import { fonts, space, useTheme } from '@/theme';
import type { User } from '@/types/models';

const t = copy.messages;

export default function MessagesScreen() {
  const router = useAppRouter();
  const goBack = useGoBack();
  const { openSheet } = useSheet();
  const me = useMe();
  const threads = useThreads();
  const [search, setSearch] = useState('');
  const write = () => openSheet(<NewMessage />, { title: t.new });
  const found = threads.data?.filter(
    ({ title, members }) =>
      matches(title, search) || members.some((member) => matches(member.name, search)),
  );

  return (
    <Screen
      name="messages"
      header={{
        title: t.title,
        onBack: goBack,
        actions: <IconButton icon={SquarePen} label={t.new} testID="new-message" onPress={write} />,
      }}
      contentStyle={styles.page}
    >
      {me.data && threads.data && found ? (
        threads.data.length === 0 ? (
          <EmptyState
            title={t.empty.title}
            text={t.empty.text}
            cta={{ label: t.empty.cta, onPress: () => router.push('/people') }}
          />
        ) : (
          <>
            <TextField
              hideLabel
              icon={Search}
              label={t.search}
              placeholder={t.search}
              value={search}
              autoCorrect={false}
              testID="inbox-search"
              onChangeText={setSearch}
            />
            {found.length === 0 ? (
              <EmptyState {...t.none} cta={{ label: t.new, onPress: write }} />
            ) : (
              <View>
                {found.map((thread) => (
                  <Row key={thread.id} thread={thread} me={me.data} />
                ))}
              </View>
            )}
          </>
        )
      ) : me.isError || threads.isError ? (
        <LoadError
          onRetry={() => {
            void me.refetch();
            void threads.refetch();
          }}
        />
      ) : (
        [1, 2, 3, 4, 5, 6].map((i) => <Skeleton key={i} height={56} />)
      )}
    </Screen>
  );
}

function Row({ thread, me }: { thread: ThreadView; me: User }) {
  const router = useAppRouter();
  const { colors } = useTheme();
  const isTyping = useTyping((s) => s[thread.id] !== undefined);
  const { unread, lastMessage, title } = thread;
  const isNew = unread > 0;
  const preview = isTyping ? t.typing : thread.isRequest ? t.request.label : previewOf(thread, me);
  const when = shortWhen(lastMessage.createdAt);
  return (
    <PressableScale
      onPress={() => router.push(`/messages/${thread.id}`)}
      accessibilityLabel={[title, preview, when, isNew ? t.unread(unread) : null]
        .filter(Boolean)
        .join('. ')}
      testID={`thread-${thread.id}`}
      style={[styles.row, { borderBottomColor: colors.line }]}
    >
      <Avatar id={thread.communityId ?? thread.members[0]?.id ?? thread.id} name={title} />
      <View style={styles.text}>
        <View style={styles.line}>
          <Text variant="headline" numberOfLines={1} style={styles.flex}>
            {title}
          </Text>
          <Text variant="callout" color={isNew ? 'ink' : 'muted'}>
            {when}
          </Text>
        </View>
        <View style={styles.line}>
          <Text
            variant="callout"
            color={isTyping ? 'blueText' : isNew ? 'ink' : 'muted'}
            numberOfLines={1}
            style={[styles.flex, isNew ? styles.bold : null]}
          >
            {preview}
          </Text>
          {isNew ? (
            <View
              testID="unread-dot"
              style={[styles.dot, { backgroundColor: colors.blue, borderColor: colors.onBlue }]}
            />
          ) : null}
        </View>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  page: { gap: space.lg },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
    borderBottomWidth: 1,
  },
  flex: { flex: 1 },
  text: { flex: 1, gap: 3 },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  bold: { fontFamily: fonts.semibold },
  dot: { width: 12, height: 12, borderRadius: 6, borderWidth: 1 },
});
