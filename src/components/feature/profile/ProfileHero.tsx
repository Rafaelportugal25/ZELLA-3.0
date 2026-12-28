import { LinearGradient } from 'expo-linear-gradient';
import { Link2 } from 'lucide-react-native';
import { Linking, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Avatar,
  Button,
  Card,
  LevelBadge,
  LevelRing,
  PressableScale,
  ProBadge,
  Text,
  useToast,
  Photo,
  PhotoCredit,
} from '@/components/ui';
import { cities } from '@/data/places';
import { sports } from '@/data/sports';
import { useAppRouter } from '@/hooks/use-app-router';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { formatNumber } from '@/lib/format';
import { statLabel, statText, type StatId } from '@/lib/profile';
import { coverSeed } from '@/lib/photos';
import type { UserView } from '@/services';
import { gradients, layout, radius, space, useTheme } from '@/theme';

import { ConnectButton, FollowButton } from '../people/PersonCard';
import { usePeopleActions } from '../people/use-people-actions';

const t = copy.profile;
const AVATAR = 96;
const COVER = 220;

/** Cover, picture, name and what to do about the person. Goes under the header. */
export function ProfileHero({ user }: { user: UserView }) {
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { tier, sports: mine } = user;
  const cover = user.cover ?? { sport: mine[0] ?? 'run', seed: coverSeed(mine[0]) };
  return (
    <View style={styles.root}>
      <View style={[styles.cover, { height: COVER + insets.top }]}>
        <Photo sport={cover.sport} seed={cover.seed} />
        <LinearGradient
          colors={gradients.photoTop}
          style={[StyleSheet.absoluteFill, styles.shade]}
        />
        <View style={styles.credit}>
          <PhotoCredit sport={cover.sport} seed={cover.seed} />
        </View>
      </View>
      <View style={styles.top}>
        <View style={[styles.ring, { backgroundColor: colors.bg }]}>
          <LevelRing progress={tier.progress} size={AVATAR}>
            <Avatar id={user.id} name={user.name} size="xl" />
          </LevelRing>
        </View>
        <View style={styles.level}>
          <View style={styles.badges}>
            {user.isPro ? <ProBadge /> : null}
            <LevelBadge
              tier={tier.tier}
              onPress={user.isMe ? () => router.push('/xp') : undefined}
            />
          </View>
          <Text variant="metric">
            {formatNumber(user.xp)}{' '}
            <Text variant="callout" color="muted">
              XP
            </Text>
          </Text>
        </View>
      </View>
      <View style={styles.who}>
        <Text variant="hero" accessibilityRole="header" testID="profile-name">
          {user.name}
        </Text>
        {user.headline ? <Text color="muted">{user.headline}</Text> : null}
        <Text variant="callout" color="muted">
          {[
            `${user.neighborhood}, ${cities[user.city].name}`,
            ...mine.map((id) => sports[id].name),
          ].join(' · ')}
        </Text>
      </View>
      {user.bio ? <Text>{user.bio}</Text> : null}
      <Links links={user.links ?? []} />
      {user.isMe ? <MyActions /> : <TheirActions user={user} />}
    </View>
  );
}

function Links({ links }: { links: string[] }) {
  const { colors } = useTheme();
  const { showToast } = useToast();
  if (links.length === 0) return null;
  return (
    <View style={styles.wrap}>
      {links.map((link) => (
        <PressableScale
          key={link}
          onPress={() =>
            void Linking.openURL(`https://${link}`).catch((error: unknown) =>
              showToast(errorText(error), 'error'),
            )
          }
          hitSlop={8}
          accessibilityRole="link"
          accessibilityLabel={t.link(link)}
          style={styles.link}
        >
          <Link2 size={16} color={colors.blueText} strokeWidth={2} />
          <Text variant="callout" color="blueText" numberOfLines={1}>
            {link}
          </Text>
        </PressableScale>
      ))}
    </View>
  );
}

function MyActions() {
  const router = useAppRouter();
  return (
    <View style={styles.wrap}>
      <Button
        size="sm"
        variant="secondary"
        label={t.edit}
        testID="profile-edit"
        onPress={() => router.push('/profile/edit')}
      />
      <Button
        size="sm"
        variant="secondary"
        label={t.share}
        testID="profile-share"
        onPress={() => router.push('/profile/card')}
      />
      <Button
        size="sm"
        variant="secondary"
        label={t.insights}
        testID="profile-insights"
        onPress={() => router.push('/insights')}
      />
    </View>
  );
}

function TheirActions({ user }: { user: UserView }) {
  const { accept, message } = usePeopleActions();
  const isWaiting = user.connection === 'received';
  const canConnect = user.connection === 'none' || user.connection === 'sent';
  return (
    <View style={styles.wrap}>
      {canConnect ? <ConnectButton user={user} variant="primary" /> : null}
      {isWaiting ? (
        <Button
          variant="primary"
          size="sm"
          label={copy.people.accept}
          accessibilityLabel={copy.people.acceptName(user.name)}
          testID="profile-accept"
          onPress={() => accept(user.id)}
        />
      ) : null}
      <FollowButton user={user} />
      <Button
        size="sm"
        variant="secondary"
        label={copy.people.message}
        accessibilityLabel={copy.people.messageTo(user.name)}
        testID="profile-message"
        onPress={() => message(user.id)}
      />
    </View>
  );
}

const NUMBERS = ['workouts', 'steps', 'hours', 'races'] as const;

interface ProfileStatsProps {
  user: UserView;
  /** Shows the races below. */
  onRaces: () => void;
}

/** The year in numbers. Races and connections lead somewhere. */
export function ProfileStats({ user, onRaces }: ProfileStatsProps) {
  const router = useAppRouter();
  return (
    <Card style={styles.stats} testID="profile-stats">
      {NUMBERS.map((id) =>
        id === 'races' ? (
          <Figure
            key={id}
            id="races"
            value={user.stats.races}
            hint={user.isMe ? t.seeAgenda : t.seeResume}
            testID="stat-races"
            onPress={() => (user.isMe ? router.push('/agenda') : onRaces())}
          />
        ) : (
          <Figure key={id} id={id} value={user.stats[id]} />
        ),
      )}
      {user.isMe ? (
        <Figure
          id="connections"
          value={user.connectionsCount}
          hint={t.seePeople}
          testID="open-people"
          onPress={() => router.push('/people')}
        />
      ) : (
        <Figure id="connections" value={user.connectionsCount} />
      )}
    </Card>
  );
}

interface FigureProps {
  id: StatId;
  value: number;
  hint?: string;
  testID?: string;
  onPress?: () => void;
}

function Figure({ id, value, hint, testID, onPress }: FigureProps) {
  const text = statText(id, value);
  const label = statLabel(id, value);
  const content = (
    <>
      <Text variant="metricSm" numberOfLines={1}>
        {text}
      </Text>
      <Text
        variant="callout"
        color={onPress ? 'blueText' : 'muted'}
        numberOfLines={1}
        maxFontSizeMultiplier={1.1}
        style={styles.label}
      >
        {label}
      </Text>
    </>
  );
  return onPress ? (
    <PressableScale
      onPress={onPress}
      accessibilityLabel={[`${label}: ${text}`, hint].filter(Boolean).join('. ')}
      testID={testID}
      style={styles.number}
    >
      {content}
    </PressableScale>
  ) : (
    <View accessible accessibilityLabel={`${label}: ${text}`} style={styles.number}>
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: space.lg },
  cover: { marginHorizontal: -layout.gutter, overflow: 'hidden' },
  shade: { bottom: undefined, height: 120 },
  credit: { position: 'absolute', right: space.md, bottom: space.md },
  // Half of the picture sits on the cover.
  top: { flexDirection: 'row', alignItems: 'flex-end', marginTop: -(AVATAR / 2 + space.lg) },
  ring: { padding: 4, borderRadius: radius.pill },
  level: { flex: 1, alignItems: 'flex-end', gap: space.xs },
  who: { gap: space.xs },
  badges: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  link: { flexDirection: 'row', alignItems: 'center', gap: space.xs, marginRight: space.sm },
  stats: { flexDirection: 'row', paddingHorizontal: space.xs, paddingVertical: space.md },
  number: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: layout.minTouch },
  label: { fontSize: 11 },
});
