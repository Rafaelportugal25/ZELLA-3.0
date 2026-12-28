import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeOutLeft, LinearTransition } from 'react-native-reanimated';

import { useConfirm } from '@/components/feature/create/use-leave-guard';
import { LoadError } from '@/components/feature/LoadError';
import {
  Avatar,
  Button,
  OptionChips,
  Screen,
  Skeleton,
  SwitchRow,
  Text,
  useToast,
} from '@/components/ui';
import {
  useCoachConsent,
  useHidePlace,
  useMe,
  useMuted,
  useMuteUser,
  useSetCoachConsent,
  useUpdateProfile,
} from '@/hooks/queries';
import { useIsReal } from '@/hooks/use-auth';
import { useGoBack } from '@/hooks/use-go-back';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { PROFILE_SECTIONS, visibilityOf } from '@/lib/profile';
import { whereAmI } from '@/lib/where';
import type { UserView } from '@/services';
import { radius, space } from '@/theme';
import type { Visibility } from '@/types/models';

const t = copy.privacy;
const form = copy.profileForm;
const VISIBILITIES = ['public', 'connections', 'private'] satisfies Visibility[];

export default function SettingsPrivacyScreen() {
  const goBack = useGoBack('/settings');
  const me = useMe();
  const isReal = useIsReal();
  return (
    <Screen
      name="settings-privacy"
      header={{ title: t.title, onBack: goBack }}
      contentStyle={styles.page}
    >
      {me.data ? (
        <>
          <Sections me={me.data} />
          {isReal ? <Places /> : null}
          {isReal ? <Health /> : null}
          <Muted />
        </>
      ) : me.isError ? (
        <LoadError onRetry={() => me.refetch()} />
      ) : (
        [1, 2, 3, 4, 5].map((i) => <Skeleton key={i} height={84} round={radius.lg} />)
      )}
    </Screen>
  );
}

/** Each choice is saved as it is made. */
function Sections({ me }: { me: UserView }) {
  const { showToast } = useToast();
  const { mutateAsync: update } = useUpdateProfile();
  const [chosen, setChosen] = useState(() =>
    Object.fromEntries(PROFILE_SECTIONS.map((id) => [id, visibilityOf(me, id)])),
  );
  return (
    <View style={styles.sections}>
      <Text color="muted">{form.visibilityNote}</Text>
      {PROFILE_SECTIONS.map((section) => (
        <OptionChips
          key={section}
          id={`see-${section}`}
          label={form.sections[section]}
          options={VISIBILITIES}
          names={form.options}
          value={chosen[section]}
          onChange={(value) => {
            const before = chosen[section];
            const visibility = { ...chosen, [section]: value };
            setChosen(visibility);
            update({ visibility }).catch(() => {
              setChosen((now) => ({ ...now, [section]: before }));
              showToast(copy.common.error, 'error');
            });
          }}
        />
      ))}
    </View>
  );
}

/** Home in the middle of the way: no workout begins there, so only the person can tell. */
function Places() {
  const { showToast } = useToast();
  const { mutateAsync: hide } = useHidePlace();
  const [isBusy, setIsBusy] = useState(false);
  const hideHere = async () => {
    setIsBusy(true);
    try {
      const place = await whereAmI();
      if (!place) return showToast(t.noPlace, 'error');
      await hide(place);
      showToast(t.hidden);
    } catch (error) {
      showToast(errorText(error), 'error');
    } finally {
      setIsBusy(false);
    }
  };
  return (
    <View style={styles.muted}>
      <Text variant="headline" accessibilityRole="header">
        {t.places}
      </Text>
      <Text color="muted">{t.placesText}</Text>
      <Button
        variant="secondary"
        label={t.hideHere}
        loading={isBusy}
        testID="privacy-hide-here"
        onPress={() => void hideHere()}
      />
    </View>
  );
}

/** The yes to the coach reading workouts and recovery, and the way to take it back. */
function Health() {
  const consent = useCoachConsent();
  const confirm = useConfirm();
  const { showToast } = useToast();
  const { mutateAsync: save } = useSetCoachConsent();
  const change = (on: boolean, done?: string) =>
    void save(on).then(
      () => (done ? showToast(done) : undefined),
      (error: unknown) => showToast(errorText(error), 'error'),
    );
  return (
    <View style={styles.muted}>
      <Text variant="headline" accessibilityRole="header">
        {t.health}
      </Text>
      {consent.isError ? (
        <LoadError onRetry={() => consent.refetch()} />
      ) : consent.data === undefined ? (
        <Skeleton height={64} />
      ) : (
        <>
          <SwitchRow
            label={t.coach}
            text={t.coachText}
            value={consent.data}
            testID="privacy-coach"
            onChange={(on) =>
              on
                ? change(true)
                : confirm({
                    title: t.coachOffTitle,
                    text: t.coachOffText,
                    action: t.coachOff,
                    cancel: t.coachKeep,
                    onConfirm: () => change(false, t.coachIsOff),
                  })
            }
          />
          {copy.coach.consent.points.map((point) => (
            <Text key={point} variant="callout" color="muted">
              {point}
            </Text>
          ))}
        </>
      )}
    </View>
  );
}

/** People whose posts and stories stay out of the feed, with the way back. */
function Muted() {
  const muted = useMuted();
  const { showToast } = useToast();
  const { mutateAsync: mute, isPending, variables } = useMuteUser();
  return (
    <View style={styles.muted} testID="muted">
      <Text variant="headline" accessibilityRole="header">
        {t.muted}
      </Text>
      {muted.isError ? (
        <LoadError onRetry={() => muted.refetch()} />
      ) : !muted.data ? (
        <Skeleton height={44} />
      ) : muted.data.length === 0 ? (
        <Text color="muted">{t.noMuted}</Text>
      ) : (
        muted.data.map(({ id, name }) => (
          <Animated.View
            key={id}
            exiting={FadeOutLeft.duration(260)}
            layout={LinearTransition.duration(260)}
            style={styles.person}
          >
            <Avatar id={id} name={name} />
            <Text variant="headline" numberOfLines={1} style={styles.name}>
              {name}
            </Text>
            <Button
              size="sm"
              variant="secondary"
              label={t.unmute}
              accessibilityLabel={t.unmuteName(name)}
              loading={isPending && variables.userId === id}
              testID={`unmute-${id}`}
              onPress={() =>
                mute({ userId: id, on: false }).then(
                  () => showToast(t.unmuted(name.split(' ')[0])),
                  (error: unknown) => showToast(errorText(error), 'error'),
                )
              }
            />
          </Animated.View>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: space.xxxl },
  sections: { gap: space.xl },
  muted: { gap: space.md },
  person: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  name: { flex: 1 },
});
