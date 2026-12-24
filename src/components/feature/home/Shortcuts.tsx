import { isSameDay } from 'date-fns';
import { CalendarDays, Target, UsersRound, UserRoundPlus } from 'lucide-react-native';

import { QuickGrid, type QuickItem } from '@/components/ui';
import { useAgenda, useChallenges, useCommunities, useRequests } from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { percentText } from '@/lib/communities';
import { copy } from '@/lib/copy';
import { formatDay, formatTime } from '@/lib/dates';

const t = copy.shortcuts;

/** What is waiting for the person, two by two. A block only shows up when it has where to go. */
export function Shortcuts() {
  const router = useAppRouter();
  const now = new Date();
  const event = useAgenda().data?.find((one) => new Date(one.startsAt) >= now);
  const challenge = useChallenges().data?.find((one) => one.joined && !one.isOver);
  const requests = useRequests().data?.length;
  const community = useCommunities({ mine: true }).data?.[0];
  const items: QuickItem[] = [];
  if (event) {
    const when = isSameDay(new Date(event.startsAt), now)
      ? t.todayAt(formatTime(event.startsAt))
      : formatDay(event.startsAt);
    items.push({
      id: 'event',
      icon: CalendarDays,
      title: t.event(when),
      note: event.name,
      onPress: () => router.push(`/event/${event.id}`),
    });
  }
  if (challenge) {
    items.push({
      id: 'challenge',
      icon: Target,
      title: `${t.challenge} ${percentText(challenge.myProgress, challenge.goal)}`,
      note: challenge.title,
      onPress: () => router.push(`/challenge/${challenge.id}`),
    });
  }
  if (requests !== undefined) {
    items.push({
      id: 'requests',
      icon: UserRoundPlus,
      title: requests > 0 ? t.requests(requests) : t.noRequests,
      note: requests > 0 ? t.requestsNote : t.noRequestsNote,
      onPress: () => router.push('/people'),
    });
  }
  if (community) {
    items.push({
      id: 'community',
      icon: UsersRound,
      title: community.name,
      note: copy.tabs.communities,
      onPress: () => router.push(`/community/${community.id}`),
    });
  }
  return items.length > 0 ? <QuickGrid id="quick" items={items} featured="event" /> : null;
}
