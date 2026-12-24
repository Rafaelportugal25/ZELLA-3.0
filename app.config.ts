import type { ConfigContext, ExpoConfig } from 'expo/config';

/** app.json plus the sub-path of the site, when it is not at the root (GitHub Pages). */
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...(config as ExpoConfig),
  experiments: { ...config.experiments, baseUrl: process.env.ZELLA_BASE_URL ?? '' },
});
