import { Redirect } from 'expo-router';
import { StyleSheet } from 'react-native';

import { Factor } from '@/components/feature/settings/Factor';
import { Screen } from '@/components/ui';
import { useEnter, useSignOut } from '@/hooks/use-auth';
import { copy } from '@/lib/copy';
import { useSession } from '@/store/session';
import { space } from '@/theme';

/** The password was right. Nothing opens before the code of the second factor. */
export default function CodeScreen() {
  const enter = useEnter();
  const needed = useSession((s) => s.userId !== null && s.needsCode);
  const isRecovering = useSession((s) => s.isRecovering);
  const { mutate: signOut } = useSignOut();
  const next = isRecovering ? '/new-password' : '/';
  if (!needed) return <Redirect href={next} />;
  return (
    <Screen
      name="code"
      header={{
        title: copy.auth.factor.title,
        onBack: () => signOut(false, { onSuccess: () => enter('/') }),
      }}
      contentStyle={styles.page}
    >
      <Factor isNew={false} />
    </Screen>
  );
}

const styles = StyleSheet.create({ page: { gap: space.xl, paddingBottom: space.xxxl } });
