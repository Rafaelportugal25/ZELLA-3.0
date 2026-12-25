import { useLocalSearchParams } from 'expo-router';
import { Medal } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { Goal, Leaders } from '@/components/feature/challenge/ChallengeCards';
import { CommunityLine, kindText } from '@/components/feature/community/CommunityCards';
import { useConfirm } from '@/components/feature/create/use-leave-guard';
import { usePublish } from '@/components/feature/create/use-publish';
import { Section } from '@/components/feature/event/EventDetails';
import { LoadError } from '@/components/feature/LoadError';
import {
  Button,
  Card,
  Confetti,
  EmptyState,
  ProgressBar,
  Screen,
  Skeleton,
  Text,
  useToast,
} from '@/components/ui';
import { useChallenge, useIsPro, useJoinChallenge, useMe, usePublishPost } from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { useGoBack } from '@/hooks/use-go-back';
import {
  amountNumber,
  amountText,
  deadlineText,
  paceText,
  percentText,
  periodText,
  unitText,
} from '@/lib/communities';
import { useDuePaywall } from '@/hooks/use-paywall';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { XP } from '@/lib/scoring';
import { isServiceError, type ChallengeView } from '@/services';
import { radius, space, useTheme } from '@/theme';
import type { User } from '@/types/models';

const t = copy.challenge;
const TRIGGERS = ['challenge_done'] as const;

export default function ChallengeScreen() {
  const router = useAppRouter();
  const goBack = useGoBack('/communities');
  const { id, done } = useLocalSearchParams<{ id: string; done?: string }>();
  const me = useMe();
  const challenge = useChallenge(id);
  /** The achievement opens by itself when the goal is reached, and again from the button. */
  const [celebrating, setCelebrating] = useState(done === '1');
  // Never over the celebration itself: only after the person closes it.
  useDuePaywall(TRIGGERS, !celebrating && challenge.data?.isDone === true);
  if (challenge.data && me.data) {
    return celebrating && challenge.data.isDone ? (
      <Achievement challenge={challenge.data} onClose={() => setCelebrating(false)} />
    ) : (
      <Challenge challenge={challenge.data} me={me.data} onCelebrate={() => setCelebrating(true)} />
    );
  }
  return (
    <Screen name="challenge" header={{ title: t.title, onBack: goBack }} contentStyle={styles.page}>
      {isServiceError(challenge.error, 'not_found') ? (
        <EmptyState
          {...t.notFound}
          cta={{
            label: copy.community.toList,
            onPress: () => router.navigate('/communities'),
          }}
        />
      ) : challenge.isError || me.isError ? (
        <LoadError
          onRetry={() => {
            void me.refetch();
            void challenge.refetch();
          }}
        />
      ) : (
        <>
          <Skeleton height={190} round={radius.xl} />
          <Skeleton height={150} round={radius.lg} />
          <Skeleton height={300} round={radius.lg} />
        </>
      )}
    </Screen>
  );
}

function Challenge({
  challenge,
  me,
  onCelebrate,
}: {
  challenge: ChallengeView;
  me: User;
  onCelebrate: () => void;
}) {
  const goBack = useGoBack('/communities');
  const { colors } = useTheme();
  const confirm = useConfirm();
  const { showToast } = useToast();
  const { mutateAsync: join } = useJoinChallenge();
  const { id, title, description, community, joined, goal, unit, myProgress, isDone, isOver } =
    challenge;

  const askToLeave = () =>
    confirm({
      title: t.leaveTitle,
      text: t.leaveText,
      action: t.leave,
      cancel: t.stay,
      onConfirm: () => {
        join({ id, on: false }).then(
          () => showToast(t.left),
          (error: unknown) => showToast(errorText(error), 'error'),
        );
      },
    });

  return (
    <Screen
      name="challenge"
      header={{ title: t.title, onBack: goBack }}
      contentStyle={styles.page}
      footer={<Footer challenge={challenge} me={me} onCelebrate={onCelebrate} />}
    >
      <Card hero variant="raised" style={styles.hero}>
        <Text variant="callout" color="muted">
          {isOver ? periodText(challenge) : `${periodText(challenge)} · ${deadlineText(challenge)}`}
        </Text>
        <Text variant="title" accessibilityRole="header" testID="challenge-name">
          {title}
        </Text>
        {joined ? (
          <>
            <View
              accessible
              accessibilityLabel={t.progress(amountNumber(myProgress), amountText(goal, unit))}
              testID="challenge-progress"
              style={styles.amount}
            >
              <Text variant="metricXl" style={styles.percent}>
                {percentText(myProgress, goal).replace('%', '')}
                <Text variant="metricXl" color="subtle" style={styles.percent}>
                  %
                </Text>
              </Text>
              <View style={[styles.pill, { backgroundColor: colors.track }]}>
                <Text variant="mono">
                  {amountNumber(myProgress)} / {amountNumber(goal)} {unitText(goal, unit)}
                </Text>
              </View>
            </View>
            <ProgressBar value={Math.min(1, myProgress / goal)} label={t.mine} />
            <Text color={isDone ? 'blueText' : 'ink'}>{paceText(challenge)}</Text>
          </>
        ) : null}
        {description ? <Text color="muted">{description}</Text> : null}
      </Card>
      <Goal
        title={t.ours}
        value={challenge.communityProgress}
        goal={challenge.communityGoal}
        challenge={challenge}
        testID="community-goal"
      />
      <CommunityLine community={community} text={kindText(community)} />
      <Section title={t.ranking}>
        <Leaders
          meId={me.id}
          rows={challenge.ranking.map(({ user, value }) => ({
            user,
            value: amountNumber(value),
            unit: unitText(value, unit),
          }))}
        />
      </Section>
      {joined && !isOver && !isDone ? (
        <Button variant="ghost" label={t.leave} testID="challenge-leave" onPress={askToLeave} />
      ) : null}
    </Screen>
  );
}

function Footer({
  challenge,
  me,
  onCelebrate,
}: {
  challenge: ChallengeView;
  me: User;
  onCelebrate: () => void;
}) {
  const router = useAppRouter();
  const { showToast } = useToast();
  const { mutateAsync: join, isPending } = useJoinChallenge();
  const { id, community, joined, isDone, isOver } = challenge;
  if (isDone) {
    return (
      <Button
        variant="primary"
        full
        size="lg"
        label={t.celebrate}
        testID="challenge-celebrate"
        onPress={onCelebrate}
      />
    );
  }
  if (isOver) {
    return (
      <Text variant="headline" color="muted" align="center">
        {t.over}
      </Text>
    );
  }
  if (joined) {
    return (
      <Button
        variant="primary"
        full
        size="lg"
        label={t.register}
        testID="challenge-register"
        onPress={() => router.push('/activity/new')}
      />
    );
  }
  const isMember = community.memberIds.includes(me.id);
  const isClosed = community.isPrivate && !isMember;
  const enter = () =>
    join({ id, on: true }).then(
      ({ completed }) => {
        haptic.success();
        if (completed) onCelebrate();
        else showToast(t.joinedToast);
      },
      (error: unknown) => showToast(errorText(error), 'error'),
    );
  return (
    <View style={styles.footer}>
      {isMember ? null : (
        <Text variant="callout" color="muted" align="center">
          {isClosed ? t.joinPrivate : t.joinNote(community.name)}
        </Text>
      )}
      <Button
        variant="primary"
        full
        size="lg"
        label={isClosed ? t.toCommunity : t.join}
        loading={isPending}
        testID="challenge-join"
        onPress={() => (isClosed ? router.push(`/community/${community.id}`) : void enter())}
      />
    </View>
  );
}

function Achievement({ challenge, onClose }: { challenge: ChallengeView; onClose: () => void }) {
  const router = useAppRouter();
  const { colors } = useTheme();
  const publish = usePublish();
  const { mutateAsync: save, isPending } = usePublishPost();
  const isPro = useIsPro();
  const { title, sport, unit, myProgress } = challenge;
  useEffect(() => haptic.success(), []);
  return (
    <Screen
      name="challenge"
      header={{ onBack: onClose }}
      contentStyle={styles.achievement}
      footer={
        <View style={styles.footer}>
          {challenge.isShared ? null : (
            <Button
              variant="primary"
              full
              size="lg"
              label={t.publish}
              loading={isPending}
              testID="challenge-publish"
              onPress={() =>
                void publish(
                  () =>
                    save({
                      type: 'achievement',
                      sport,
                      title: t.achievement(title),
                      challengeId: challenge.id,
                    }),
                  t.published,
                )
              }
            />
          )}
          <Button full variant="ghost" label={t.back} testID="challenge-back" onPress={onClose} />
        </View>
      }
    >
      <View style={styles.success} testID="challenge-success">
        <View>
          <Animated.View
            entering={ZoomIn.springify().damping(12)}
            style={[styles.badge, { backgroundColor: colors.blue }]}
          >
            <Medal size={60} color={colors.onBlue} strokeWidth={1.75} />
          </Animated.View>
          <Confetti />
        </View>
        <Text variant="title" align="center">
          {t.success}
        </Text>
        <Text color="muted" align="center">
          {title}
        </Text>
        <Text variant="metricXl">{amountText(myProgress, unit)}</Text>
        <Text variant="metricSm" color="blueText">
          {t.xp(XP.challenge)}
        </Text>
      </View>
      {isPro ? null : (
        <Card style={styles.pro} testID="challenge-pro">
          <Text variant="headline">{t.pro.title}</Text>
          <Text color="muted">{t.pro.text}</Text>
          <Button
            size="sm"
            variant="secondary"
            label={t.pro.cta}
            testID="challenge-pro-cta"
            style={styles.proButton}
            onPress={() => router.push({ pathname: '/pro', params: { from: 'challenge_done' } })}
          />
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { gap: space.lg },
  hero: { gap: space.sm },
  amount: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: space.sm,
    paddingTop: space.md,
  },
  percent: { fontSize: 88, lineHeight: 88 },
  pill: {
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.pill,
    marginBottom: space.md,
  },
  footer: { gap: space.sm },
  achievement: { gap: space.xxl, justifyContent: 'center' },
  success: { alignItems: 'center', gap: space.md },
  badge: {
    width: 120,
    height: 120,
    borderRadius: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pro: { gap: space.sm },
  proButton: { alignSelf: 'flex-start', marginTop: space.xs },
});
