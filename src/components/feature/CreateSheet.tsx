import type { Href } from 'expo-router';
import {
  CalendarPlus,
  Camera,
  ChevronRight,
  CirclePlus,
  Dumbbell,
  Medal,
  Timer,
  type LucideIcon,
} from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Card, Text, useSheet } from '@/components/ui';
import { useAppRouter } from '@/hooks/use-app-router';
import { useCommunities } from '@/hooks/queries';
import { copy } from '@/lib/copy';
import { useLive } from '@/store/live';
import { radius, space, useTheme } from '@/theme';

interface Option {
  id: 'workout' | 'live' | 'post' | 'achievement' | 'story' | 'event';
  icon: LucideIcon;
  href: Href;
}

const options: Option[] = [
  { id: 'workout', icon: Dumbbell, href: '/activity/new' },
  { id: 'live', icon: Timer, href: '/activity/live' },
  { id: 'post', icon: Camera, href: '/post/new' },
  { id: 'achievement', icon: Medal, href: '/achievement/new' },
  { id: 'story', icon: CirclePlus, href: '/story/new' },
  { id: 'event', icon: CalendarPlus, href: '/event/new' },
];

/** Content of the "+" sheet. Only who founded a community creates events. */
function CreateSheet({ isFounder }: { isFounder: boolean }) {
  const router = useAppRouter();
  const { colors } = useTheme();
  const { closeSheet } = useSheet();
  const isRecording = useLive((s) => s.session !== null);
  const textOf = (id: Option['id']) =>
    id === 'live' && isRecording ? copy.create.live.ongoing : copy.create[id].text;
  return (
    <View style={styles.list}>
      <Text color="muted" style={styles.subtitle}>
        {copy.create.subtitle}
      </Text>
      {options
        .filter(({ id }) => id !== 'event' || isFounder)
        .map(({ id, icon: Icon, href }) => (
          <Card
            key={id}
            testID={`create-${id}`}
            accessibilityLabel={`${copy.create[id].title}. ${textOf(id)}`}
            onPress={() => closeSheet(() => router.push(href))}
            style={styles.card}
          >
            <View style={[styles.icon, { backgroundColor: colors.track }]}>
              <Icon size={22} color={colors.ink} strokeWidth={1.75} />
            </View>
            <View style={styles.text}>
              <Text variant="headline">{copy.create[id].title}</Text>
              <Text variant="callout" color="muted">
                {textOf(id)}
              </Text>
            </View>
            <ChevronRight size={20} color={colors.muted} strokeWidth={1.75} />
          </Card>
        ))}
    </View>
  );
}

export function useCreateSheet() {
  const { openSheet } = useSheet();
  // Known before the sheet opens, so its options do not move.
  const isFounder = useCommunities({ mine: true }).data?.some((c) => c.role === 'founder') ?? false;
  return () => openSheet(<CreateSheet isFounder={isFounder} />, { title: copy.create.title });
}

const styles = StyleSheet.create({
  list: { gap: space.sm },
  subtitle: { marginBottom: space.sm },
  card: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  icon: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: 2 },
});
