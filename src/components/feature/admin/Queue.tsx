import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  Button,
  Card,
  OptionChips,
  Photo,
  Text,
  TextField,
  useSheet,
  useToast,
} from '@/components/ui';
import { useDecide, useReported } from '@/hooks/queries';
import { copy } from '@/lib/copy';
import { timeAgo } from '@/lib/dates';
import { errorText } from '@/lib/errors';
import type { ModerationAction, Reported } from '@/services';
import { radius, space } from '@/theme';

import { Part } from './Part';

const t = copy.admin;

/** What was reported, the most serious first. */
export function Queue() {
  return (
    <Part query={useReported()} empty={t.empty}>
      {(item) => <ReportedCard key={`${item.target}${item.id}`} item={item} />}
    </Part>
  );
}

function ReportedCard({ item }: { item: Reported }) {
  const { openSheet } = useSheet();
  const { target, id, total, since, reasons, details, urgent, state, text, images, subject } = item;
  return (
    <Card style={styles.card} testID={`reported-${id}`}>
      <Text variant="headline">
        {[t.targets[target], subject?.name].filter(Boolean).join(' · ')}
      </Text>
      <Text variant="callout" color={urgent ? 'danger' : 'muted'}>
        {[
          urgent ? t.urgent : null,
          t.total(total),
          timeAgo(since),
          state ? (t.states[state] ?? state) : t.erased,
        ]
          .filter(Boolean)
          .join(' · ')}
      </Text>
      <Text>{reasons.map((reason) => copy.report.reasons[reason]).join(', ')}</Text>
      {text ? <Text selectable>{`“${text}”`}</Text> : null}
      {images.length > 0 ? (
        <View style={styles.images}>
          {images.map((image) => (
            <View key={image} style={styles.image}>
              <Photo seed={image} sport="run" thumb />
            </View>
          ))}
        </View>
      ) : null}
      {details.map((detail) => (
        <Text key={detail} color="muted">
          {t.said(detail)}
        </Text>
      ))}
      {subject ? (
        <Text variant="callout" color="muted">
          {[t.states[subject.status], t.before(subject.decisions)].filter(Boolean).join(' · ')}
        </Text>
      ) : null}
      <Button
        size="sm"
        variant="primary"
        label={t.decide}
        testID={`decide-${id}`}
        onPress={() => openSheet(<DecideForm item={item} />, { title: t.decide })}
      />
    </Card>
  );
}

const DAYS = ['7', '30', '365'] as const;

function DecideForm({ item }: { item: Reported }) {
  const { closeSheet } = useSheet();
  const { showToast } = useToast();
  const { mutate: decide, isPending } = useDecide();
  const isSuspended = item.subject?.status === 'suspended';
  const options: ModerationAction[] = [
    'dismiss',
    ...(item.subject ? (['warn'] as const) : []),
    ...(item.target !== 'profile' && item.state && item.state !== 'removed'
      ? (['remove'] as const)
      : []),
    ...(item.state === 'removed' ? (['restore'] as const) : []),
    ...(item.subject ? [isSuspended ? ('reinstate' as const) : ('suspend' as const)] : []),
  ];
  const [action, setAction] = useState<ModerationAction>('dismiss');
  const [days, setDays] = useState<(typeof DAYS)[number]>('7');
  const [note, setNote] = useState('');
  const isTold = action === 'warn' || action === 'remove' || action === 'suspend';
  return (
    <View style={styles.sheet}>
      <OptionChips
        id="action"
        label={t.action}
        options={options}
        names={t.actions}
        value={action}
        onChange={setAction}
      />
      {action === 'suspend' ? (
        <OptionChips
          id="days"
          label={t.days}
          options={DAYS}
          names={t.daysOptions}
          value={days}
          onChange={setDays}
        />
      ) : null}
      {isTold ? (
        <TextField
          multiline
          label={t.note}
          placeholder={t.noteHint}
          value={note}
          maxLength={500}
          testID="decide-note"
          onChangeText={setNote}
        />
      ) : null}
      <Button
        full
        size="lg"
        variant={isTold ? 'danger' : 'primary'}
        label={t.save}
        loading={isPending}
        // Nobody loses something without knowing why.
        disabled={isTold && note.trim().length < 3}
        testID="decide-save"
        onPress={() =>
          decide(
            {
              target: item.target,
              id: item.id,
              action,
              note: isTold ? note.trim() : undefined,
              days: action === 'suspend' ? Number(days) : undefined,
            },
            {
              onSuccess: () => closeSheet(() => showToast(t.saved)),
              onError: (error) => showToast(errorText(error), 'error'),
            },
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md, alignItems: 'flex-start' },
  images: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  image: { width: 96, height: 96, borderRadius: radius.md, overflow: 'hidden' },
  sheet: { gap: space.xl },
});
