import * as Linking from 'expo-linking';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useEffectEvent, useRef } from 'react';
import { Platform, StyleSheet } from 'react-native';

import { EmptyState, Screen, Skeleton, Text } from '@/components/ui';
import { useEnter, useOpenLink } from '@/hooks/use-auth';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { isServiceError } from '@/services';
import { space } from '@/theme';

const t = copy.auth.link;

/** Where e-mails and providers bring the person back. */
export default function CallbackScreen() {
  const enter = useEnter();
  const params = useLocalSearchParams<Record<string, string>>();
  const { mutate: openLink, data, error } = useOpenLink();
  // A link works once: opening it twice would say that it expired.
  const opened = useRef(false);

  const open = useEffectEvent(() => {
    if (opened.current) return;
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
  useEffect(() => open(), []);

  const login = { label: t.login, onPress: () => enter('/login'), testID: 'link-login' };
  return (
    <Screen name="callback" contentStyle={styles.page}>
      {data === 'confirmed' ? (
        <EmptyState title={t.confirmedTitle} text={t.confirmed} cta={login} />
      ) : error ? (
        isServiceError(error, 'link_expired') ? (
          <EmptyState title={t.expiredTitle} text={t.expired} cta={login} />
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
