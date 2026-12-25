import { useLocalSearchParams } from 'expo-router';
import { BadgeCheck, Hourglass } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { LoadError } from '@/components/feature/LoadError';
import { Button, Card, Screen, Skeleton, Text, useToast } from '@/components/ui';
import { useSelling, useStartSelling } from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { useGoBack } from '@/hooks/use-go-back';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { formatNumber } from '@/lib/format';
import { openPage } from '@/lib/open-page';
import { radius, space, useTheme } from '@/theme';

const t = copy.sell;

/** Where who organizes registers to receive. The documents go to Stripe, never through here. */
export default function SellScreen() {
  const router = useAppRouter();
  const goBack = useGoBack('/events');
  const { back } = useLocalSearchParams<{ back?: string }>();
  const { showToast } = useToast();
  const { colors } = useTheme();
  const selling = useSelling();
  const { mutateAsync: start, isPending } = useStartSelling();
  const isBack = back === '1';
  const go = () =>
    start(undefined)
      .then(({ url }) => (url ? openPage(url) : undefined))
      .catch((error: unknown) => showToast(errorText(error), 'error'));
  const state = selling.data;
  const Icon = state?.isReady ? BadgeCheck : Hourglass;
  const note = state?.isReady ? t.ready : isBack ? t.waiting : null;
  return (
    <Screen
      name="sell"
      header={{ title: t.title, onBack: goBack }}
      contentStyle={styles.page}
      footer={
        !state?.isOpen ? null : state.isReady ? (
          <Button
            variant="primary"
            full
            size="lg"
            label={t.create}
            testID="sell-create"
            onPress={() => router.push('/event/new')}
          />
        ) : (
          <Button
            variant="primary"
            full
            size="lg"
            label={isBack ? t.more : t.go}
            loading={isPending}
            testID="sell-go"
            onPress={() => void go()}
          />
        )
      }
    >
      {!state ? (
        selling.isError ? (
          <LoadError onRetry={() => selling.refetch()} />
        ) : (
          <Skeleton height={240} round={radius.lg} />
        )
      ) : (
        <>
          <Text color="muted">{state.isOpen ? t.text : t.closed}</Text>
          {note ? (
            <Card style={styles.note} testID="sell-state">
              <Icon size={24} color={colors.blueText} strokeWidth={1.75} />
              <View style={styles.flex}>
                <Text variant="headline">{note.title}</Text>
                <Text variant="callout" color="muted">
                  {note.text}
                </Text>
              </View>
            </Card>
          ) : null}
          {t.rules.map(({ title, text }) => (
            <View key={title} style={styles.rule}>
              <Text variant="headline">{title}</Text>
              <Text color="muted">{text(formatNumber(state.feePercent))}</Text>
            </View>
          ))}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { gap: space.xl },
  note: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  rule: { gap: space.xs },
});
