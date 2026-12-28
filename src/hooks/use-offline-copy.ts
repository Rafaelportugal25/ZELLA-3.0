import { useQueryClient } from '@tanstack/react-query';
import { persistQueryClient } from '@tanstack/react-query-persist-client';
import { useEffect } from 'react';

import { useToast } from '@/components/ui';
import { copy } from '@/lib/copy';
import { offlineCopy, withoutPrivate } from '@/lib/offline-copy';
import { isServiceError } from '@/services';
import { useSession } from '@/store/session';

import { useIsReal } from './use-auth';

const DAY_MS = 24 * 60 * 60 * 1000;
const TELL_EVERY_MS = 60_000;

/**
 * What opens without internet. Messages, health, hours of training and door codes never stay in the
 * phone: see `withoutPrivate`. The overview of the plan is out because it is made of the recovery.
 */
const KEPT = new Set([
  'me',
  'user',
  'feed',
  'stories',
  'events',
  'event',
  'agenda',
  'communities',
  'community',
  'communityPosts',
  'challenges',
  'network',
  'notifications',
  'activities',
  'userPosts',
  'week',
  'planDays',
  'streak',
  'xp',
]);

/** A real account opens with the last content even without internet, and says that it did. */
export function useOfflineCopy() {
  const client = useQueryClient();
  const { showToast } = useToast();
  const isReal = useIsReal();
  const userId = useSession((s) => s.userId);

  useEffect(() => {
    if (!isReal) return;
    const [stop, restored] = persistQueryClient({
      queryClient: client,
      persister: offlineCopy,
      maxAge: DAY_MS,
      // The copy of another person, or of another version, is thrown away.
      buster: `2:${userId}`,
      dehydrateOptions: {
        serializeData: withoutPrivate,
        shouldDehydrateQuery: ({ queryKey, state }) =>
          state.status === 'success' && KEPT.has(String(queryKey[0])),
      },
    });
    // The copy only fills the screen while the fresh content is on its way.
    void restored.then(() => client.invalidateQueries());
    return stop;
  }, [client, isReal, userId]);

  useEffect(() => {
    if (!isReal) return;
    let last = 0;
    return client.getQueryCache().subscribe(({ type, query }) => {
      const { error, data, fetchStatus } = query.state;
      if (type !== 'updated' || fetchStatus !== 'idle' || data === undefined) return;
      if (!isServiceError(error, 'network') || Date.now() - last < TELL_EVERY_MS) return;
      last = Date.now();
      showToast(copy.common.offline);
    });
  }, [client, isReal, showToast]);
}
