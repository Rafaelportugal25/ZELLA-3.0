// Production web build: no development screens, the head tags filled in, and the headers that
// Cloudflare sends (public addresses only: no key of the server ever gets here).
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const FILE = 'dist/index.html';
const env = process.env;

const sha = (
  env.VERCEL_GIT_COMMIT_SHA ??
  env.GITHUB_SHA ??
  execSync('git rev-parse HEAD').toString()
)
  .trim()
  .slice(0, 7);

const { EXPO_PUBLIC_DEV_UI: _off, ...clean } = env;
execSync('npx expo export -p web', {
  stdio: 'inherit',
  env: { ...clean, EXPO_PUBLIC_BUILD: sha },
});

const host = env.VERCEL_PROJECT_PRODUCTION_URL;
const site = env.ZELLA_SITE_URL || (host ? `https://${host}` : 'http://localhost:4173');

const html = readFileSync(FILE, 'utf8')
  .replaceAll('__SITE_URL__', site)
  .replaceAll('__BASE_URL__', env.ZELLA_BASE_URL ?? '')
  .replace('name="zella-build" content="dev"', `name="zella-build" content="${sha}"`);
if (/__[A-Z_]+__/.test(html) || !html.includes(sha))
  throw new Error('index.html has unfilled tags');
writeFileSync(FILE, html);

const server = env.EXPO_PUBLIC_SUPABASE_URL ?? '';
// The demo has no server, and says so. A real site must never turn into a demo by accident.
if (
  env.ZELLA_REAL === '1' &&
  !(server && env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY && env.ZELLA_SITE_URL)
) {
  throw new Error('A real site needs the server, its public key and its own address');
}
const turnstile = env.EXPO_PUBLIC_TURNSTILE_SITE_KEY ? 'https://challenges.cloudflare.com' : '';
const policy = {
  'default-src': ["'self'"],
  'script-src': ["'self'", turnstile],
  // React Native for the web writes its styles inside the page.
  'style-src': ["'self'", "'unsafe-inline'"],
  // A picture that was just chosen, and the drawing of the card to share.
  'img-src': ["'self'", 'data:', 'blob:', server],
  'font-src': ["'self'", 'data:'],
  'connect-src': ["'self'", 'data:', 'blob:', server, server.replace(/^http/, 'ws')],
  'frame-src': [turnstile || "'none'"],
  'object-src': ["'none'"],
  'base-uri': ["'none'"],
  'form-action': ["'self'"],
  'frame-ancestors': ["'none'"],
};
const csp = Object.entries(policy)
  .map(([name, sources]) => [name, ...sources.filter(Boolean)].join(' '))
  .join('; ');
const headers = `/*
  Content-Security-Policy: ${csp}
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(self), geolocation=(self), microphone=(), payment=(), usb=(), browsing-topics=()
  Cross-Origin-Opener-Policy: same-origin-allow-popups
/_expo/static/*
  Cache-Control: public, max-age=31536000, immutable
/assets/*
  Cache-Control: public, max-age=31536000, immutable
/auth/*
  Referrer-Policy: no-referrer
`;
writeFileSync('dist/_headers', headers);
console.log(`dist ready: build ${sha}, ${site}`);
