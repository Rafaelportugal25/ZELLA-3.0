import {
  isAuthRetryableFetchError,
  type Session,
  type User as AuthUser,
} from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import { MIN_AGE, SUPABASE_URL, TERMS_VERSION } from '@/config/backend';
import { ageOn } from '@/lib/dates';
import type { AuthService, LinkResult, SignInResult } from '@/services/types';
import { appUrl } from '@/lib/app-url';
import { forgetPerson } from '@/lib/forget-person';
import { clearNotices, pushToken } from '@/lib/push';
import { useLive } from '@/store/live';
import { useOnboarding } from '@/store/onboarding';
import { usePlanStore } from '@/store/plan';
import { usePrefs } from '@/store/prefs';
import { useSession } from '@/store/session';

import { isServiceError, ServiceError, type ServiceErrorCode } from '../errors';
import { factor } from './factor';
import { change, isChanging, run, invoke, closeClient, supabase, toServiceError } from './client';
import { loadMe } from './user';

const CODES: Record<string, ServiceErrorCode> = {
  invalid_credentials: 'invalid_credentials',
  email_not_confirmed: 'email_not_confirmed',
  over_email_send_rate_limit: 'rate_limited',
  over_request_rate_limit: 'rate_limited',
  weak_password: 'weak_password',
  same_password: 'same_password',
  email_exists: 'email_taken',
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
  current_password_invalid: 'invalid_credentials',
  current_password_required: 'invalid_credentials',
  current_password_mismatch: 'invalid_credentials',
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

/**
 * E-mails point to the site when there is one: another app of the phone could claim "zella://" and
 * read the link, which is enough to open the account.
 */
const SITE = process.env.EXPO_PUBLIC_APP_URL;
/** The only addresses an e-mail or a provider may come back to. Also listed on the server. */
const callback = (what: 'signup' | 'recovery' | 'email' | 'provider') =>
  Platform.OS === 'web'
    ? `${window.location.origin}${process.env.EXPO_BASE_URL ?? ''}/auth/callback?flow=${what}`
    : SITE && what !== 'provider'
      ? `${SITE}/auth/callback?flow=${what}`
      : Linking.createURL('/auth/callback', { queryParams: { flow: what }, scheme: 'zella' });

/** Nothing of an account stays in the phone after it leaves. */
function forgetAccount() {
  void forgetPerson();
  useSession.reset();
  useOnboarding.reset();
  usePlanStore.reset();
  useLive.reset();
  // What the screen may show of the messages was the choice of who left.
  usePrefs.setState({ showMessageText: false, silenced: {} });
}

async function enter(user: AuthUser): Promise<SignInResult> {
  // What was done in the demo, or by another person, does not come along.
  if (useSession.getState().userId !== user.id) forgetAccount();
  useSession.setState({
    userId: user.id,
    isReal: true,
    accountEmail: user.email ?? null,
    needsCode: false,
  });
  try {
    const me = await loadMe();
    return { isDemo: false, onboarded: me.onboarded ?? false };
  } catch (error) {
    if (isServiceError(error, 'needs_code')) {
      useSession.setState({ needsCode: true });
      return { isDemo: false, onboarded: false };
    }
    await leave('local');
    throw error;
  }
}

/** Another tab of the browser opened the account of another person: this one starts again with it. */
function follow(id: string, end: () => void) {
  if (Platform.OS !== 'web') return void setTimeout(end, 0);
  closeClient();
  let tries = 0;
  // The other tab may still be writing down who entered.
  const timer = setInterval(() => {
    const saved = window.localStorage.getItem('zella.session') ?? '';
    if (!saved.includes(id) && ++tries < 100) return;
    clearInterval(timer);
    window.location.assign(appUrl('/'));
  }, 100);
}

/**
 * This phone stops receiving what belongs to the person who leaves. Without network the service of
 * notices still has the address, so it is only a try, and a short one.
 */
async function forgetPhone(which: 'this' | 'others' | 'all') {
  const forget = async () => {
    const phone = await pushToken();
    if (which === 'this' && !phone) return;
    await run('forget_push', { token: phone?.token ?? '', which });
  };
  await Promise.race([
    forget().catch(() => undefined),
    new Promise((resolve) => setTimeout(resolve, 4000)),
  ]);
  if (which !== 'others') await clearNotices().catch(() => undefined);
}

async function leave(scope: 'local' | 'global') {
  await forgetPhone(scope === 'global' ? 'all' : 'this');
  const { error } = await supabase().auth.signOut({ scope });
  // Without a network the phone still forgets the session. "Everywhere" needs an answer.
  if (scope === 'global' && error) check(error);
  forgetAccount();
}

/** The password was right and opened a new session, which is closed until the code is right too. */
async function secondStep(code: string) {
  try {
    await factor.confirmFactor(code);
  } catch (error) {
    useSession.setState({ needsCode: true });
    throw error;
  }
}

/** Reads what comes after "?" and after "#". */
function paramsOf(url: string) {
  const [, rest = ''] = url.split(/[?#](.*)/s);
  return new URLSearchParams(rest.replace('#', '&'));
}

export const auth: AuthService = {
  ...factor,
  // Invented people and a pretend Pro have no place next to real accounts.
  signInAsDemo: () => Promise.reject(new ServiceError('not_allowed')),
  signIn: (email, password, captchaToken) =>
    change(async () => {
      const { data } = await wait(
        supabase().auth.signInWithPassword({ email, password, options: { captchaToken } }),
      );
      return enter(data.user!);
    }),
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
    const { user } = data;
    await change(() => enter(user));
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
  changePassword: async (password, current, captchaToken, code) =>
    change(async () => {
      if (current !== undefined) {
        // The server only asks for it in sessions opened with a password: one that a link of an
        // e-mail opened, like the first one of every account, would change it with any answer.
        const { data } = await wait(supabase().auth.getUser());
        await wait(
          supabase().auth.signInWithPassword({
            email: data.user!.email!,
            password: current,
            options: { captchaToken },
          }),
        );
        if (code) await secondStep(code);
      }
      await wait(supabase().auth.updateUser({ password, current_password: current }));
      useSession.setState({ isRecovering: false });
      // Whoever had the old password leaves.
      await supabase().auth.signOut({ scope: 'others' });
      await forgetPhone('others');
    }),
  changeEmail: async (email, current, captchaToken, code) =>
    change(async () => {
      // An open phone is not enough to take the account away.
      const { data } = await wait(supabase().auth.getUser());
      await wait(
        supabase().auth.signInWithPassword({
          email: data.user!.email!,
          password: current,
          options: { captchaToken },
        }),
      );
      if (code) await secondStep(code);
      await wait(supabase().auth.updateUser({ email }, { emailRedirectTo: callback('email') }));
    }),
  openLink: (url) =>
    change(async (): Promise<LinkResult> => {
      const params = paramsOf(url);
      const flow = params.get('flow');
      if (params.get('error') || params.get('error_code')) {
        const code = params.get('error_code') ?? '';
        if (/underage/.test(params.get('error_description') ?? '')) {
          throw new ServiceError('underage');
        }
        throw new ServiceError(CODES[code] ?? 'link_expired');
      }
      if (flow === 'email') {
        // The server has already done it. This link never opens an account here.
        if (params.get('message')) return 'email_half';
        if (!params.get('code') && !params.get('access_token')) {
          throw new ServiceError('link_expired');
        }
        if (useSession.getState().isReal) {
          const { data } = await supabase().auth.refreshSession();
          if (data.user?.email) useSession.setState({ accountEmail: data.user.email });
        }
        return 'email_changed';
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
      const isRecovery = flow === 'recovery' || params.get('type') === 'recovery';
      useSession.setState({ isRecovering: isRecovery });
      return isRecovery ? 'recovery' : 'signed_in';
    }),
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
  exportData: async (password) => {
    const data = await run('export_data', { password });
    const refused = (data as { error?: ServiceErrorCode }).error;
    if (refused) throw new ServiceError(refused);
    return JSON.stringify(data, null, 2);
  },
  deleteAccount: async (password) => {
    const data = await invoke<{ deleted?: boolean }>('delete-account', { password });
    if (!data.deleted) throw new ServiceError('unknown');
    await leave('local');
  },
  observe: (onEnd) => {
    if (SUPABASE_URL === '') return () => undefined;
    const end = () => {
      forgetAccount();
      onEnd();
    };
    // Who was in the demo of an earlier version of this site.
    const { isReal: wasReal, userId: earlier } = useSession.getState();
    if (earlier && !wasReal) setTimeout(end, 0);
    const { data } = supabase().auth.onAuthStateChange((event, session) => {
      const { isReal, userId } = useSession.getState();
      if (!isReal) return;
      // Outside the callback: the client is still busy inside it.
      if (event === 'SIGNED_OUT') setTimeout(end, 0);
      else if (session && session.user.id !== userId) {
        if (!isChanging()) follow(session.user.id, end);
      } else if (session?.user.email && session.user.email !== useSession.getState().accountEmail) {
        // It was changed by the link of an e-mail, maybe on another device.
        useSession.setState({ accountEmail: session.user.email });
      }
    });
    // A session that ended, or that another tab changed, while the app was closed.
    void supabase()
      .auth.getSession()
      .then(({ data: { session }, error }) => {
        const { isReal, userId } = useSession.getState();
        // Without network the session could not be renewed, which does not mean that it ended.
        if (!isReal || isChanging() || isAuthRetryableFetchError(error)) return;
        if (!session) return end();
        if (session.user.id !== userId) void leave('local').finally(onEnd);
      });
    return () => data.subscription.unsubscribe();
  },
};
