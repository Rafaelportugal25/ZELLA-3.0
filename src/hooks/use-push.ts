import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Href } from 'expo-router';
import { useEffect, useEffectEvent } from 'react';
import { AppState } from 'react-native';

import { noticeLink } from '@/lib/notice-link';
import { askPush, onNewPushToken, onPushTap, pushState } from '@/lib/push';
import { services } from '@/services';
import { useSession } from '@/store/session';

import { useAppRouter } from './use-app-router';
import { useIsReal } from './use-auth';

const KEY = ['push-state'];

/** Whether this phone may show notices. Read again when the person comes back from its settings. */
export function usePushState() {
  const isReal = useIsReal();
  const client = useQueryClient();
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void client.invalidateQueries({ queryKey: KEY });
    });
    return () => subscription.remove();
  }, [client]);
  // The demo has nobody to send anything.
  return useQuery({ queryKey: KEY, queryFn: pushState, enabled: isReal, staleTime: 0 }).data;
}

export function useAskPush() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const state = await askPush();
      if (state === 'on') await services.notification.register();
      return state;
    },
    onSettled: () => client.invalidateQueries({ queryKey: KEY }),
  });
}

/** Keeps the address of this phone right on the server, and opens what a touched notice is about. */
export function usePush() {
  const isReal = useIsReal();
  const userId = useSession((s) => s.userId);
  const state = usePushState();
  const router = useAppRouter();
  const open = useEffectEvent((href: unknown) => router.push(noticeLink(href) as Href));

  useEffect(() => {
    if (!isReal || state !== 'on') return;
    // It is tried again at the next opening.
    const register = () => void services.notification.register().catch(() => undefined);
    register();
    return onNewPushToken(register);
  }, [isReal, userId, state]);
  useEffect(() => (isReal ? onPushTap((href) => open(href)) : undefined), [isReal, userId]);
}
