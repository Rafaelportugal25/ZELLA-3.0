import { Redirect } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { BirthDateField, Underage } from '@/components/feature/AuthParts';
import { Button, Screen, Text, useToast } from '@/components/ui';
import { useEnter, useSetBirthDate, useSignOut } from '@/hooks/use-auth';
import { BirthForm, formErrors } from '@/lib/auth-forms';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { isServiceError } from '@/services';
import { closeAgeGate, isAgeGateClosed } from '@/store/age-gate';
import { useSession } from '@/store/session';
import { space } from '@/theme';

const t = copy.auth.birth;

/** Who came through Apple or Google, which do not tell it. */
export default function BirthDateScreen() {
  const enter = useEnter();
  const { showToast } = useToast();
  const needed = useSession((s) => s.userId !== null && s.needsBirthDate);
  const { mutateAsync: save, isPending } = useSetBirthDate();
  const { mutate: signOut } = useSignOut();
  const [birthDate, setBirthDate] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [closed, setClosed] = useState(isAgeGateClosed);

  if (closed) return <Underage />;
  if (!needed) return <Redirect href="/" />;

  const submit = () => {
    setSubmitted(true);
    const form = BirthForm.safeParse({ birthDate });
    if (!form.success || isPending) return;
    // Not in the options of the mutation: they are skipped if this screen goes away with the account.
    save(form.data.birthDate).then(
      () => enter('/'),
      (error: unknown) => {
        if (!isServiceError(error, 'underage')) return showToast(errorText(error), 'error');
        closeAgeGate();
        setClosed(true);
        enter('/birth-date');
      },
    );
  };
  return (
    <Screen
      name="birth-date"
      header={{ title: t.title, onBack: () => signOut(false, { onSuccess: () => enter('/') }) }}
      contentStyle={styles.page}
    >
      <Text color="muted">{t.text}</Text>
      <BirthDateField
        value={birthDate}
        onChange={setBirthDate}
        error={submitted ? formErrors(BirthForm, { birthDate }).birthDate : undefined}
        onSubmit={submit}
      />
      <Button
        full
        variant="primary"
        size="lg"
        label={t.save}
        loading={isPending}
        testID="birth-submit"
        onPress={submit}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({ page: { gap: space.xl, paddingBottom: space.xxxl } });
