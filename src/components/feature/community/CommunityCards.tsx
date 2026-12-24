import { Check, Lock } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import {
  Avatar,
  AvatarStack,
  Button,
  Card,
  PressableScale,
  Text,
  type ButtonVariant,
} from '@/components/ui';
import { sports } from '@/data/sports';
import { useAppRouter } from '@/hooks/use-app-router';
import { coverOf } from '@/lib/communities';
import { copy } from '@/lib/copy';
import { formatNumber } from '@/lib/format';
import type { CommunityView } from '@/services';
import { radius, space, ThemeScope, useTheme } from '@/theme';
import type { Community } from '@/types/models';

import { PhotoTag } from '../event/EventCards';
import { EventPhoto } from '../event/EventPhoto';
import { useMembership } from './use-membership';

const t = copy.communities;

export const membersText = ({ memberCount }: Pick<Community, 'memberCount'>) =>
  t.members(formatNumber(memberCount), memberCount === 1);

/** "Clube · Barra da Tijuca" */
export const kindText = ({ kind, neighborhood }: Pick<Community, 'kind' | 'neighborhood'>) =>
  `${t.kinds[kind]} · ${neighborhood}`;

const positionText = ({ position, city }: CommunityView) => t.position(position, t.inCity[city]);

/** Card of the carousel: the cover with a pane of glass over it. */
export function CoverCard({ community, width }: { community: CommunityView; width: number }) {
  const router = useAppRouter();
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={() => router.push(`/community/${community.id}`)}
      accessibilityLabel={[community.name, membersText(community), positionText(community)].join(
        '. ',
      )}
      testID={`mine-${community.id}`}
      style={[styles.cover, { width, borderColor: colors.line }]}
    >
      <EventPhoto event={coverOf(community)} />
      <ThemeScope scheme="dark">
        <View style={styles.coverTop}>
          <PhotoTag label={t.kinds[community.kind]} />
          {community.role === 'founder' ? <PhotoTag label={t.founder} /> : null}
        </View>
        <Glass>
          <View style={styles.flex}>
            <Text variant="headline" accessibilityRole="header" numberOfLines={1}>
              {community.name}
            </Text>
            <Text variant="callout">{membersText(community)}</Text>
          </View>
          <View style={styles.position}>
            <Text variant="metric">{community.position}º</Text>
            <Text variant="callout">{t.inCity[community.city]}</Text>
          </View>
        </Glass>
      </ThemeScope>
    </PressableScale>
  );
}

/** Read inside the dark scope, so the pane is dark in both themes. */
function Glass({ children }: { children: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.glass, { backgroundColor: colors.bar, borderColor: colors.line }]}>
      {children}
    </View>
  );
}

/** Enters, asks to enter or shows that the person is in. A founder has nothing to leave. */
export function JoinButton({
  community,
  variant = 'secondary',
  size = 'sm',
}: {
  community: CommunityView;
  variant?: ButtonVariant;
  size?: 'sm' | 'md';
}) {
  const toggle = useMembership();
  const { id, name, role, isPrivate, isPending } = community;
  if (role === 'founder') {
    return (
      <Text variant="headline" color="blueText" testID={`founder-of-${id}`}>
        {t.founder}
      </Text>
    );
  }
  const isIn = role !== null;
  const [label, spoken] = isIn
    ? [t.joined, t.leaveName(name)]
    : isPending
      ? [t.pending, t.cancelName(name)]
      : isPrivate
        ? [t.ask, t.askName(name)]
        : [t.join, t.joinName(name)];
  return (
    <Button
      size={size}
      variant={isIn || isPending ? 'secondary' : variant}
      icon={isIn ? Check : undefined}
      label={label}
      accessibilityLabel={spoken}
      testID={`join-${id}`}
      onPress={() => toggle(community)}
    />
  );
}

/** Card of the discover list. */
export function CommunityCard({ community }: { community: CommunityView }) {
  const router = useAppRouter();
  const { colors } = useTheme();
  const { id, name, isPrivate, people } = community;
  const names = community.sports.map((sport) => sports[sport].name).join(' · ');
  return (
    <Card style={styles.card} testID={`community-${id}`}>
      <PressableScale
        onPress={() => router.push(`/community/${id}`)}
        accessibilityLabel={[name, kindText(community), names, membersText(community)].join('. ')}
        testID={`open-${id}`}
        style={styles.top}
      >
        <View style={styles.thumb}>
          <EventPhoto event={coverOf(community)} thumb />
        </View>
        <View style={styles.text}>
          <View style={styles.name}>
            <Text variant="headline" numberOfLines={1} style={styles.shrink}>
              {name}
            </Text>
            {isPrivate ? <Lock size={14} color={colors.muted} strokeWidth={2} /> : null}
          </View>
          <Text variant="callout" color="muted" numberOfLines={1}>
            {kindText(community)}
          </Text>
          <Text variant="callout" numberOfLines={2}>
            {names}
          </Text>
        </View>
      </PressableScale>
      <View style={styles.bottom}>
        <AvatarStack people={people} total={community.memberCount} max={3} />
        <JoinButton community={community} />
      </View>
    </Card>
  );
}

/** Avatar and name of a community, leading to it. */
export function CommunityLine({ community, text }: { community: Community; text: string }) {
  const router = useAppRouter();
  return (
    <PressableScale
      onPress={() => router.push(`/community/${community.id}`)}
      accessibilityLabel={`${community.name}. ${text}`}
      testID="community-link"
      style={styles.line}
    >
      <Avatar id={community.id} name={community.name} />
      <View style={styles.text}>
        <Text variant="headline" numberOfLines={1}>
          {community.name}
        </Text>
        <Text variant="callout" color="muted" numberOfLines={1}>
          {text}
        </Text>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  cover: {
    height: 220,
    borderRadius: radius.xl,
    borderWidth: 1,
    overflow: 'hidden',
    padding: space.md,
    justifyContent: 'space-between',
  },
  coverTop: { flexDirection: 'row', gap: space.sm },
  glass: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  position: { alignItems: 'flex-end' },
  card: { gap: space.md },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  thumb: { width: 72, height: 72, borderRadius: radius.md, overflow: 'hidden' },
  text: { flex: 1, gap: 2 },
  name: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  bottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44 },
});
