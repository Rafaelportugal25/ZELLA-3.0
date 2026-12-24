import { StyleSheet, View } from 'react-native';

import { Button, Text } from '@/components/ui';
import { useAgenda } from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { copy } from '@/lib/copy';
import { space } from '@/theme';

import { EventRow } from '../event/EventCards';
import { LoadError } from '../LoadError';

const t = copy.profile;
const MAX = 3;

/** The next events I confirmed. All of them are in the agenda. */
export function NextEvents() {
  const router = useAppRouter();
  const today = new Date().setHours(0, 0, 0, 0);
  const agenda = useAgenda();
  const events = (agenda.data ?? []).filter(
    (event) => event.isGoing && new Date(event.startsAt).getTime() >= today,
  );
  if (agenda.isError) return <LoadError onRetry={() => agenda.refetch()} />;
  if (events.length === 0) return null;
  return (
    <View style={styles.list} testID="next-events">
      <Text variant="headline" accessibilityRole="header">
        {t.next}
      </Text>
      {events.slice(0, MAX).map((event) => (
        <EventRow key={event.id} event={event} />
      ))}
      <Button
        size="sm"
        variant="secondary"
        label={t.seeAgenda}
        testID="profile-agenda"
        onPress={() => router.push('/agenda')}
      />
    </View>
  );
}

const styles = StyleSheet.create({ list: { gap: space.sm } });
