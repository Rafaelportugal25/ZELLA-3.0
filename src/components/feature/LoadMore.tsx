import { Button } from '@/components/ui';
import { copy } from '@/lib/copy';

interface LoadMoreProps {
  list: { hasNextPage: boolean; isFetchingNextPage: boolean; fetchNextPage: () => unknown };
  label?: string;
}

/** The next page of a list that is not a feed. Nothing shows when there is none. */
export function LoadMore({ list, label = copy.common.more }: LoadMoreProps) {
  if (!list.hasNextPage) return null;
  return (
    <Button
      full
      variant="ghost"
      label={label}
      loading={list.isFetchingNextPage}
      testID="load-more"
      onPress={() => void list.fetchNextPage()}
    />
  );
}
