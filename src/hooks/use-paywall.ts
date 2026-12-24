import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

import type { ProFeatureId } from '@/config/pro';
import type { DueTrigger } from '@/services';

import { useClaimDuePaywall, useClaimPaywall } from './queries';
import { useAppRouter } from './use-app-router';

/** Time to see what just happened before the subscription is offered. */
const DELAY_MS = 1400;

/** Opens the subscription from something only Pro has. A tap always gets an answer. */
export function useProFeature() {
  const router = useAppRouter();
  const claim = useClaimPaywall();
  return (feature: ProFeatureId) => {
    // Only records that this moment has happened.
    claim('pro_feature').catch(() => undefined);
    router.push({ pathname: '/pro', params: { from: feature } });
  };
}

/**
 * Offers the subscription on a screen where something the person did makes it useful. Each
 * moment does it once (APP.md, 12), and never after the person left the screen.
 * `triggers` must be a constant of the module.
 */
export function useDuePaywall(triggers: readonly DueTrigger[], isReady = true) {
  const router = useAppRouter();
  const claim = useClaimDuePaywall();
  useFocusEffect(
    useCallback(() => {
      if (!isReady) return;
      let isHere = true;
      const timer = setTimeout(() => {
        claim(triggers).then(
          (from) => {
            if (from && isHere) router.push({ pathname: '/pro', params: { from } });
          },
          () => undefined,
        );
      }, DELAY_MS);
      return () => {
        isHere = false;
        clearTimeout(timer);
      };
    }, [claim, isReady, router, triggers]),
  );
}
