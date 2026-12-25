import { CalendarDays } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import {
  BrandMark,
  Button,
  EmptyState,
  GoogleMark,
  Screen,
  Text,
  TextField,
  useSheet,
} from '@/components/ui';
import { AUTH_PROVIDERS, BACKEND_ENABLED } from '@/config/backend';
import { useEnter } from '@/hooks/use-auth';
import { copy } from '@/lib/copy';
import { maskDate } from '@/lib/dates';
import { useSession } from '@/store/session';
import { space, useTheme } from '@/theme';

const t = copy.auth;

/** The device keeps one account. Asks before an action that would take its place. */
export function useReplaceAccountGuard() {
  const { openSheet } = useSheet();
  return (proceed: () => void) => {
    const { account, accountEmail, isReal } = useSession.getState();
    if (!account && !isReal) return proceed();
    openSheet(
      <ReplaceAccount
        email={accountEmail ?? account?.name ?? ''}
        isReal={isReal}
        onConfirm={proceed}
      />,
      { title: t.replace.title },
    );
  };
}

function ReplaceAccount({
  email,
  isReal,
  onConfirm,
}: {
  email: string;
  isReal: boolean;
  onConfirm: () => void;
}) {
  const { closeSheet } = useSheet();
  return (
    <View style={styles.sheet}>
      <Text color="muted">{isReal ? t.replace.realText(email) : t.replace.text(email)}</Text>
      <Button full variant="secondary" label={t.replace.cancel} onPress={() => closeSheet()} />
      <Button
        full
        variant="danger"
        label={isReal ? t.replace.realConfirm : t.replace.confirm}
        testID="replace-confirm"
        onPress={() => closeSheet(onConfirm)}
      />
    </View>
  );
}

export function LegalText({ kind }: { kind: 'terms' | 'privacy' }) {
  const text = BACKEND_ENABLED ? t[kind] : { terms: t.demoTerms, privacy: t.demoPrivacy }[kind];
  return (
    <View style={styles.sheet}>
      {text.paragraphs.map((paragraph) => (
        <Text key={paragraph} color="muted">
          {paragraph}
        </Text>
      ))}
    </View>
  );
}

export function BirthDateField({
  value,
  onChange,
  error,
  onSubmit,
}: {
  value: string;
  onChange: (text: string) => void;
  error?: string;
  onSubmit?: () => void;
}) {
  return (
    <View style={styles.field}>
      <TextField
        floating
        label={t.birthDate}
        icon={CalendarDays}
        placeholder={t.birthDatePlaceholder}
        value={value}
        onChangeText={(text) => onChange(maskDate(text))}
        error={error}
        inputMode="numeric"
        autoComplete="birthdate-full"
        maxLength={10}
        returnKeyType={onSubmit ? 'go' : 'next'}
        onSubmitEditing={onSubmit}
        testID="birth-date"
      />
      <Text variant="callout" color="muted">
        {t.birthDateNote}
      </Text>
    </View>
  );
}

export function Underage() {
  const enter = useEnter();
  return (
    <Screen name="underage" contentStyle={styles.closed}>
      <EmptyState
        title={t.underage.title}
        text={t.underage.text}
        cta={{ label: t.underage.cta, onPress: () => enter('/welcome') }}
      />
    </Screen>
  );
}

/** The demo simulates both. With a server, only the ones that work are shown. */
const PROVIDERS = BACKEND_ENABLED ? AUTH_PROVIDERS : (['apple', 'google'] as const);

/** "ou", then the Apple and Google buttons. */
export function ProviderButtons({
  onPress,
  disabled,
}: {
  onPress: (provider: 'apple' | 'google') => void;
  disabled: boolean;
}) {
  const { colors } = useTheme();
  if (PROVIDERS.length === 0) return null;
  const rule = <View style={[styles.rule, { backgroundColor: colors.line }]} />;
  return (
    <View style={styles.providers}>
      <View style={styles.or}>
        {rule}
        <Text variant="callout" color="muted">
          {t.or}
        </Text>
        {rule}
      </View>
      {PROVIDERS.map((provider) => (
        <Button
          key={provider}
          full
          variant="secondary"
          mark={provider === 'apple' ? <BrandMark brand="apple" size={18} /> : <GoogleMark />}
          label={t[provider]}
          disabled={disabled}
          testID={`auth-${provider}`}
          onPress={() => onPress(provider)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { gap: space.lg },
  field: { gap: space.sm },
  closed: { paddingTop: space.xxxl },
  providers: { gap: space.md },
  or: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.xs },
  rule: { flex: 1, height: 1 },
});
