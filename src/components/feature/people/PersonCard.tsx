import { Handshake } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  Avatar,
  Button,
  Card,
  PressableScale,
  ProBadge,
  Text,
  type ButtonVariant,
} from '@/components/ui';
import { sports } from '@/data/sports';
import { useAppRouter } from '@/hooks/use-app-router';
import { copy } from '@/lib/copy';
import { routineText } from '@/lib/people';
import type { UserView } from '@/services';
import { space, useTheme } from '@/theme';
import type { User } from '@/types/models';

import { usePeopleActions } from './use-people-actions';

const t = copy.people;

/** Picture, name and one line. Leads to the profile. */
export function PersonLine({ user, text }: { user: User; text: string }) {
  const router = useAppRouter();
  return (
    <PressableScale
      onPress={() => router.push(`/profile/${user.id}`)}
      accessibilityLabel={`${user.name}. ${text}`}
      testID={`person-${user.id}`}
      style={styles.line}
    >
      <Avatar id={user.id} name={user.name} />
      <View style={styles.text}>
        <View style={styles.name}>
          <Text variant="headline" numberOfLines={1} style={styles.shrink}>
            {user.name}
          </Text>
          {user.isPro ? <ProBadge /> : null}
        </View>
        <Text variant="callout" color="muted" numberOfLines={2}>
          {text}
        </Text>
      </View>
    </PressableScale>
  );
}

/** Sports, people in common, when and where somebody trains. */
export function PersonFacts({ user, me }: { user: UserView; me: User }) {
  return (
    <View style={styles.facts}>
      <Text variant="callout">{user.sports.map((id) => sports[id].name).join(' · ')}</Text>
      <Text variant="callout" color="muted">
        {routineText(me, user)}
      </Text>
      {user.mutualCount > 0 ? (
        <Text variant="callout" color="muted">
          {t.mutual(user.mutualCount)}
        </Text>
      ) : null}
    </View>
  );
}

interface ConnectButtonProps {
  user: UserView;
  variant?: ButtonVariant;
  full?: boolean;
}

/** Asks to connect. Once sent, takes the request back. */
export function ConnectButton({ user, variant = 'secondary', full }: ConnectButtonProps) {
  const { toggleConnect } = usePeopleActions();
  const sent = user.connection === 'sent';
  return (
    <Button
      size="sm"
      full={full}
      variant={sent ? 'secondary' : variant}
      label={sent ? t.sent : t.connect}
      accessibilityLabel={sent ? t.cancelRequest(user.name) : t.connectWith(user.name)}
      testID={`connect-${user.id}`}
      onPress={() => toggleConnect(user)}
    />
  );
}

export function FollowButton({ user }: { user: UserView }) {
  const { toggleFollow } = usePeopleActions();
  return (
    <Button
      size="sm"
      variant="secondary"
      label={user.isFollowing ? t.following : t.follow}
      accessibilityLabel={user.isFollowing ? t.unfollowName(user.name) : t.followName(user.name)}
      testID={`follow-${user.id}`}
      onPress={() => toggleFollow(user)}
    />
  );
}

export function PersonCard({ user, me }: { user: UserView; me: User }) {
  return (
    <Card style={styles.card}>
      <PersonLine user={user} text={user.headline} />
      <PersonFacts user={user} me={me} />
      <Actions>
        <ConnectButton user={user} />
        <FollowButton user={user} />
      </Actions>
    </Card>
  );
}

/** The suggestion in the spotlight: somebody to train with, and why. */
export function PartnerCard({ user, me, reason }: { user: UserView; me: User; reason: string }) {
  const { colors } = useTheme();
  return (
    <Card hero variant="raised" style={styles.card} testID="partner">
      <View style={styles.partner}>
        <Handshake size={18} color={colors.blueText} strokeWidth={2} />
        <Text variant="label" color="blueText">
          {t.partner}
        </Text>
      </View>
      <Text variant="headline" accessibilityRole="header">
        {reason}
      </Text>
      <PersonLine user={user} text={user.headline} />
      <PersonFacts user={user} me={me} />
      <Actions>
        <ConnectButton user={user} variant="primary" />
        <FollowButton user={user} />
      </Actions>
    </Card>
  );
}

export const Actions = ({ children }: { children: ReactNode }) => (
  <View style={styles.actions}>{children}</View>
);

const styles = StyleSheet.create({
  card: { gap: space.md },
  line: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44 },
  text: { flex: 1, gap: 2 },
  name: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  shrink: { flexShrink: 1 },
  facts: { gap: 2 },
  partner: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
