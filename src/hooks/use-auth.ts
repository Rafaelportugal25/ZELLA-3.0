import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';

import { services } from '@/services';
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

export const useSignInAsDemo = () => useSessionAction(services.auth.signInAsDemo);
export const useSignIn = () =>
  useSessionAction((input: { email: string; password: string }) =>
    services.auth.signIn(input.email, input.password),
  );
export const useSignInWithProvider = () => useSessionAction(services.auth.signInWithProvider);
export const useSignUp = () => useSessionAction(services.auth.signUp);
export const useSignOut = () => useSessionAction(services.auth.signOut);
export const useCompleteOnboarding = () => useSessionAction(services.auth.completeOnboarding);
