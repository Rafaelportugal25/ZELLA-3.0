import { useState } from 'react';

import { Button, QrCode, Text, TextField, useToast } from '@/components/ui';
import { useConfirmFactor, useDropFactor, useStartFactor } from '@/hooks/use-auth';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { isServiceError } from '@/services';

const t = copy.auth.factor;

/** The six numbers of the authenticator app. */
export function CodeField({
  value,
  onChange,
  isWrong,
  onSubmit,
}: {
  value: string;
  onChange: (code: string) => void;
  isWrong: boolean;
  onSubmit?: () => void;
}) {
  return (
    <TextField
      label={t.field}
      value={value}
      error={isWrong ? t.wrong : undefined}
      inputMode="numeric"
      autoComplete="one-time-code"
      maxLength={6}
      testID="factor-code"
      onSubmitEditing={onSubmit}
      onChangeText={(text) => onChange(text.replace(/\D/g, ''))}
    />
  );
}

/** Asks for the code and does something with it. */
export function CodeForm({
  label,
  isDanger = false,
  isPending,
  onSubmit,
}: {
  label: string;
  isDanger?: boolean;
  isPending: boolean;
  onSubmit: (code: string) => Promise<unknown>;
}) {
  const { showToast } = useToast();
  const [code, setCode] = useState('');
  const [isWrong, setIsWrong] = useState(false);
  const submit = () => {
    if (code.length !== 6 || isPending) return;
    onSubmit(code).catch((error: unknown) =>
      isServiceError(error, 'invalid_credentials')
        ? setIsWrong(true)
        : showToast(errorText(error), 'error'),
    );
  };
  return (
    <>
      <CodeField
        value={code}
        isWrong={isWrong}
        onSubmit={submit}
        onChange={(text) => {
          setIsWrong(false);
          setCode(text);
        }}
      />
      <Button
        full
        variant={isDanger ? 'danger' : 'primary'}
        size="lg"
        label={label}
        loading={isPending}
        disabled={code.length !== 6}
        testID="factor-confirm"
        onPress={submit}
      />
    </>
  );
}

/** The second factor: created the first time, then asked once for each session. */
export function Factor({ isNew, onDone }: { isNew: boolean; onDone?: () => void }) {
  const { showToast } = useToast();
  const { mutate: start, data: created, isPending: isStarting } = useStartFactor();
  const { mutateAsync: confirm, isPending } = useConfirmFactor();
  return (
    <>
      <Text variant="title" accessibilityRole="header">
        {isNew ? t.setup : t.code}
      </Text>
      <Text color="muted">{!isNew ? t.codeText : created ? t.how : t.setupText}</Text>
      {isNew && !created ? (
        <Button
          full
          variant="primary"
          size="lg"
          label={t.start}
          loading={isStarting}
          testID="factor-start"
          onPress={() =>
            start(undefined, { onError: (error) => showToast(errorText(error), 'error') })
          }
        />
      ) : (
        <>
          {created ? (
            <>
              <QrCode data={created.uri} accessibilityLabel={t.qr} />
              <Text color="muted" align="center">
                {t.secret}
              </Text>
              <Text variant="headline" align="center" selectable testID="factor-secret">
                {created.secret}
              </Text>
              <Text color="muted">{t.lost}</Text>
            </>
          ) : null}
          <CodeForm
            label={t.confirm}
            isPending={isPending}
            onSubmit={(code) => confirm({ code, id: created?.id }).then(onDone)}
          />
        </>
      )}
    </>
  );
}

/** The account is protected: says so, and lets the person turn it off with one more code. */
export function FactorOn({ onDone }: { onDone: () => void }) {
  const { mutateAsync: drop, isPending } = useDropFactor();
  return (
    <>
      <Text variant="title" accessibilityRole="header">
        {t.on}
      </Text>
      <Text color="muted">{t.onText}</Text>
      <Text color="muted">{t.off}</Text>
      <CodeForm
        isDanger
        label={t.drop}
        isPending={isPending}
        onSubmit={(code) => drop(code).then(onDone)}
      />
    </>
  );
}
