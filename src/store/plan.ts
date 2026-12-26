import type { PaywallTrigger } from '@/config/pro';
import type { DeviceId, Goal, PlanChange, PlannedWorkout } from '@/types/models';

import { createPersisted } from './persisted';

export type DeviceStatus =
  | 'disconnected'
  | 'connecting'
  | 'importing'
  | 'connected'
  /** The maker no longer accepts the connection: only the person can redo it. */
  | 'broken'
  /** Not in this version yet. */
  | 'soon'
  /** Only the app of the phone reads it. */
  | 'phone'
  /** The phone does not have it, or has an old one. */
  | 'missing'
  | 'update';

/** What the person or the coach changed in one day, on top of the generated plan. */
export interface DayEdit {
  isDone?: boolean;
  locked?: boolean;
  /** Fixed session. Null is a day of rest; undefined follows the generated plan. */
  workout?: PlannedWorkout | null;
  /** The coach changed it, so unlocking the day does not bring the old session back. */
  isChanged?: boolean;
}

export interface CoachMessage {
  id: string;
  isMine: boolean;
  text: string;
  createdAt: string;
  change?: PlanChange;
  state?: 'pending' | 'applied' | 'undone';
  /** Who answered: the model, the rules of the plan when it is out, or the fixed words of safety. */
  source?: 'model' | 'rules' | 'fixed';
}

/** Enough to undo one change of the coach. */
export interface AppliedChange {
  messageId: string;
  days: Record<string, Pick<DayEdit, 'workout' | 'isChanged'>>;
  goal?: { before: Goal | undefined };
}

interface PlanState {
  isPro: boolean;
  /** Each trigger opens the paywall only once. */
  paywallsShown: Partial<Record<PaywallTrigger, boolean>>;
  devices: Partial<Record<DeviceId, 'connected' | 'disconnected'>>;
  /** When each device last sent data. */
  syncedAt: Partial<Record<DeviceId, string>>;
  /** By local day (yyyy-MM-dd). */
  days: Record<string, DayEdit>;
  /** When a new account began. Days before it were never planned, so they are not missed. */
  since: string | null;
  coach: CoachMessage[];
  applied: AppliedChange[];
  /** Set in the demo data screen, to show the plan reacting to a bad night. */
  recovery: number | null;
}

export const usePlanStore = createPersisted<PlanState>('plan', {
  isPro: false,
  paywallsShown: {},
  devices: {},
  syncedAt: {},
  days: {},
  since: null,
  coach: [],
  applied: [],
  recovery: null,
});
