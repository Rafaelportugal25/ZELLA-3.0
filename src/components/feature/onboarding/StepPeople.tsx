import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import {
  Avatar,
  Button,
  Card,
  Confetti,
  Logo,
  Screen,
  Skeleton,
  Text,
  useToast,
} from '@/components/ui';
import { sports } from '@/data/sports';
import { useCommunities, useFollow, useMe, useSetMember, useSuggestions } from '@/hooks/queries';
import { useCompleteOnboarding, useEnter } from '@/hooks/use-auth';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { formatNumber } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { radius, space } from '@/theme';

import { LoadError } from '../LoadError';
import { StepLayout } from './StepLayout';

const t = copy.onboarding.people;
const PEOPLE = 6;
const COMMUNITIES = 3;
const CELEBRATION_MS = 1900;

export function StepPeople() {
  const me = useMe().data;
  const { showToast } = useToast();
  const complete = useCompleteOnboarding();
  const [done, setDone] = useState<string | null>(null);

  if (done !== null) return <Celebration name={done} />;
  return (
    <StepLayout
      step={6}
      title={t.title}
      text={t.text}
      nextLabel={t.cta}
      canContinue={Boolean(me)}
      onNext={() =>
        complete.mutate(undefined, {
          onSuccess: () => setDone(me?.name.split(' ')[0] ?? ''),
          onError: (error: unknown) => showToast(errorText(error), 'error'),
        })
      }
    >
      <People />
      <Communities />
    </StepLayout>
  );
}

function People() {
  const suggestions = useSuggestions();
  const { mutate: follow } = useFollow();
  return (
    <Section title={t.peopleSection}>
      {suggestions.isError ? (
        <LoadError onRetry={() => suggestions.refetch()} />
      ) : !suggestions.data ? (
        <Loading rows={PEOPLE} />
      ) : (
        suggestions.data
          .slice(0, PEOPLE)
          .map((user) => (
            <Row
              key={user.id}
              id={user.id}
              name={user.name}
              text={`${sports[user.sports[0]].name} · ${user.neighborhood}`}
              on={user.isFollowing}
              labels={[t.follow, t.following]}
              onToggle={() => follow({ id: user.id, on: !user.isFollowing })}
            />
          ))
      )}
    </Section>
  );
}

function Communities() {
  const me = useMe().data;
  const communities = useCommunities(me ? { city: me.city } : {});
  const { mutate: setMember } = useSetMember();

  const nearby = me
    ? communities.data
        // Private ones need an approval; the person's own have no "join".
        ?.filter((c) => !c.isPrivate && c.role !== 'founder')
        .map((c) => ({ community: c, fit: c.sports.filter((s) => me.sports.includes(s)).length }))
        .sort((a, b) => b.fit - a.fit)
        .slice(0, COMMUNITIES)
    : undefined;

  return (
    <Section title={t.communitiesSection}>
      {communities.isError ? (
        <LoadError onRetry={() => communities.refetch()} />
      ) : !nearby ? (
        <Loading rows={COMMUNITIES} />
      ) : (
        nearby.map(({ community }) => (
          <Row
            key={community.id}
            id={community.id}
            name={community.name}
            text={`${community.neighborhood} · ${t.members(formatNumber(community.memberCount))}`}
            on={community.role !== null}
            labels={[t.join, t.joined]}
            onToggle={() => setMember({ id: community.id, on: community.role === null })}
          />
        ))
      )}
    </Section>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text variant="label" color="subtle">
        {title}
      </Text>
      {children}
    </View>
  );
}

const Loading = ({ rows }: { rows: number }) =>
  Array.from({ length: rows }, (_, i) => <Skeleton key={i} height={70} round={radius.lg} />);

interface RowProps {
  id: string;
  name: string;
  text: string;
  on: boolean;
  labels: [off: string, on: string];
  onToggle: () => void;
}

function Row({ id, name, text, on, labels, onToggle }: RowProps) {
  return (
    <Card style={styles.row}>
      <Avatar id={id} name={name} />
      <View style={styles.text}>
        <Text variant="headline" numberOfLines={1}>
          {name}
        </Text>
        <Text variant="callout" color="muted" numberOfLines={1}>
          {text}
        </Text>
      </View>
      <Button
        size="sm"
        variant="secondary"
        label={labels[on ? 1 : 0]}
        style={styles.button}
        testID={`toggle-${id}`}
        onPress={onToggle}
      />
    </Card>
  );
}

function Celebration({ name }: { name: string }) {
  const enter = useEnter();
  useEffect(() => {
    haptic.success();
    const timer = setTimeout(() => enter('/home'), CELEBRATION_MS);
    return () => clearTimeout(timer);
    // Runs once: the router object changes while the screen leaves.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Screen name="onboarding" scroll={false} contentStyle={styles.done}>
      <Confetti />
      <Animated.View entering={FadeIn.duration(300)} style={styles.doneText} testID="celebration">
        <Logo size={72} />
        <Text variant="display" align="center">
          {copy.onboarding.done.title(name)}
        </Text>
        <Text color="muted">{copy.onboarding.done.text}</Text>
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  text: { flex: 1, gap: 2 },
  button: { alignSelf: 'center' },
  done: { alignItems: 'center', justifyContent: 'center' },
  doneText: { alignItems: 'center', gap: space.md },
});
