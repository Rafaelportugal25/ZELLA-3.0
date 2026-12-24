import { Redirect, Stack } from 'expo-router';

import { AvatarPhotos } from '@/components/ui';
import { demoAvatars } from '@/lib/photos';
import { useIncomingMessages, useMe } from '@/hooks/queries';
import { useEntryRoute } from '@/hooks/use-entry-route';
import { useTheme } from '@/theme';

export { ErrorScreen as ErrorBoundary } from '@/components/feature/ErrorScreen';

/** Every screen in this group needs a signed-in person who finished the onboarding. */
export default function AppLayout() {
  const entry = useEntryRoute();
  const { colors } = useTheme();
  useIncomingMessages();
  const me = useMe().data;
  if (entry !== '/home') return <Redirect href={entry} />;
  return (
    <AvatarPhotos value={{ ...demoAvatars, [me?.id ?? '']: me?.photo }}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen
          name="story/[userId]"
          // Not a modal: on iOS it would cover the toasts.
          options={{ animation: 'fade', gestureEnabled: false }}
        />
        <Stack.Screen name="story/new" options={{ animation: 'fade' }} />
      </Stack>
    </AvatarPhotos>
  );
}
