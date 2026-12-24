import { Stack } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Screen, Skeleton, Text } from '@/components/ui';
import { useMe } from '@/hooks/queries';
import { useOnce } from '@/hooks/use-once';
import { copy } from '@/lib/copy';
import type { UserView } from '@/services';
import { radius, space } from '@/theme';

import { LoadError } from '../LoadError';
import { useLeaveGuard } from './use-leave-guard';

interface EditorProps {
  name: string;
  title: string;
  /** Something was filled in, so leaving asks first. */
  dirty: boolean;
  canPublish?: boolean;
  /** False while pressing only shows what is wrong. */
  isValid?: boolean;
  publishing: boolean;
  publishLabel?: string;
  onPublish: () => void;
  children: ReactNode;
}

/** Frame of the forms that publish something. */
export function Editor({
  name,
  title,
  dirty,
  canPublish = true,
  isValid = true,
  publishing,
  publishLabel = copy.editor.publish,
  onPublish,
  children,
}: EditorProps) {
  const leave = useLeaveGuard(dirty);
  const once = useOnce(300);
  return (
    <Screen
      name={name}
      header={{ title, onBack: leave }}
      contentStyle={styles.page}
      footer={
        <Button
          variant="primary"
          full
          size="lg"
          label={publishLabel}
          disabled={!canPublish}
          loading={publishing}
          testID="publish"
          onPress={() => (isValid ? once(onPublish) : onPublish())}
        />
      }
    >
      <Stack.Screen options={{ gestureEnabled: !dirty }} />
      {children}
    </Screen>
  );
}

/** The forms start from the sports and the neighborhood of the person. */
export function WithMe({
  name,
  title,
  children,
}: {
  name: string;
  title: string;
  children: (me: UserView) => ReactNode;
}) {
  const me = useMe();
  const leave = useLeaveGuard(false);
  if (me.data) return children(me.data);
  return (
    <Screen name={name} header={{ title, onBack: leave }} contentStyle={styles.page}>
      {me.isError ? (
        <LoadError onRetry={() => me.refetch()} />
      ) : (
        <>
          <Skeleton height={72} round={radius.lg} />
          <Skeleton height={46} round={radius.pill} />
          <Skeleton height={220} round={radius.lg} />
        </>
      )}
    </Screen>
  );
}

export function Field({
  label,
  note,
  children,
}: {
  label: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.field}>
      <Text variant="headline" style={styles.label}>
        {label}
      </Text>
      {children}
      {note ? (
        <Text variant="callout" color="muted">
          {note}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: space.xxl },
  field: { gap: space.sm },
  label: { fontSize: 14, lineHeight: 18 },
});
