import type { User } from '@/types/models';

import { createPersisted } from './persisted';

interface SessionState {
  userId: string | null;
  onboarded: boolean;
  /** A person who signed up instead of using the demo account. */
  account: User | null;
  accountEmail: string | null;
  /** Edits made in "Editar perfil", on top of the seed or account. */
  profile: Partial<User>;
}

export const useSession = createPersisted<SessionState>('session', {
  userId: null,
  onboarded: false,
  account: null,
  accountEmail: null,
  profile: {},
});
