import { Tabs } from 'expo-router/js-tabs';

import { useCreateSheet } from '@/components/feature/CreateSheet';
import { TabBar } from '@/components/ui';
import { copy } from '@/lib/copy';

export default function TabsLayout() {
  const openCreateSheet = useCreateSheet();
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="home/index" options={{ title: copy.tabs.home }} />
      <Tabs.Screen name="events/index" options={{ title: copy.tabs.events }} />
      <Tabs.Screen
        name="create"
        options={{ title: copy.tabs.create }}
        listeners={{
          tabPress: (event) => {
            event.preventDefault();
            openCreateSheet();
          },
        }}
      />
      <Tabs.Screen name="communities/index" options={{ title: copy.tabs.communities }} />
      <Tabs.Screen name="plan/index" options={{ title: copy.tabs.plan }} />
    </Tabs>
  );
}
