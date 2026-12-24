import { Redirect } from 'expo-router';

import { useEntryRoute } from '@/hooks/use-entry-route';

export default function Index() {
  return <Redirect href={useEntryRoute()} />;
}
