import { BACKEND_ENABLED } from '@/config/backend';
import { useSession } from '@/store/session';

import { mockServices } from './mock';
import { supabaseServices } from './supabase';
import type { Services } from './types';

type Action = (...args: unknown[]) => unknown;

/** The demo never touches the network; a real account never sees demo data. */
const current = () => (useSession.getState().isReal ? supabaseServices : mockServices);

/** Decides at the moment of each call, so changing account needs nothing from the screens. */
function switching<Key extends keyof Services>(
  key: Key,
  choose: (name: PropertyKey) => Services = current,
) {
  const cache = new Map<PropertyKey, Action>();
  return new Proxy({} as object, {
    get(_, name) {
      const action =
        cache.get(name) ??
        ((...args: unknown[]) => {
          const service = choose(name)[key] as unknown as Record<PropertyKey, Action>;
          return service[name](...args);
        });
      cache.set(name, action);
      return action;
    },
  }) as Services[Key];
}

/** Without a server, accounts live in the phone. These two belong to whoever is in the app. */
const ofTheSession = new Set<PropertyKey>(['signOut', 'completeOnboarding', 'exportData']);

export const services: Services = {
  auth: switching('auth', (name) =>
    ofTheSession.has(name) ? current() : BACKEND_ENABLED ? supabaseServices : mockServices,
  ),
  user: switching('user'),
  insights: switching('insights'),
  feed: switching('feed'),
  activity: switching('activity'),
  event: switching('event'),
  community: switching('community'),
  connection: switching('connection'),
  message: switching('message'),
  plan: switching('plan'),
  coach: switching('coach'),
  health: switching('health'),
  photo: switching('photo'),
  pro: switching('pro'),
  notification: switching('notification'),
  search: switching('search'),
  news: switching('news'),
  safety: switching('safety'),
  team: switching('team'),
  restoreDemo: () => mockServices.restoreDemo(),
};

export * from './errors';
export type * from './types';
