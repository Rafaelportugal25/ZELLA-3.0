import type { ProFeatureId } from '@/config/pro';
import { usePlanStore } from '@/store/plan';

import { ServiceError } from './network';

/** The single check for what only Pro can do (APP.md, 12). Screens show a `ProGate` before it. */
export function requirePro(_feature: ProFeatureId) {
  if (!usePlanStore.getState().isPro) throw new ServiceError('not_allowed');
}
