import { sports } from '@/data/sports';
import { DEMO_IDS } from '@/config/routes';
import type { AuthService } from '@/services/types';
import { useLive } from '@/store/live';
import { useOnboarding } from '@/store/onboarding';
import { usePlanStore } from '@/store/plan';
import { useSession } from '@/store/session';
import { useSocial } from '@/store/social';
import type { User } from '@/types/models';

import { ageOn } from '@/lib/dates';

import { newId, now } from './ids';
import { read, ServiceError, write } from './network';
import { world } from './world';

export const signInAsDemo = () => {
  // What a person did in their own account must not show up in the demo.
  if (useSession.getState().account || useSession.getState().isReal) {
    eraseAccount();
  }
  useSession.setState({ userId: DEMO_IDS.gabriel, onboarded: true });
  return { isDemo: true, onboarded: true };
};

const noServer = () => Promise.reject(new ServiceError('not_allowed'));

function eraseAccount() {
  useSocial.reset();
  usePlanStore.reset();
  useOnboarding.reset();
  useLive.reset();
  useSession.reset();
}

/**
 * Accounts that live on the device. `onSignOut` stops what is still under way.
 * The person in the app comes from `user.me()`, which reads the same session.
 */
export const createAuth = ({ onSignOut }: { onSignOut: () => void }): AuthService => ({
  signInAsDemo: () => write(() => void signInAsDemo()),
  // There is no backend to check the password, and it is never stored.
  signIn: (email) =>
    read(() => {
      const { account, accountEmail, onboarded } = useSession.getState();
      if (!account) return signInAsDemo();
      if (accountEmail !== email) throw new ServiceError('not_found');
      useSession.setState({ userId: account.id });
      return { isDemo: false, onboarded };
    }),
  signInWithProvider: () => read(signInAsDemo),
  signUp: ({ name, email, birthDate }) =>
    read(() => {
      const id = newId('u');
      const account: User = {
        id,
        name,
        age: ageOn(birthDate),
        headline: '',
        bio: '',
        city: 'rj',
        neighborhood: 'Barra da Tijuca',
        sports: ['run'],
        level: 'beginner',
        times: ['evening'],
        xp: 0,
        isPro: false,
        connectionIds: [],
        connectionsCount: 0,
        followingIds: [],
        stats: { workouts: 0, km: 0, steps: 0, hours: 0, races: 0 },
        records: [],
        resume: [],
        medalIds: [],
        recommendations: [],
      };
      // A new person must not inherit what the previous one did.
      useSocial.reset();
      usePlanStore.reset();
      usePlanStore.setState({ since: now() });
      useOnboarding.reset();
      useLive.reset();
      useSession.setState({
        userId: id,
        onboarded: false,
        account,
        accountEmail: email,
        profile: {},
      });
      return { next: 'onboarding' as const };
    }),
  // Without a server there is no e-mail to send and no password to change.
  resendConfirmation: noServer,
  requestPasswordReset: noServer,
  changePassword: noServer,
  changeEmail: noServer,
  openLink: noServer,
  setBirthDate: noServer,
  factor: noServer,
  startFactor: noServer,
  confirmFactor: noServer,
  dropFactor: noServer,
  observe: () => () => undefined,
  exportData: () =>
    read(() => {
      const { account, accountEmail, profile } = useSession.getState();
      const { recentSearches: _searches, ...social } = useSocial.getState();
      return JSON.stringify({ email: accountEmail, account, profile, social }, null, 2);
    }),
  deleteAccount: () =>
    write(() => {
      onSignOut();
      eraseAccount();
    }),
  signOut: () =>
    write(() => {
      onSignOut();
      useSession.setState({ userId: null });
    }),
  completeOnboarding: () =>
    write(() => {
      const { me } = world();
      const headline = me.headline || `${sports[me.sports[0]].name} · ${me.neighborhood}`;
      useSession.setState((s) => ({ onboarded: true, profile: { ...s.profile, headline } }));
      useOnboarding.reset();
    }),
});
