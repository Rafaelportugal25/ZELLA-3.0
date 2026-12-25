import type { Session, User as AuthUser } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import { MIN_AGE, SUPABASE_URL, TERMS_VERSION } from '@/config/backend';
import { ageOn } from '@/lib/dates';
import type { AuthService, LinkResult, SignInResult } from '@/services/types';
import { useLive } from '@/store/live';
import { useOnboarding } from '@/store/onboarding';
import { usePlanStore } from '@/store/plan';
import { useSession } from '@/store/session';

import { ServiceError, type ServiceErrorCode } from '../errors';
import { signInAsDemo } from '../mock/auth';
import { run, supabase, toServiceError } from './client';
import { loadMe } from './user';

const CODES: Record<string, ServiceErrorCode> = {
  invalid_credentials: 'invalid_credentials',
  email_not_confirmed: 'email_not_confirmed',
  over_email_send_rate_limit: 'rate_limited',
  over_request_rate_limit: 'rate_limited',
  weak_password: 'weak_password',
  same_password: 'same_password',
  otp_expired: 'link_expired',
  flow_state_expired: 'link_expired',
  flow_state_not_found: 'link_expired',
  session_not_found: 'signed_out',
  session_expired: 'signed_out',
  refresh_token_not_found: 'signed_out',
  user_not_found: 'signed_out',
  email_address_invalid: 'invalid',
  reauthentication_needed: 'invalid_credentials',
  captcha_failed: 'not_allowed',
};
/** The words of the sign-in server, which are not the ones of the database. */
function check(error: { code?: string; message: string; status?: number } | null) {
  if (!error) return;
  const code = error.code && CODES[error.code];
  throw code ? new ServiceError(code) : toServiceError({ ...error, message: error.message });
}
async function wait<T extends { error: Parameters<typeof check>[0] }>(answer: Promise<T>) {
  let result;
  try {
    result = await answer;
  } catch (error) {
    throw toServiceError(error as Error);
  }
  check(result.error);
  return result;
}

/** The only addresses an e-mail or a provider may come back to. Also listed on the server. */
const callback = (what: 'signup' | 'recovery' | 'provider') =>
  Platform.OS === 'web'
    ? `${window.location.origin}${process.env.EXPO_BASE_URL ?? ''}/auth/callback?flow=${what}`
    : Linking.createURL('/auth/callback', { queryParams: { flow: what }, scheme: 'zella' });

/** Nothing of an account stays in the phone after it leaves. */
function forgetAccount() {
  useSession.reset();
  useOnboarding.reset();
  usePlanStore.reset();
  useLive.reset();
}

async function enter(user: AuthUser): Promise<SignInResult> {
  // What was done in the demo, or by another person, does not come along.
  if (useSession.getState().userId !== user.id) forgetAccount();
  useSession.setState({ userId: user.id, isReal: true, accountEmail: user.email ?? null });
  try {
    const me = await loadMe();
    return { isDemo: false, onboarded: me.onboarded ?? false };
  } catch (error) {
    await leave('local');
    throw error;
  }
}

async function leave(scope: 'local' | 'global') {
  const { error } = await supabase().auth.signOut({ scope });
  // Without a network the phone still forgets the session. "Everywhere" needs an answer.
  if (scope === 'global' && error) check(error);
  forgetAccount();
}

/** Reads what comes after "?" and after "#". */
function paramsOf(url: string) {
  const [, rest = ''] = url.split(/[?#](.*)/s);
  return new URLSearchParams(rest.replace('#', '&'));
}

export const auth: AuthService = {
  signInAsDemo: async () => {
    if (useSession.getState().isReal) await leave('local');
    signInAsDemo();
  },
  signIn: async (email, password, captchaToken) => {
    const { data } = await wait(
      supabase().auth.signInWithPassword({ email, password, options: { captchaToken } }),
    );
    return enter(data.user!);
  },
  signInWithProvider: async (provider) => {
    const { data } = await wait(
      supabase().auth.signInWithOAuth({
        provider,
        options: { redirectTo: callback('provider'), skipBrowserRedirect: true },
      }),
    );
    if (!data.url) throw new ServiceError('unknown');
    if (Platform.OS === 'web') {
      window.location.assign(data.url);
      return null;
    }
    const result = await WebBrowser.openAuthSessionAsync(data.url, callback('provider'));
    if (result.type !== 'success') return null;
    await auth.openLink(result.url);
    return { isDemo: false, onboarded: useSession.getState().onboarded };
  },
  signUp: async ({ name, email, password, birthDate, captcha }) => {
    // The server refuses it too, and remembers.
    if (ageOn(birthDate) < MIN_AGE) throw new ServiceError('underage');
    const { data } = await wait(
      supabase().auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: callback('signup'),
          captchaToken: captcha,
          data: { name, birth_date: birthDate, terms_version: TERMS_VERSION },
        },
      }),
    );
    if (!data.session || !data.user) return { next: 'confirm' };
    await enter(data.user);
    return { next: 'onboarding' };
  },
  resendConfirmation: async (email, captchaToken) => {
    await wait(
      supabase().auth.resend({
        type: 'signup',
        email,
        options: { emailRedirectTo: callback('signup'), captchaToken },
      }),
    );
  },
  requestPasswordReset: async (email, captchaToken) => {
    await wait(
      supabase().auth.resetPasswordForEmail(email, {
        redirectTo: callback('recovery'),
        captchaToken,
      }),
    );
  },
  changePassword: async (password, current) => {
    if (current !== undefined) {
      const { data } = await wait(supabase().auth.getUser());
      await wait(
        supabase().auth.signInWithPassword({ email: data.user!.email!, password: current }),
      );
    }
    await wait(supabase().auth.updateUser({ password }));
    // Whoever had the old password leaves.
    await supabase().auth.signOut({ scope: 'others' });
  },
  openLink: async (url): Promise<LinkResult> => {
    const params = paramsOf(url);
    const flow = params.get('flow');
    if (params.get('error') || params.get('error_code')) {
      const code = params.get('error_code') ?? '';
      if (/underage/.test(params.get('error_description') ?? '')) {
        throw new ServiceError('underage');
      }
      throw new ServiceError(CODES[code] ?? 'link_expired');
    }
    const token_hash = params.get('token_hash');
    const code = params.get('code');
    let session: Session | null;
    if (token_hash) {
      // Works on any device: the link has all it needs.
      const type = params.get('type') === 'recovery' ? 'recovery' : 'signup';
      ({
        data: { session },
      } = await wait(supabase().auth.verifyOtp({ token_hash, type })));
    } else if (code) {
      const answer = await supabase().auth.exchangeCodeForSession(code);
      // The link was opened on another device. The e-mail is already confirmed: only the session
      // cannot start here, because the proof stayed on the first one.
      if (answer.error && flow === 'signup') return 'confirmed';
      check(answer.error);
      ({ session } = answer.data);
    } else {
      throw new ServiceError('link_expired');
    }
    if (!session) return 'confirmed';
    await enter(session.user);
    return flow === 'recovery' || params.get('type') === 'recovery' ? 'recovery' : 'signed_in';
  },
  signOut: (everywhere) => leave(everywhere ? 'global' : 'local'),
  setBirthDate: async (birthDate) => {
    await run('set_birth_date', { birth_date: birthDate });
    if (ageOn(birthDate) < MIN_AGE) {
      await leave('local');
      throw new ServiceError('underage');
    }
    await loadMe();
  },
  completeOnboarding: async () => {
    await run('complete_onboarding');
    useSession.setState({ onboarded: true });
    useOnboarding.reset();
  },
  exportData: async () => JSON.stringify(await run('export_data'), null, 2),
  deleteAccount: async (password) => {
    const { data, error } = await supabase().functions.invoke('delete-account', {
      body: { password },
    });
    if (error) {
      const answer = (error as { context?: Response }).context;
      const code =
        answer instanceof Response
          ? ((await answer.json().catch(() => ({}))) as { error?: string }).error
          : undefined;
      throw toServiceError({ message: code ?? (answer ? 'unknown' : 'network') });
    }
    if (!(data as { deleted?: boolean }).deleted) throw new ServiceError('unknown');
    await leave('local');
  },
  observe: (onEnd) => {
    if (SUPABASE_URL === '') return () => undefined;
    const { data } = supabase().auth.onAuthStateChange((event) => {
      if (event !== 'SIGNED_OUT' || !useSession.getState().isReal) return;
      forgetAccount();
      // Outside the callback: the client is still busy inside it.
      setTimeout(onEnd, 0);
    });
    // A session that ended while the app was closed.
    void supabase()
      .auth.getSession()
      .then(({ data: { session } }) => {
        if (session || !useSession.getState().isReal) return;
        forgetAccount();
        onEnd();
      });
    return () => data.subscription.unsubscribe();
  },
};
