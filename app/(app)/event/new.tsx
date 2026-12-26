import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Editor, Field, WithMe } from '@/components/feature/create/Editor';
import { SportPicker } from '@/components/feature/create/SportPicker';
import { useReject } from '@/components/feature/create/use-reject';
import { LoadError } from '@/components/feature/LoadError';
import {
  Button,
  ChipGroup,
  EmptyState,
  Screen,
  Skeleton,
  TextField,
  useToast,
} from '@/components/ui';
import { cities } from '@/data/places';
import { useCommunities, useCreateEvent, useSelling } from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { useGoBack } from '@/hooks/use-go-back';
import { useIsReal } from '@/hooks/use-auth';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { maskDate } from '@/lib/dates';
import { emptyEvent, readEvent, type EventForm } from '@/lib/event-form';
import { maskTime } from '@/lib/events';
import { formatNumber } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { cleanField } from '@/lib/workout-form';
import type { UserView } from '@/services';
import { layout, radius, space } from '@/theme';
import type { Community } from '@/types/models';

const t = copy.eventForm;
/** Reais. Below that the server refuses: the fee would not pay the cost of charging. */
const MIN_PRICE = 10;
const levels = (['all', 'beginner', 'intermediate', 'advanced'] as const).map((value) => ({
  value,
  label: copy.events.levels[value],
}));

export default function EventNewScreen() {
  const router = useAppRouter();
  const goBack = useGoBack('/events');
  const communities = useCommunities({ mine: true });
  const { community } = useLocalSearchParams<{ community?: string }>();
  const founded = communities.data
    ?.filter(({ role }) => role === 'founder')
    // The one it was opened from comes first.
    .sort((a, b) => Number(b.id === community) - Number(a.id === community));
  if (founded && founded.length > 0) {
    return (
      <WithMe name="event-new" title={t.title}>
        {(me) => <Form me={me} founded={founded} />}
      </WithMe>
    );
  }
  return (
    <Screen name="event-new" header={{ title: t.title, onBack: goBack }}>
      {founded ? (
        <EmptyState
          title={t.founderOnly.title}
          text={t.founderOnly.text}
          cta={{ label: t.founderOnly.cta, onPress: () => router.push('/community/new') }}
        />
      ) : communities.isError ? (
        <LoadError onRetry={() => communities.refetch()} />
      ) : (
        <Skeleton height={320} round={radius.lg} />
      )}
    </Screen>
  );
}

function Form({ me, founded }: { me: UserView; founded: Community[] }) {
  const router = useAppRouter();
  const { showToast } = useToast();
  const { mutateAsync: create, isPending } = useCreateEvent();
  const [form, setForm] = useState(() => emptyEvent(founded[0]));
  const [start] = useState(form);
  /** Errors only show after the first try. */
  const [tried, setTried] = useState(false);
  const reject = useReject();
  const isReal = useIsReal();
  const selling = useSelling().data;
  const change = (changes: Partial<EventForm>) => setForm((now) => ({ ...now, ...changes }));
  const { errors: found, event } = readEvent(form, undefined, isReal ? MIN_PRICE : 0);
  const errors = tried ? found : {};
  const { community } = form;

  const submit = () => {
    if (!event) {
      reject();
      setTried(true);
      return;
    }
    create(event).then(
      ({ id }) => {
        haptic.success();
        router.replace(`/event/${id}`);
        showToast(t.published);
      },
      (error: unknown) => showToast(errorText(error), 'error'),
    );
  };

  return (
    <Editor
      name="event-new"
      title={t.title}
      dirty={form !== start}
      isValid={Boolean(event)}
      publishing={isPending}
      publishLabel={t.publish}
      onPublish={submit}
    >
      {founded.length > 1 ? (
        <Field label={t.community}>
          <ChipGroup
            options={founded.map(({ id, name }) => ({ value: id, label: name }))}
            value={[community.id]}
            onToggle={(id) => {
              const next = founded.find((c) => c.id === id);
              if (next) change({ community: next, neighborhood: next.neighborhood });
            }}
            accessibilityLabel={t.community}
            style={styles.edge}
            contentStyle={styles.edgeContent}
          />
        </Field>
      ) : null}
      <TextField
        label={t.name}
        placeholder={t.namePlaceholder}
        value={form.name}
        error={errors.name}
        maxLength={60}
        testID="event-title"
        onChangeText={(name) => change({ name })}
      />
      <Field label={copy.editor.sport}>
        <SportPicker
          value={form.sport}
          mine={[...community.sports, ...me.sports]}
          onChange={(sport) => change({ sport })}
        />
      </Field>
      <View style={styles.pair}>
        <View style={styles.half}>
          <TextField
            label={t.date}
            placeholder={t.datePlaceholder}
            value={form.date}
            error={errors.date}
            inputMode="numeric"
            testID="event-date"
            onChangeText={(text) => change({ date: maskDate(text) })}
          />
        </View>
        <View style={styles.half}>
          <TextField
            label={t.time}
            placeholder={t.timePlaceholder}
            value={form.time}
            error={errors.time}
            inputMode="numeric"
            testID="event-time"
            onChangeText={(text) => change({ time: maskTime(text) })}
          />
        </View>
      </View>
      <TextField
        label={t.venue}
        placeholder={t.venuePlaceholder}
        value={form.venue}
        error={errors.venue}
        maxLength={60}
        testID="event-venue"
        onChangeText={(venue) => change({ venue })}
      />
      <Field label={t.neighborhood}>
        <ChipGroup
          options={cities[community.city].neighborhoods.map((name) => ({
            value: name,
            label: name,
          }))}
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
        maxLength={500}
        testID="event-description"
        onChangeText={(description) => change({ description })}
      />
      <View style={styles.pair}>
        <View style={styles.half}>
          <TextField
            label={t.capacity}
            value={form.capacity}
            error={errors.capacity}
            inputMode="numeric"
            testID="event-capacity"
            onChangeText={(text) => change({ capacity: text.replace(/\D/g, '').slice(0, 5) })}
          />
        </View>
        <View style={styles.half}>
          <TextField
            label={t.distance}
            placeholder={t.distancePlaceholder}
            suffix="km"
            value={form.distance}
            inputMode="decimal"
            testID="event-distance"
            onChangeText={(text) => change({ distance: cleanField('distance', 'run', text) })}
          />
        </View>
      </View>
      {selling?.isOpen && !selling.isReady ? (
        <Field label={t.sell} note={t.sellText}>
          <Button
            size="sm"
            variant="secondary"
            label={copy.sell.title}
            testID="event-sell"
            onPress={() => router.push('/sell')}
          />
        </Field>
      ) : selling?.isOpen ? (
        <Field
          label={t.price}
          note={
            isReal ? `${t.priceNote} ${t.priceFee(formatNumber(selling.feePercent))}` : t.priceNote
          }
        >
          <TextField
            hideLabel
            label={t.price}
            placeholder="0"
            suffix="R$"
            value={form.price}
            error={isReal ? errors.price : undefined}
            inputMode="numeric"
            testID="event-price-input"
            onChangeText={(text) => change({ price: text.replace(/\D/g, '').slice(0, 4) })}
          />
        </Field>
      ) : null}
      <Field label={t.level}>
        <ChipGroup
          options={levels}
          value={[form.level]}
          onToggle={(level) => change({ level })}
          accessibilityLabel={t.level}
          style={styles.edge}
          contentStyle={styles.edgeContent}
        />
      </Field>
    </Editor>
  );
}

const styles = StyleSheet.create({
  pair: { flexDirection: 'row', gap: space.md },
  half: { flex: 1 },
  edge: { marginHorizontal: -layout.gutter },
  edgeContent: { paddingHorizontal: layout.gutter },
});
