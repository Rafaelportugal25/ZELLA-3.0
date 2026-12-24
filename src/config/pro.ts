/** Demo values: the real price is not defined yet and nothing is charged. */
export const PRO_PRICING = { monthly: 29.9, yearly: 299, isDemo: true } as const;

export const PRO_FEATURES = [
  'adaptive_plan',
  'recovery_advice',
  'coach',
  'advanced_insights',
  'compare_athletes',
] as const;
export type ProFeatureId = (typeof PRO_FEATURES)[number];

/** Moments that may open the paywall, once each (APP.md, 2.6 and 12). */
export const PAYWALL_TRIGGERS = [
  'goal_race',
  'first_recovery',
  'challenge_done',
  'pro_feature',
] as const;
export type PaywallTrigger = (typeof PAYWALL_TRIGGERS)[number];
