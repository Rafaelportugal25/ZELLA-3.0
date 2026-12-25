import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Editor, Field } from '@/components/feature/create/Editor';
import { SportPicker } from '@/components/feature/create/SportPicker';
import { useReject } from '@/components/feature/create/use-reject';
import { LoadError } from '@/components/feature/LoadError';
import { EmptyState, OptionChips, Screen, Skeleton, TextField, useToast } from '@/components/ui';
import { sports } from '@/data/sports';
import { useCommunities, useCreateChallenge } from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { useGoBack } from '@/hooks/use-go-back';
import { deadlines, readChallenge, unitsFor, type ChallengeForm } from '@/lib/community-form';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import type { CommunityView } from '@/services';
import { radius } from '@/theme';
import type { SportId } from '@/types/models';

const t = copy.challengeForm;

const unitsOf = (sport: SportId) => unitsFor(sports[sport].metrics.includes('distance'));

export default function ChallengeNewScreen() {
  const router = useAppRouter();
  const goBack = useGoBack('/communities');
  const { community } = useLocalSearchParams<{ community?: string }>();
  const mine = useCommunities({ mine: true });
  const founded = mine.data
    ?.filter(({ role }) => role === 'founder')
    .sort((a, b) => Number(b.id === community) - Number(a.id === community));
  if (founded && founded.length > 0) return <Form founded={founded} />;
  const { title, text, cta } = copy.eventForm.founderOnly;
  return (
    <Screen name="challenge-new" header={{ title: t.title, onBack: goBack }}>
      {founded ? (
        <EmptyState
          title={title}
          text={text}
          cta={{ label: cta, onPress: () => router.push('/community/new') }}
        />
      ) : mine.isError ? (
        <LoadError onRetry={() => mine.refetch()} />
      ) : (
        <Skeleton height={320} round={radius.lg} />
      )}
    </Screen>
  );
}

function Form({ founded }: { founded: CommunityView[] }) {
  const router = useAppRouter();
  const { showToast } = useToast();
  const { mutateAsync: create, isPending } = useCreateChallenge();
  const [communityId, setCommunityId] = useState(founded[0].id);
  const [ends] = useState(() => deadlines());
  const [start] = useState<ChallengeForm>(() => ({
    title: '',
    description: '',
    sport: founded[0].sports[0],
    unit: unitsOf(founded[0].sports[0])[0],
    goal: '',
    deadline: ends[0],
  }));
  const [form, setForm] = useState(start);
  const [tried, setTried] = useState(false);
  const reject = useReject();
  const change = (changes: Partial<ChallengeForm>) => setForm((now) => ({ ...now, ...changes }));
  const read = readChallenge(form, communityId);
  const errors = tried ? read.errors : {};
  const units = unitsOf(form.sport);

  const submit = () => {
    if (!read.challenge) {
      reject();
      setTried(true);
      return;
    }
    create(read.challenge).then(
      ({ id }) => {
        haptic.success();
        router.replace(`/challenge/${id}`);
        showToast(t.created);
      },
      (error: unknown) => showToast(errorText(error), 'error'),
    );
  };

  return (
    <Editor
      name="challenge-new"
      title={t.title}
      dirty={form !== start}
      isValid={read.challenge !== null}
      publishing={isPending}
      publishLabel={t.publish}
      onPublish={submit}
    >
      {founded.length > 1 ? (
        <OptionChips
          isField
          id="community"
          label={t.community}
          options={founded.map(({ id }) => id)}
          names={Object.fromEntries(founded.map(({ id, name }) => [id, name]))}
          value={communityId}
          onChange={setCommunityId}
        />
      ) : null}
      <TextField
        label={t.name}
        placeholder={t.namePlaceholder}
        value={form.title}
        error={errors.title}
        maxLength={50}
        testID="challenge-title"
        onChangeText={(title) => change({ title })}
      />
      <Field label={copy.editor.sport}>
        <SportPicker
          value={form.sport}
          mine={founded.find(({ id }) => id === communityId)?.sports ?? []}
          onChange={(sport) =>
            change({ sport, unit: unitsOf(sport).includes(form.unit) ? form.unit : 'workouts' })
          }
        />
      </Field>
      <OptionChips
        isField
        id="unit"
        label={t.unit}
        options={units}
        names={t.units}
        value={form.unit}
        onChange={(unit) => change({ unit })}
      />
      <Field label={t.goal} note={t.goalNote}>
        <TextField
          hideLabel
          label={t.goal}
          suffix={t.goalSuffix[form.unit]}
          value={form.goal}
          error={errors.goal}
          inputMode="numeric"
          testID="challenge-goal"
          onChangeText={(text) => change({ goal: text.replace(/\D/g, '').slice(0, 4) })}
        />
      </Field>
      <OptionChips
        isField
        id="deadline"
        label={t.deadline}
        options={ends}
        names={t.deadlines}
        value={form.deadline}
        onChange={(deadline) => change({ deadline })}
      />
      <TextField
        multiline
        label={t.description}
        placeholder={t.descriptionPlaceholder}
        value={form.description}
        maxLength={300}
        testID="challenge-description"
        onChangeText={(description) => change({ description })}
      />
    </Editor>
  );
}
