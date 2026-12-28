import { useReject } from '@/components/feature/create/use-reject';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Editor, Field, WithMe } from '@/components/feature/create/Editor';
import { PhotoPicker } from '@/components/feature/create/PhotoPicker';
import { SportPicker } from '@/components/feature/create/SportPicker';
import { usePublish } from '@/components/feature/create/use-publish';
import { WatchImport } from '@/components/feature/create/WatchImport';
import { WorkoutFields } from '@/components/feature/create/WorkoutFields';
import { Chip, SegmentedControl, SwitchRow, TextField } from '@/components/ui';
import { useCreateActivity } from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { copy } from '@/lib/copy';
import { formatNumber } from '@/lib/format';
import { liveStats } from '@/lib/live';
import { maskDate } from '@/lib/dates';
import { maskTime } from '@/lib/events';
import {
  changeSport,
  clearBase,
  emptyForm,
  fillForm,
  readForm,
  suggestedTitle,
  type WorkoutForm,
} from '@/lib/workout-form';
import type { UserView } from '@/services';
import { live, useLive } from '@/store/live';
import { useSession } from '@/store/session';
import { space } from '@/theme';
import type { NewActivity, Visibility } from '@/types/models';

const t = copy.workoutForm;
const visibilities = (['public', 'connections', 'private'] satisfies Visibility[]).map((value) => ({
  value,
  label: t.visibilityOptions[value],
}));

export default function ActivityNewScreen() {
  return (
    <WithMe name="activity-new" title={t.title}>
      {(me) => <Form me={me} />}
    </WithMe>
  );
}

/** What the live screen recorded, once it is paused. */
function readLive(neighborhood: string): NewActivity | null {
  const { isReal } = useSession.getState();
  const { session } = useLive.getState();
  if (!session || session.runningSince !== null) return null;
  const durationSec = Math.max(1, Math.floor(session.countedMs / 1000));
  const stats = isReal
    ? { distanceKm: session.track?.distanceKm, elevationM: session.track?.climb?.gainM }
    : liveStats(session.sport, session.seed, durationSec);
  return {
    sport: session.sport,
    title: session.title ?? '',
    startedAt: session.startedAt,
    durationSec,
    ...('hr' in stats
      ? { avgHr: stats.avgHr, maxHr: stats.maxHr, calories: stats.calories }
      : null),
    elevationM: 'elevationM' in stats ? Math.round(stats.elevationM ?? 0) || undefined : undefined,
    distanceKm: stats.distanceKm && (Number(stats.distanceKm.toFixed(2)) || undefined),
    neighborhood,
    source: 'live',
    visibility: 'connections',
  };
}

/** "+1,5 h" or, for less than an hour, "+45 min". */
const amountOf = (sec: number) =>
  sec >= 3600
    ? `${formatNumber(sec / 3600, sec % 3600 < 180 ? 0 : 1)} h`
    : sec >= 60
      ? `${Math.floor(sec / 60)} min`
      : `${sec} s`;

function Form({ me }: { me: UserView }) {
  const { from } = useLocalSearchParams<{ from?: string }>();
  const publish = usePublish();
  const router = useAppRouter();
  const { mutateAsync: create, isPending } = useCreateActivity();
  const [form, setForm] = useState<WorkoutForm>(() => {
    const recorded = from === 'live' ? readLive(me.neighborhood) : null;
    const empty = emptyForm(me.sports[0]);
    return recorded ? fillForm(empty, recorded) : empty;
  });
  const [start] = useState(form);
  /** Errors only show after the first try. */
  const [tried, setTried] = useState(false);
  const [sending, setSending] = useState(false);
  const reject = useReject();
  const change = (changes: Partial<WorkoutForm>) => setForm((now) => ({ ...now, ...changes }));

  const { errors, activity } = readForm(form, me.neighborhood);
  const { base, sport, visibility } = form;

  const submit = async () => {
    if (!activity) {
      reject();
      return setTried(true);
    }
    const messageFor = ({ communities, xp }: { communities: number; xp: number }) =>
      [
        visibility === 'private' ? t.saved : t.published,
        communities > 0 ? t.points(amountOf(activity.durationSec)) : null,
        xp > 0 ? t.xp(xp) : null,
      ]
        .filter(Boolean)
        .join(' · ');
    let completed: string[] = [];
    const done = await publish(async () => {
      // The route goes along only while it is still the workout that was recorded.
      const track = activity.source === 'live' ? useLive.getState().session?.track : undefined;
      const result = await create({ input: activity, route: track?.points });
      completed = result.completed;
      return result;
    }, messageFor);
    // Changing the sport drops the readings, but it is still the workout that was recorded.
    if (done && start.base?.source === 'live' && base?.source !== 'watch') live.discard();
    // Each one has its celebration; going back from one shows the next.
    if (done) completed.forEach((id) => router.push(`/challenge/${id}?done=1`));
  };

  return (
    <Editor
      name="activity-new"
      title={t.title}
      dirty={form !== start}
      canPublish={!sending}
      isValid={Boolean(activity)}
      publishing={isPending}
      publishLabel={visibility === 'private' ? t.save : undefined}
      onPublish={() => void submit()}
    >
      <WatchImport
        base={base}
        onPick={(workout) => setForm((now) => fillForm(now, workout))}
        onClear={() => setForm(clearBase)}
      />
      <Field label={copy.editor.sport}>
        <SportPicker
          // An imported workout may bring a sport that is out of sight.
          key={base?.startedAt}
          value={sport}
          mine={me.sports}
          onChange={(next) => setForm((now) => changeSport(now, next))}
        />
      </Field>
      <WorkoutFields
        form={form}
        errors={tried ? errors : {}}
        activity={activity}
        onChange={change}
      />
      {base ? null : (
        <Field label={t.day}>
          <View style={styles.days}>
            {t.days.map((label, daysAgo) => (
              <Chip
                key={label}
                label={label}
                selected={form.date === null && form.daysAgo === daysAgo}
                testID={`day-${daysAgo}`}
                onPress={() => change({ daysAgo, date: null })}
              />
            ))}
            <Chip
              label={t.otherDay}
              selected={form.date !== null}
              testID="day-other"
              onPress={() => change({ date: form.date ?? '' })}
            />
          </View>
          <View style={styles.when}>
            {form.date === null ? null : (
              <View style={styles.half}>
                <TextField
                  label={t.date}
                  placeholder={t.datePlaceholder}
                  value={form.date}
                  inputMode="numeric"
                  maxLength={10}
                  error={tried ? errors.date : undefined}
                  testID="workout-date"
                  onChangeText={(text) => change({ date: maskDate(text) })}
                />
              </View>
            )}
            <View style={styles.half}>
              <TextField
                label={t.start}
                placeholder={t.startPlaceholder}
                value={form.start}
                inputMode="numeric"
                maxLength={5}
                error={tried ? errors.start : undefined}
                testID="workout-start"
                onChangeText={(text) => change({ start: maskTime(text) })}
              />
            </View>
          </View>
        </Field>
      )}
      <TextField
        label={t.name}
        placeholder={activity?.title ?? suggestedTitle(sport, new Date())}
        value={form.title}
        maxLength={60}
        testID="workout-title"
        onChangeText={(title) => change({ title })}
      />
      <TextField
        multiline
        label={t.description}
        placeholder={t.descriptionPlaceholder}
        value={form.description}
        maxLength={500}
        testID="workout-description"
        onChangeText={(description) => change({ description })}
      />
      <PhotoPicker
        sport={sport}
        value={form.photos}
        onChange={(photos) => change({ photos })}
        onBusy={setSending}
      />
      <Field label={t.visibility} note={t.visibilityNotes[visibility]}>
        <SegmentedControl
          options={visibilities}
          value={visibility}
          onChange={(value) => change({ visibility: value })}
          accessibilityLabel={t.visibility}
        />
      </Field>
      {visibility === 'private' ? null : (
        <SwitchRow
          label={t.showPlace}
          text={t.showPlaceNote}
          value={form.showPlace}
          testID="workout-place"
          onChange={(showPlace) => change({ showPlace })}
        />
      )}
    </Editor>
  );
}

const styles = StyleSheet.create({
  days: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  when: { flexDirection: 'row', gap: space.md },
  half: { flex: 1 },
});
