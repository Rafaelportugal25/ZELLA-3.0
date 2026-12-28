import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { Appeals } from '@/components/feature/admin/Appeals';
import { Factor } from '@/components/feature/settings/Factor';
import { History } from '@/components/feature/admin/History';
import { NewsDesk } from '@/components/feature/admin/NewsDesk';
import { Queue } from '@/components/feature/admin/Queue';
import { LoadError } from '@/components/feature/LoadError';
import { EmptyState, Screen, SegmentedControl, Skeleton } from '@/components/ui';
import { useMe } from '@/hooks/queries';
import { useFactor } from '@/hooks/use-auth';
import { useGoBack } from '@/hooks/use-go-back';
import { copy } from '@/lib/copy';
import { space } from '@/theme';

const t = copy.admin;
type Tab = keyof typeof t.tabs;
const TABS = (Object.keys(t.tabs) as Tab[]).map((value) => ({ value, label: t.tabs[value] }));
const PARTS = { queue: Queue, appeals: Appeals, news: NewsDesk, log: History };

/** The panel of the team. The server asks for the role and the second factor at every call. */
export default function AdminScreen() {
  const goBack = useGoBack('/settings');
  const me = useMe();
  const isStaff = me.data?.isStaff ?? false;
  const factor = useFactor(isStaff);
  const [tab, setTab] = useState<Tab>('queue');
  const Part = PARTS[tab];
  const broken = me.isError ? me : factor.isError ? factor : null;
  return (
    <Screen name="admin" header={{ title: t.title, onBack: goBack }} contentStyle={styles.page}>
      {broken ? (
        <LoadError onRetry={() => broken.refetch()} />
      ) : me.data && !isStaff ? (
        <EmptyState {...t.closed} />
      ) : !factor.data ? (
        <Skeleton height={200} />
      ) : factor.data === 'ready' ? (
        <>
          <SegmentedControl
            options={TABS}
            value={tab}
            onChange={setTab}
            accessibilityLabel={t.tabsLabel}
          />
          <Part />
        </>
      ) : (
        <Factor isNew={factor.data === 'setup'} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({ page: { gap: space.xl } });
