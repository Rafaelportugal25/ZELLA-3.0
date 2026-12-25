import { useState } from 'react';

import { Button, QrCode, Text, TextField, useToast } from '@/components/ui';
import { useConfirmFactor, useStartFactor } from '@/hooks/queries';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { isServiceError } from '@/services';

const t = copy.admin.factor;

/** The second factor: created the first time, then asked once for each session. */
export function Factor({ isNew }: { isNew: boolean }) {
  const { showToast } = useToast();
  const { mutate: start, data: created, isPending: isStarting } = useStartFactor();
  const { mutate: confirm, isPending } = useConfirmFactor();
  const [code, setCode] = useState('');
  const [isWrong, setIsWrong] = useState(false);
  const submit = () => {
    if (code.length !== 6 || isPending) return;
    confirm(
      { code, id: created?.id },
      {
        onError: (error) =>
          isServiceError(error, 'invalid_credentials')
            ? setIsWrong(true)
            : showToast(errorText(error), 'error'),
      },
    );
  };
  return (
    <>
      <Text variant="title" accessibilityRole="header">
        {isNew ? t.setup : t.code}
      </Text>
      <Text color="muted">{isNew ? t.setupText : t.codeText}</Text>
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
            </>
          ) : null}
          <TextField
            label={t.field}
            value={code}
            error={isWrong ? t.wrong : undefined}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            testID="factor-code"
            onSubmitEditing={submit}
            onChangeText={(text) => {
              setIsWrong(false);
              setCode(text.replace(/\D/g, ''));
            }}
          />
          <Button
            full
            variant="primary"
            size="lg"
            label={t.confirm}
            loading={isPending}
            disabled={code.length !== 6}
            testID="factor-confirm"
            onPress={submit}
          />
        </>
      )}
    </>
  );
}
