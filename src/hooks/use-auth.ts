import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useEffectEvent } from 'react';

import { services, type AuthProvider, type SignUpInput } from '@/services';
import { useSession } from '@/store/session';

/** Opens a route with nothing behind it, so "back" does not return to the login screens. */
export function useEnter() {
  const router = useRouter();
  return (href: Href) => {
    if (router.canDismiss()) router.dismissAll();
    router.replace(href);
  };
}

/** Changing the account drops everything cached for the previous one. */
function useSessionAction<Input, Output>(action: (input: Input) => Promise<Output>) {
  const client = useQueryClient();
  return useMutation({ mutationFn: action, onSuccess: () => client.removeQueries() });
}

/** Null in the demo account. */
export const useAccountEmail = () => useSession((s) => s.accountEmail);

export const useIsReal = () => useSession((s) => s.isReal);

/** A way in: each one of these changes the account. */
export const useSignInAsDemo = () => useSessionAction(() => services.auth.signInAsDemo());
export const useSignIn = () =>
  useSessionAction((input: { email: string; password: string; captcha?: string }) =>
    services.auth.signIn(input.email, input.password, input.captcha),
  );
export const useSignInWithProvider = () =>
  useSessionAction((provider: AuthProvider) => services.auth.signInWithProvider(provider));
export const useSignUp = () =>
  useSessionAction((input: SignUpInput) => services.auth.signUp(input));
export const useOpenLink = () => useSessionAction((url: string) => services.auth.openLink(url));
export const useSetBirthDate = () =>
  useSessionAction((date: string) => services.auth.setBirthDate(date));
export const useCompleteOnboarding = () =>
  useSessionAction(() => services.auth.completeOnboarding());
export const useSignOut = () =>
  useSessionAction((everywhere: boolean) => services.auth.signOut(everywhere));
export const useDeleteAccount = () =>
  useSessionAction((password: string) => services.auth.deleteAccount(password));

export const useResendConfirmation = () =>
  useMutation({
    mutationFn: (input: { email: string; captcha?: string }) =>
      services.auth.resendConfirmation(input.email, input.captcha),
  });
export const useRequestPasswordReset = () =>
  useMutation({
    mutationFn: (input: { email: string; captcha?: string }) =>
      services.auth.requestPasswordReset(input.email, input.captcha),
  });
export const useChangePassword = () =>
  useMutation({
    mutationFn: (input: { next: string; current?: string; captcha?: string; code?: string }) =>
      services.auth.changePassword(input.next, input.current, input.captcha, input.code),
  });
export const useChangeEmail = () =>
  useMutation({
    mutationFn: (input: { email: string; current: string; captcha?: string; code?: string }) =>
      services.auth.changeEmail(input.email, input.current, input.captcha, input.code),
  });
export const useExportData = () =>
  useMutation({ mutationFn: (password: string) => services.auth.exportData(password) });

const FACTOR = ['factor'];
/** Whether the account has a second factor, and if this session used it. */
export const useFactor = (enabled = true) =>
  useQuery({ queryKey: FACTOR, queryFn: () => services.auth.factor(), enabled });
export const useStartFactor = () => useMutation({ mutationFn: () => services.auth.startFactor() });
function useFactorAction<Input>(action: (input: Input) => Promise<void>) {
  const client = useQueryClient();
  return useMutation({ mutationFn: action, onSuccess: () => client.invalidateQueries() });
}
export const useConfirmFactor = () =>
  useFactorAction(({ code, id }: { code: string; id?: string }) =>
    services.auth.confirmFactor(code, id),
  );
export const useDropFactor = () =>
  useFactorAction((code: string) => services.auth.dropFactor(code));

/** A session that ended elsewhere (another device, an account that was erased) closes here too. */
export function useSessionEnd() {
  const client = useQueryClient();
  const enter = useEnter();
  const onEnd = useEffectEvent(() => {
    client.removeQueries();
    enter('/welcome');
  });
  useEffect(() => services.auth.observe(() => onEnd()), []);
}
