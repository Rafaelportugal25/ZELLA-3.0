import { useLocalSearchParams } from 'expo-router';
import { Check } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Editor, Field, WithMe } from '@/components/feature/create/Editor';
import { EventPhoto } from '@/components/feature/event/EventPhoto';
import { useReject } from '@/components/feature/create/use-reject';
import { LoadError } from '@/components/feature/LoadError';
import {
  Checkbox,
  Chip,
  ChipGroup,
  EmptyState,
  OptionChips,
  PressableScale,
  Screen,
  SegmentedControl,
  Skeleton,
  Text,
  TextField,
  useToast,
} from '@/components/ui';
import { cities } from '@/data/places';
import { sportList } from '@/data/sports';
import { useCommunity, useCreateCommunity, useUpdateCommunity } from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { useGoBack } from '@/hooks/use-go-back';
import {
  coverOptions,
  emptyCommunity,
  formOf,
  MAX_RULES,
  readCommunity,
  rulesOf,
  toggleRule,
  type CommunityForm,
} from '@/lib/community-form';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { isServiceError, type CommunityView } from '@/services';
import { layout, radius, space, useTheme } from '@/theme';
import type { CityId, SportId } from '@/types/models';

const t = copy.communityForm;
const kinds = ['club', 'box', 'coaching', 'group'] as const;
const cityOptions = (['rj', 'sp'] satisfies CityId[]).map((value) => ({
  value,
  label: cities[value].name,
}));

/** Creates a community or, with `?edit=`, changes one. */
export default function CommunityNewScreen() {
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  if (edit) return <Edit id={edit} />;
  return (
    <WithMe name="community-new" title={t.title}>
      {(me) => <Form initial={emptyCommunity(me)} mine={me.sports} />}
    </WithMe>
  );
}

function Edit({ id }: { id: string }) {
  const goBack = useGoBack('/communities');
  const community = useCommunity(id);
  if (community.data?.role === 'founder') {
    return (
      <Form
        initial={formOf(community.data)}
        mine={community.data.sports}
        current={community.data}
      />
    );
  }
  return (
    <Screen name="community-new" header={{ title: t.editTitle, onBack: goBack }}>
      {community.data ? (
        <EmptyState {...t.notYours} cta={{ label: copy.common.back, onPress: goBack }} />
      ) : isServiceError(community.error, 'not_found') ? (
        <EmptyState
          {...copy.community.notFound}
          cta={{ label: copy.common.back, onPress: goBack }}
        />
      ) : community.isError ? (
        <LoadError onRetry={() => community.refetch()} />
      ) : (
        <Skeleton height={320} round={radius.lg} />
      )}
    </Screen>
  );
}

interface FormProps {
  initial: CommunityForm;
  mine: SportId[];
  current?: CommunityView;
}

function Form({ initial, mine, current }: FormProps) {
  const router = useAppRouter();
  const goBack = useGoBack('/communities');
  const { showToast } = useToast();
  const { mutateAsync: create, isPending: isCreating } = useCreateCommunity();
  const { mutateAsync: update, isPending: isSaving } = useUpdateCommunity();
  const [start] = useState(initial);
  const [form, setForm] = useState(start);
  /** Errors only show after the first try. */
  const [tried, setTried] = useState(false);
  const reject = useReject();
  // Sports of the person first, in an order that does not change with the choice.
  const [sportOptions] = useState(() =>
    [...sportList]
      .sort((a, b) => Number(mine.includes(b.id)) - Number(mine.includes(a.id)))
      .map(({ id, name, icon }) => ({ value: id, label: name, icon })),
  );
  const change = (changes: Partial<CommunityForm>) => setForm((now) => ({ ...now, ...changes }));
  const read = readCommunity(form, current);
  const errors = tried ? read.errors : {};
  const rules = rulesOf(form.rules);

  const submit = () => {
    const input = read.community;
    if (!input) {
      reject();
      setTried(true);
      return;
    }
    const failed = (error: unknown) => showToast(errorText(error), 'error');
    if (current) {
      update({ id: current.id, input }).then(() => {
        goBack();
        showToast(t.saved);
      }, failed);
      return;
    }
    create(input).then(({ id }) => {
      haptic.success();
      router.replace(`/community/${id}`);
      showToast(t.created);
    }, failed);
  };

  return (
    <Editor
      name="community-new"
      title={current ? t.editTitle : t.title}
      dirty={form !== start}
      isValid={read.community !== null}
      publishing={isCreating || isSaving}
      publishLabel={current ? t.save : t.publish}
      onPublish={submit}
    >
      <TextField
        label={t.name}
        placeholder={t.namePlaceholder}
        value={form.name}
        error={errors.name}
        maxLength={40}
        testID="community-title"
        onChangeText={(name) => change({ name })}
      />
      <OptionChips
        isField
        id="kind"
        label={t.kind}
        options={kinds}
        names={copy.communities.kinds}
        value={form.kind}
        onChange={(kind) => change({ kind })}
      />
      <View>
        <Field label={t.sports}>
          <ChipGroup
            options={sportOptions}
            value={form.sports}
            onToggle={(sport) =>
              change({
                sports: form.sports.includes(sport)
                  ? form.sports.filter((id) => id !== sport)
                  : [...form.sports, sport],
              })
            }
            accessibilityLabel={t.sports}
            style={styles.edge}
            contentStyle={styles.edgeContent}
          />
        </Field>
        {errors.sports ? (
          <Text variant="callout" color="danger" accessibilityLiveRegion="polite">
            {errors.sports}
          </Text>
        ) : null}
      </View>
      <Field label={t.cover}>
        <Covers form={form} current={current} onChange={(cover) => change({ cover })} />
      </Field>
      {current ? null : (
        <Field label={t.city}>
          <SegmentedControl
            options={cityOptions}
            value={form.city}
            onChange={(city) => change({ city, neighborhood: cities[city].neighborhoods[0] })}
            accessibilityLabel={t.city}
          />
        </Field>
      )}
      <Field label={t.neighborhood}>
        <ChipGroup
          options={cities[form.city].neighborhoods.map((name) => ({ value: name, label: name }))}
          value={[form.neighborhood]}
          onToggle={(neighborhood) => change({ neighborhood })}
          accessibilityLabel={t.neighborhood}
          style={styles.edge}
          contentStyle={styles.edgeContent}
        />
      </Field>
      <TextField
        multiline
        label={t.description}
        placeholder={t.descriptionPlaceholder}
        value={form.description}
        error={errors.description}
        maxLength={300}
        testID="community-description"
        onChangeText={(description) => change({ description })}
      />
      <View style={styles.rules}>
        <TextField
          multiline
          label={t.rules}
          placeholder={t.rulesPlaceholder}
          value={form.rules}
          maxLength={500}
          testID="community-rules"
          onChangeText={(text) => change({ rules: text })}
        />
        <View style={styles.wrap} accessibilityLabel={t.rulesIdeas}>
          {t.rulesList.map((rule) => (
            <Chip
              key={rule}
              label={rule}
              selected={rules.includes(rule)}
              disabled={rules.length >= MAX_RULES && !rules.includes(rule)}
              onPress={() => change({ rules: toggleRule(form.rules, rule) })}
            />
          ))}
        </View>
      </View>
      <Checkbox
        label={t.isPrivate}
        checked={form.isPrivate}
        testID="community-private"
        onChange={(isPrivate) => change({ isPrivate })}
      />
    </Editor>
  );
}

function Covers({
  form,
  current,
  onChange,
}: {
  form: CommunityForm;
  current?: CommunityView;
  onChange: (cover: CommunityForm['cover']) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.covers}>
      {coverOptions(form, current).map((cover, i) => {
        const { seed, sport } = cover;
        const selected = form.cover ? seed === form.cover.seed : i === 0;
        return (
          <PressableScale
            key={seed}
            onPress={() => onChange(cover)}
            accessibilityLabel={t.coverOption(i + 1)}
            accessibilityState={{ selected }}
            aria-pressed={selected}
            testID={`cover-${i}`}
            style={[styles.cover, { borderColor: selected ? colors.ink : 'transparent' }]}
          >
            <View style={styles.picture}>
              <EventPhoto event={{ id: seed, sport }} />
            </View>
            {selected ? (
              <View style={[styles.check, { backgroundColor: colors.ink }]}>
                <Check size={14} color={colors.bg} strokeWidth={3} />
              </View>
            ) : null}
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  edge: { marginHorizontal: -layout.gutter },
  edgeContent: { paddingHorizontal: layout.gutter },
  rules: { gap: space.md },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  covers: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  cover: {
    flexBasis: '45%',
    flexGrow: 1,
    height: 92,
    padding: 3,
    borderWidth: 2,
    borderRadius: radius.md,
  },
  picture: { flex: 1, borderRadius: 11, overflow: 'hidden' },
  check: {
    position: 'absolute',
    top: space.sm,
    right: space.sm,
    width: 24,
    height: 24,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
