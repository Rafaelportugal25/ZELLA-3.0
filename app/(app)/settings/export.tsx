import { Lock } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { Button, Screen, Text, TextField, useToast } from '@/components/ui';
import { useExportData, useIsReal } from '@/hooks/use-auth';
import { useGoBack } from '@/hooks/use-go-back';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { saveTextFile } from '@/lib/save-file';
import { isServiceError } from '@/services';
import { space } from '@/theme';

const t = copy.settings;

/** Asks for the password: the file has the whole life of the person in the app. */
export default function ExportScreen() {
  const goBack = useGoBack('/settings');
  const isReal = useIsReal();
  const { showToast } = useToast();
  const { mutateAsync: exportData, isPending } = useExportData();
  const [password, setPassword] = useState('');
  const [isWrong, setIsWrong] = useState(false);
  const submit = async () => {
    if (isPending) return;
    try {
      await saveTextFile(t.exportFile, await exportData(password), 'application/json');
      showToast(t.exported);
      goBack();
    } catch (error) {
      if (isServiceError(error, 'invalid_credentials')) setIsWrong(true);
      else showToast(errorText(error), 'error');
    }
  };
  return (
    <Screen
      name="export"
      header={{ title: t.export.title, onBack: goBack }}
      contentStyle={styles.page}
    >
      <Text>{t.export.text}</Text>
      <Text color="muted">{t.export.hint}</Text>
      {isReal ? (
        <>
          <TextField
            floating
            secure
            label={t.deletion.password}
            icon={Lock}
            placeholder={t.deletion.passwordPlaceholder}
            value={password}
            onChangeText={(text) => {
              setIsWrong(false);
              setPassword(text);
            }}
            error={isWrong ? copy.auth.newPassword.wrong : undefined}
            autoCapitalize="none"
            autoComplete="current-password"
            returnKeyType="go"
            onSubmitEditing={() => void submit()}
            testID="export-password"
          />
          <Text variant="callout" color="muted">
            {t.deletion.provider}
          </Text>
        </>
      ) : null}
      <Button
        full
        size="lg"
        variant="primary"
        label={t.export.action}
        loading={isPending}
        testID="export-confirm"
        onPress={() => void submit()}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({ page: { gap: space.xl, paddingBottom: space.xxxl } });
