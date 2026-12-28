import type { User } from '@/types/models';

import { createPersisted } from './persisted';

interface SessionState {
  userId: string | null;
  /** The account lives on the server. Chooses who answers in src/services/index.ts. */
  isReal: boolean;
  /** Came without a birth date (Apple or Google), which the app asks before anything else. */
  needsBirthDate: boolean;
  /** The account has a second factor, and this session only showed the password. */
  needsCode: boolean;
  /** Came by the link of "Esqueci minha senha": may choose another without the current one. */
  isRecovering: boolean;
  onboarded: boolean;
  /** A person who signed up instead of using the demo account. */
  account: User | null;
  accountEmail: string | null;
  /** Edits made in "Editar perfil", on top of the seed or account. */
  profile: Partial<User>;
}

export const useSession = createPersisted<SessionState>('session', {
  userId: null,
  isReal: false,
  needsBirthDate: false,
  needsCode: false,
  isRecovering: false,
  onboarded: false,
  account: null,
  accountEmail: null,
  profile: {},
});
