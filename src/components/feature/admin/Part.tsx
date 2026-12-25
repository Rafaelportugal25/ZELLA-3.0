import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';

import { LoadError } from '@/components/feature/LoadError';
import { EmptyState, Skeleton } from '@/components/ui';

/** One list of the panel: loading, failed, empty or full. */
export function Part<Item>({
  query,
  empty,
  children,
}: {
  query: UseQueryResult<Item[]>;
  empty: { title: string; text: string };
  children: (item: Item) => ReactNode;
}) {
  if (query.data) {
    return query.data.length === 0 ? <EmptyState {...empty} /> : query.data.map(children);
  }
  if (query.isError) return <LoadError onRetry={() => query.refetch()} />;
  return <Skeleton height={160} />;
}
