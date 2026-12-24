import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';

import { LoadError } from '@/components/feature/LoadError';
import { StoryViewer } from '@/components/feature/story/StoryViewer';
import { EmptyState, Screen, Skeleton } from '@/components/ui';
import { useStories } from '@/hooks/queries';
import { useGoBack } from '@/hooks/use-go-back';
import { copy } from '@/lib/copy';
import type { StoryView } from '@/services';
import { radius, ThemeScope } from '@/theme';

/** Always dark, like any screen built over a photo. */
export default function StoryScreen() {
  return (
    <ThemeScope scheme="dark">
      <StatusBar style="light" />
      <Story />
    </ThemeScope>
  );
}

function Story() {
  const router = useRouter();
  const goBack = useGoBack();
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const stories = useStories();
  // Watching a story moves it to the end of the row. The viewer keeps the order it opened with.
  const [queue, setQueue] = useState<StoryView[] | null>(null);
  if (!queue && stories.data) setQueue(stories.data);

  if (queue?.some((story) => story.userId === userId)) {
    return <StoryViewer stories={queue} firstUserId={userId} onClose={goBack} />;
  }
  return (
    <Screen name="story" header={{ onBack: goBack }} scroll={false}>
      {queue ? (
        <EmptyState
          title={copy.stories.missingTitle}
          text={copy.stories.missingText}
          cta={{ label: copy.common.goHome, onPress: () => router.dismissTo('/home') }}
        />
      ) : stories.isError ? (
        <LoadError onRetry={() => stories.refetch()} />
      ) : (
        <Skeleton height={560} round={radius.card} />
      )}
    </Screen>
  );
}
