import { useLocalSearchParams } from 'expo-router';
import { Lock, Settings } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { SafetyButton } from '@/components/feature/safety/SafetyButton';
import { LoadError } from '@/components/feature/LoadError';
import { HealthCard } from '@/components/feature/profile/HealthCard';
import { LastWorkouts } from '@/components/feature/profile/LastWorkouts';
import { Medals } from '@/components/feature/profile/Medals';
import { Pinned } from '@/components/feature/profile/Pinned';
import { PostGrid } from '@/components/feature/profile/PostGrid';
import { ProfileHero, ProfileStats } from '@/components/feature/profile/ProfileHero';
import { Recommendations } from '@/components/feature/profile/Recommendations';
import { Records } from '@/components/feature/profile/Records';
import { Resume } from '@/components/feature/profile/Resume';
import { ChipGroup, EmptyState, IconButton, Screen, Skeleton, Text } from '@/components/ui';
import { useUser } from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { useGoBack } from '@/hooks/use-go-back';
import { copy } from '@/lib/copy';
import { canSee, visibilityOf } from '@/lib/profile';
import { isServiceError, type UserView } from '@/services';
import { layout, radius, space, useTheme } from '@/theme';

const t = copy.profile;
type Tab = keyof typeof t.tabs;
const TABS = Object.keys(t.tabs) as Tab[];

export default function ProfileScreen() {
  const router = useAppRouter();
  const goBack = useGoBack();
  const { userId, tab } = useLocalSearchParams<{ userId: string; tab?: string }>();
  const user = useUser(userId);
  if (user.data) {
    return <Profile user={user.data} initial={TABS.find((name) => name === tab) ?? 'activity'} />;
  }
  return (
    <Screen
      name="profile"
      header={{ title: t.title, onBack: goBack }}
      contentStyle={styles.loading}
    >
      {isServiceError(user.error, 'not_found') ? (
        <EmptyState
          {...t.notFound}
          cta={{ label: t.toPeople, onPress: () => router.navigate('/people') }}
        />
      ) : user.isError ? (
        <LoadError onRetry={() => user.refetch()} />
      ) : (
        <>
          <Skeleton height={260} round={radius.xl} />
          <Skeleton height={76} round={radius.lg} />
          <Skeleton height={260} round={radius.lg} />
        </>
      )}
    </Screen>
  );
}

function Profile({ user, initial }: { user: UserView; initial: Tab }) {
  const router = useAppRouter();
  const goBack = useGoBack();
  const [tab, setTab] = useState<Tab>(initial);
  const options = TABS.map((value) => ({
    value,
    label: t.tabs[value],
    // The padlock is for the owner: this part is for nobody else.
    icon: user.isMe && visibilityOf(user, value) === 'private' ? Lock : undefined,
  }));
  return (
    <Screen
      name="profile"
      header={{
        onPhoto: true,
        onBack: goBack,
        actions: user.isMe ? (
          <IconButton
            variant="onPhoto"
            icon={Settings}
            label={t.settings}
            testID="profile-settings"
            onPress={() => router.push('/settings')}
          />
        ) : (
          <SafetyButton onPhoto target="profile" id={user.id} person={user} onBlocked={goBack} />
        ),
      }}
      contentStyle={styles.page}
    >
      <ProfileHero user={user} />
      <ProfileStats user={user} onRaces={() => setTab('resume')} />
      <Pinned user={user} onMedal={() => setTab('medals')} />
      <ChipGroup
        options={options}
        value={[tab]}
        onToggle={setTab}
        accessibilityLabel={t.tabsLabel}
        style={styles.edge}
        contentStyle={styles.edgeContent}
      />
      <Part key={tab} user={user} tab={tab} />
    </Screen>
  );
}

function Part({ user, tab }: { user: UserView; tab: Tab }) {
  if (!canSee(user, tab)) {
    const isPrivate = visibilityOf(user, tab) === 'private';
    return (
      <View testID="profile-hidden">
        <EmptyState
          title={isPrivate ? t.tabs[tab] : t.hidden.title}
          text={isPrivate ? t.hidden.private : t.hidden.text(user.name.split(' ')[0])}
        />
      </View>
    );
  }
  return (
    <View style={styles.part}>
      {user.isMe ? <WhoSees user={user} tab={tab} /> : null}
      {tab === 'activity' ? (
        <>
          {user.isMe ? <HealthCard user={user} /> : null}
          <PostGrid userId={user.id} />
          <LastWorkouts userId={user.id} />
        </>
      ) : tab === 'resume' ? (
        <Resume user={user} />
      ) : tab === 'records' ? (
        <Records records={user.records} />
      ) : tab === 'medals' ? (
        <Medals wonIds={user.medalIds} />
      ) : (
        <Recommendations user={user} />
      )}
    </View>
  );
}

function WhoSees({ user, tab }: { user: UserView; tab: Tab }) {
  const { colors } = useTheme();
  const visibility = visibilityOf(user, tab);
  if (visibility === 'public') return null;
  return (
    <View style={styles.who} testID="profile-who">
      <Lock size={14} color={colors.muted} strokeWidth={2} />
      <Text variant="callout" color="muted">
        {visibility === 'private' ? t.onlyYou : t.onlyConnections}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { gap: space.lg },
  page: { gap: space.xl, paddingTop: 0 },
  edge: { marginHorizontal: -layout.gutter },
  edgeContent: { paddingHorizontal: layout.gutter },
  part: { gap: space.xxl },
  who: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
});
