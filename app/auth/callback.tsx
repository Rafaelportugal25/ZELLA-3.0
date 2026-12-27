import * as Linking from 'expo-linking';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Platform, StyleSheet } from 'react-native';

import { Button, EmptyState, Screen, Skeleton, Text } from '@/components/ui';
import { useEnter, useOpenLink } from '@/hooks/use-auth';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { isServiceError } from '@/services';
import { useSession } from '@/store/session';
import { space } from '@/theme';

const t = copy.auth.link;

/** Where e-mails and providers bring the person back. */
export default function CallbackScreen() {
  const enter = useEnter();
  const params = useLocalSearchParams<Record<string, string>>();
  const { mutate: openLink, data, error } = useOpenLink();
  // A link works once: opening it twice would say that it expired.
  const opened = useRef(false);
  // Somebody may have sent their own link, to make this person post in the wrong account.
  // The link of a new address opens no account.
  const [flow] = useState(params.flow);
  const [asks, setAsks] = useState(() => useSession.getState().isReal && flow !== 'email');
  const email = useSession((s) => s.accountEmail) ?? '';

  const open = useEffectEvent(() => {
    if (asks || opened.current) return;
    opened.current = true;
    // In the browser an error comes after "#", where the router does not look.
    const url =
      Platform.OS === 'web'
        ? window.location.href
        : Linking.createURL('/auth/callback', { queryParams: params });
    // What the link carries opens an account: it must not stay in the history.
    if (Platform.OS === 'web') {
      window.history.replaceState(window.history.state, '', window.location.pathname);
    }
    openLink(url, {
      onSuccess: (result) => {
        if (result === 'signed_in') enter('/');
        if (result === 'recovery') enter('/new-password');
      },
    });
  });
  useEffect(() => open(), [asks]);

  const isIn = useSession((s) => s.isReal);
  const login = { label: t.login, onPress: () => enter('/login'), testID: 'link-login' };
  const next = isIn ? { label: t.home, onPress: () => enter('/'), testID: 'link-home' } : login;
  const expired =
    flow === 'recovery'
      ? {
          text: t.expiredRecovery,
          cta: { label: t.askRecovery, onPress: () => enter('/forgot'), testID: 'link-ask' },
        }
      : { text: flow === 'email' ? t.expiredEmail : t.expired, cta: next };
  return (
    <Screen name="callback" contentStyle={styles.page}>
      {asks ? (
        <>
          <EmptyState title={t.switchTitle} text={t.switchText(email)} />
          <Button
            full
            variant="primary"
            label={t.switchCancel}
            testID="link-stay"
            onPress={() => enter('/')}
          />
          <Button
            full
            variant="ghost"
            label={t.switchConfirm}
            testID="link-switch"
            onPress={() => setAsks(false)}
          />
        </>
      ) : data === 'confirmed' ? (
        <EmptyState title={t.confirmedTitle} text={t.confirmed} cta={login} />
      ) : data === 'email_half' ? (
        <EmptyState title={t.halfTitle} text={t.half} cta={next} />
      ) : data === 'email_changed' ? (
        <EmptyState title={t.changedTitle} text={t.changed} cta={next} />
      ) : error ? (
        isServiceError(error, 'link_expired') ? (
          <EmptyState title={t.expiredTitle} {...expired} />
        ) : (
          <EmptyState title={t.failedTitle} text={errorText(error)} cta={login} />
        )
      ) : (
        <>
          <Text color="muted" align="center">
            {t.opening}
          </Text>
          <Skeleton height={56} />
          <Skeleton height={56} />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({ page: { gap: space.xl, paddingTop: space.xxxl } });
