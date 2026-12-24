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
} from '@/components/ui';
import { cities } from '@/data/places';
import { sports } from '@/data/sports';
import { useAppRouter } from '@/hooks/use-app-router';
import { copy } from '@/lib/copy';
import { formatNumber } from '@/lib/format';
import type { UserView } from '@/services';
import { gradients, layout, radius, space, ThemeScope, useTheme, scrimStops } from '@/theme';

import { PhotoTag } from '../event/EventCards';
import { ConnectButton, FollowButton } from '../people/PersonCard';
import { usePeopleActions } from '../people/use-people-actions';

const t = copy.profile;
const AVATAR = 96;

/** Cover, picture, name and what to do about the person. Goes under the header. */
export function ProfileHero({ user }: { user: UserView }) {
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const { cover, tier } = user;
  return (
    <ThemeScope scheme="dark">
      <View style={[styles.hero, { paddingTop: insets.top + layout.headerHeight }]}>
        <LinearGradient colors={gradients.blue} style={StyleSheet.absoluteFill} />
        {cover ? (
          <>
            <Photo sport={cover.sport} seed={cover.seed} />
            <LinearGradient
              colors={gradients.photoScrim}
              locations={scrimStops}
              style={StyleSheet.absoluteFill}
            />
          </>
        ) : null}
        <View style={styles.top}>
          <LevelRing progress={tier.progress} size={AVATAR}>
            <Avatar id={user.id} name={user.name} size="xl" />
          </LevelRing>
          <View style={styles.who}>
            <View style={styles.badges}>
              <LevelBadge
                tier={tier.tier}
                onPress={user.isMe ? () => router.push('/xp') : undefined}
              />
              {user.isPro ? <ProBadge /> : null}
            </View>
            <Text variant="title" testID="profile-name">
              {user.name}
            </Text>
            <Text variant="callout">
              {user.neighborhood}, {cities[user.city].name}
            </Text>
          </View>
        </View>
        {user.headline ? <Text variant="headline">{user.headline}</Text> : null}
        {user.bio ? <Text>{user.bio}</Text> : null}
        <Links links={user.links ?? []} />
        <View style={styles.wrap}>
          {user.sports.map((id) => (
            <PhotoTag key={id} label={sports[id].name} />
          ))}
        </View>
        {user.isMe ? <MyActions /> : <TheirActions user={user} />}
      </View>
    </ThemeScope>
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
            void Linking.openURL(`https://${link}`).catch(() =>
              showToast(copy.common.error, 'error'),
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
        variant={canConnect || isWaiting ? 'secondary' : 'secondary'}
        label={copy.people.message}
        accessibilityLabel={copy.people.messageTo(user.name)}
        testID="profile-message"
        onPress={() => message(user.id)}
      />
    </View>
  );
}

const NUMBERS = ['workouts', 'km', 'hours', 'races'] as const;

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
            value={user.stats.races}
            label={t.stats.races}
            hint={user.isMe ? t.seeAgenda : t.seeResume}
            testID="stat-races"
            onPress={() => (user.isMe ? router.push('/agenda') : onRaces())}
          />
        ) : (
          <Figure key={id} value={user.stats[id]} label={t.stats[id]} />
        ),
      )}
      {user.isMe ? (
        <Figure
          value={user.connectionsCount}
          label={t.stats.connections}
          hint={t.seePeople}
          testID="open-people"
          onPress={() => router.push('/people')}
        />
      ) : (
        <Figure value={user.connectionsCount} label={t.stats.connections} />
      )}
    </Card>
  );
}

interface FigureProps {
  value: number;
  label: string;
  hint?: string;
  testID?: string;
  onPress?: () => void;
}

function Figure({ value, label, hint, testID, onPress }: FigureProps) {
  const text = formatNumber(value);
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
  hero: {
    marginHorizontal: -layout.gutter,
    paddingHorizontal: layout.gutter,
    paddingBottom: space.xl,
    gap: space.md,
    overflow: 'hidden',
    borderBottomLeftRadius: radius.xl,
    borderBottomRightRadius: radius.xl,
  },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingTop: space.sm },
  who: { flex: 1, gap: space.xs },
  badges: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  link: { flexDirection: 'row', alignItems: 'center', gap: space.xs, marginRight: space.sm },
  stats: { flexDirection: 'row', paddingHorizontal: space.xs, paddingVertical: space.md },
  number: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: layout.minTouch },
  label: { fontSize: 11 },
});
