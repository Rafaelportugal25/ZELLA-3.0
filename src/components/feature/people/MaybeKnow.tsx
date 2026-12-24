import { ScrollView, StyleSheet, View } from 'react-native';

import { Avatar, Button, Card, PressableScale, Text } from '@/components/ui';
import { sports } from '@/data/sports';
import { useSuggestions } from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { copy } from '@/lib/copy';
import { layout, space } from '@/theme';

import { ConnectButton } from './PersonCard';

const t = copy.people;
const COUNT = 6;

/** Row of suggestions in the middle of the feed. */
export function MaybeKnow() {
  const router = useAppRouter();
  const people = useSuggestions().data?.slice(0, COUNT) ?? [];
  if (people.length === 0) return null;
  return (
    <View style={styles.root} testID="maybe-know">
      <View style={styles.header}>
        <Text variant="headline" style={styles.flex}>
          {t.maybeKnow}
        </Text>
        <Button
          size="sm"
          variant="ghost"
          label={t.seeAll}
          testID="see-people"
          onPress={() => router.push('/people')}
        />
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.scroll}
        contentContainerStyle={styles.row}
      >
        {people.map((user) => {
          const text = `${sports[user.sports[0]].name} · ${user.neighborhood}`;
          return (
            <Card key={user.id} style={styles.card}>
              <PressableScale
                onPress={() => router.push(`/profile/${user.id}`)}
                accessibilityLabel={`${user.name}. ${text}`}
                style={styles.person}
              >
                <Avatar id={user.id} name={user.name} size="lg" />
                <Text variant="headline" numberOfLines={1}>
                  {user.name}
                </Text>
                <Text variant="callout" color="muted" align="center" numberOfLines={2}>
                  {text}
                </Text>
              </PressableScale>
              <ConnectButton full user={user} />
            </Card>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  root: { gap: space.sm },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  scroll: { marginHorizontal: -layout.gutter, flexGrow: 0 },
  row: { paddingHorizontal: layout.gutter, gap: space.md },
  card: { width: 176, gap: space.md, justifyContent: 'space-between' },
  person: { alignItems: 'center', gap: space.xs },
});
