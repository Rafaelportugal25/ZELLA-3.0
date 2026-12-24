import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOutLeft, LinearTransition } from 'react-native-reanimated';

import { Button, Card, EmptyState, Text, useToast } from '@/components/ui';
import { useAnswerRequest } from '@/hooks/queries';
import { copy } from '@/lib/copy';
import { haptic } from '@/lib/haptics';
import type { UserView } from '@/services';
import { space } from '@/theme';
import type { User } from '@/types/models';

import { Actions, PersonFacts, PersonLine } from './PersonCard';
import { usePeopleActions } from './use-people-actions';

const t = copy.people;

interface RequestsProps {
  requests: UserView[];
  me: User;
  onSuggestions: () => void;
}

/** People waiting for an answer. Those just accepted stay, with a way to say hello. */
export function Requests({ requests, me, onSuggestions }: RequestsProps) {
  const { showToast } = useToast();
  const { message } = usePeopleActions();
  const { mutateAsync: answer } = useAnswerRequest();
  /** Answers given on this screen. */
  const [answers, setAnswers] = useState<{ user: UserView; accepted: boolean }[]>([]);
  const answerOf = (id: string) => answers.find(({ user }) => user.id === id)?.accepted;

  const accepted = answers.filter((a) => a.accepted).map(({ user }) => user);
  const waiting = requests.filter(({ id }) => answerOf(id) === undefined);

  const reply = (user: UserView, accept: boolean) => {
    if (accept) haptic.success();
    setAnswers((now) => [...now, { user, accepted: accept }]);
    answer({ userId: user.id, accept }).then(
      () => showToast(accept ? t.accepted : t.declined),
      () => {
        setAnswers((now) => now.filter((a) => a.user.id !== user.id));
        showToast(copy.common.error, 'error');
      },
    );
  };

  if (accepted.length + waiting.length === 0) {
    const { title, text, cta } = t.noRequests;
    return <EmptyState title={title} text={text} cta={{ label: cta, onPress: onSuggestions }} />;
  }
  return (
    <View style={styles.list}>
      {[...accepted, ...waiting].map((user) => {
        const isAccepted = answerOf(user.id) === true;
        return (
          <Animated.View
            key={user.id}
            exiting={FadeOutLeft.duration(260)}
            layout={LinearTransition.duration(260)}
          >
            <Card style={styles.card} testID={`request-${user.id}`}>
              <PersonLine user={user} text={user.headline} />
              {isAccepted ? (
                <Animated.View entering={FadeIn.duration(260)} style={styles.card}>
                  <Text color="blueText">{t.nowConnected}</Text>
                  <Actions>
                    <Button
                      size="sm"
                      label={t.sendMessage}
                      accessibilityLabel={t.messageTo(user.name)}
                      testID={`message-${user.id}`}
                      onPress={() => message(user.id)}
                    />
                  </Actions>
                </Animated.View>
              ) : (
                <>
                  <PersonFacts user={user} me={me} />
                  <Actions>
                    <Button
                      size="sm"
                      label={t.accept}
                      accessibilityLabel={t.acceptName(user.name)}
                      testID={`accept-${user.id}`}
                      onPress={() => reply(user, true)}
                    />
                    <Button
                      size="sm"
                      variant="secondary"
                      label={t.decline}
                      accessibilityLabel={t.declineName(user.name)}
                      testID={`decline-${user.id}`}
                      onPress={() => reply(user, false)}
                    />
                  </Actions>
                </>
              )}
            </Card>
          </Animated.View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({ list: { gap: space.md }, card: { gap: space.md } });
