/** Strava's API terms restrict AI use and display to other users (APP.md, 6.4). */
export const FEATURE_STRAVA_IMPORT = false;

/** Component catalog at /dev/ui. The test build turns it on with EXPO_PUBLIC_DEV_UI=1. */
export const DEV_UI_ENABLED = __DEV__ || process.env.EXPO_PUBLIC_DEV_UI === '1';
