import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, ProgressBar, Screen, Text } from '@/components/ui';
import { useAppRouter } from '@/hooks/use-app-router';
import { copy } from '@/lib/copy';
import { ONBOARDING_STEPS, useOnboarding } from '@/store/onboarding';
import { space } from '@/theme';

const t = copy.onboarding;

/** Goes to the next step and remembers it, so the person can resume from there. */
export function useNextStep(step: number) {
  const router = useAppRouter();
  return () => {
    useOnboarding.setState((s) => ({ step: Math.max(s.step, step + 1) }));
    router.push(`/onboarding/${step + 1}`);
  };
}

interface StepLayoutProps {
  step: number;
  title: string;
  text: string;
  children: ReactNode;
  onNext: () => void;
  nextLabel?: string;
  canContinue?: boolean;
  onSkip?: () => void;
}

export function StepLayout({
  step,
  title,
  text,
  children,
  onNext,
  nextLabel = t.next,
  canContinue = true,
  onSkip,
}: StepLayoutProps) {
  const router = useAppRouter();
  const back = () =>
    router.canGoBack() ? router.back() : router.replace(`/onboarding/${step - 1}`);
  return (
    <Screen
      name="onboarding"
      header={{
        onBack: step > 1 ? back : undefined,
        center: (
          <ProgressBar
            label={t.progress(step, ONBOARDING_STEPS)}
            from={(step - 1) / ONBOARDING_STEPS}
            value={step / ONBOARDING_STEPS}
          />
        ),
        actions: onSkip ? (
          <Button size="sm" variant="ghost" label={t.skip} testID="step-skip" onPress={onSkip} />
        ) : undefined,
      }}
      contentStyle={styles.page}
      footer={
        <Button
          variant="primary"
          full
          size="lg"
          label={nextLabel}
          disabled={!canContinue}
          testID="step-next"
          onPress={onNext}
        />
      }
    >
      <View style={styles.intro} testID={`step-${step}`}>
        <Text variant="callout" color="muted">
          {t.progress(step, ONBOARDING_STEPS)}
        </Text>
        <Text variant="title">{title}</Text>
        <Text color="muted">{text}</Text>
      </View>
      {children}
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { gap: space.xxl },
  intro: { gap: space.xs, paddingTop: space.sm },
});
