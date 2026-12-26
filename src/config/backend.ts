/** Both are public by design: what protects the data are the rules of the database. */
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';

/** Without a server the app still opens, with the demo and accounts that live in the phone. */
export const BACKEND_ENABLED = SUPABASE_URL !== '' && SUPABASE_KEY !== '';

/** Apple and Google stay hidden until their keys exist (BLOQUEIOS.md). E.g. "google,apple". */
const providers: string = process.env.EXPO_PUBLIC_AUTH_PROVIDERS ?? '';
export const AUTH_PROVIDERS = providers
  .split(',')
  .filter((id): id is 'apple' | 'google' => id === 'apple' || id === 'google');

/** Whoop and Oura stay as "soon" until the server has their keys (BLOQUEIOS.md). E.g. "whoop,oura". */
const wearables: string = process.env.EXPO_PUBLIC_WEARABLES ?? '';
export const WEARABLES = wearables
  .split(',')
  .filter((id): id is 'whoop' | 'oura' => id === 'whoop' || id === 'oura');

/** Where people ask for help. Empty until somebody reads that mailbox. */
export const SUPPORT_EMAIL: string = process.env.EXPO_PUBLIC_SUPPORT_EMAIL ?? '';

/** Cloudflare Turnstile. Empty turns the check off. */
export const TURNSTILE_KEY = process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY ?? '';

/** Version of the terms and the privacy policy that the person accepts. */
export const TERMS_VERSION = '2026-12';
export const MIN_AGE = 18;

/** Which version is open, for the list of what broke. Filled in by scripts/build-web.ts. */
export const BUILD = process.env.EXPO_PUBLIC_BUILD ?? 'dev';
