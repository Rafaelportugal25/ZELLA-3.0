// Production web build: no development screens, the head tags filled in, and the headers that
// Cloudflare sends (public addresses only: no key of the server ever gets here).
import { execSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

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

// Cloudflare answers a name with "@", "+" or "[" with a redirect to the same name written in another
// way, and the browser goes round in circles: no fonts, and some screens do not open.
const files = () =>
  readdirSync('dist', { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => `${entry.parentPath}/${entry.name}`.replaceAll('\\', '/').slice('dist'.length));
const plain = (name: string) =>
  name
    .replace(/[^A-Za-z0-9._/-]/g, '_')
    // The code changes with the names, so it cannot stay at an address that browsers keep for a year.
    .replace('/_expo/static/js/web/', '/_expo/static/js/app/');
const renamed = files().flatMap((from) => {
  const to = plain(from);
  return to === from ? [] : [{ from, to }];
});
if (new Set(files().map(plain)).size !== files().length) throw new Error('Two files, one name');
for (const { from, to } of renamed) {
  mkdirSync(dirname(`dist${to}`), { recursive: true });
  renameSync(`dist${from}`, `dist${to}`);
}
rmSync('dist/assets/node_modules/@expo-google-fonts', { recursive: true, force: true });
rmSync('dist/_expo/static/js/web', { recursive: true, force: true });
for (const file of files().filter((name) => /\.(js|html|json|css)$/.test(name))) {
  const before = readFileSync(`dist${file}`, 'utf8');
  const after = renamed.reduce((text, { from, to }) => text.replaceAll(from, to), before);
  if (renamed.some(({ from }) => after.includes(from.slice(1))))
    throw new Error(`${file} still asks for an old name`);
  if (after !== before) writeFileSync(`dist${file}`, after);
}

const server = env.EXPO_PUBLIC_SUPABASE_URL ?? '';
// The demo has no server, and says so. A real site must never turn into a demo by accident.
if (
  env.ZELLA_REAL === '1' &&
  !(server && env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY && env.ZELLA_SITE_URL)
) {
  throw new Error('A real site needs the server, its public key and its own address');
}
// This key goes to everybody. The one of the server, pasted here by mistake, would open the database.
const key = env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';
const claims = Buffer.from(key.split('.')[1] ?? '', 'base64url').toString();
if (key.startsWith('sb_secret_') || claims.includes('service_role'))
  throw new Error('EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY has the secret key: use the public one');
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
const kept = 'public, max-age=86400, stale-while-revalidate=2592000';
const headers = `/*
  Content-Security-Policy: ${csp}
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(self), geolocation=(self), microphone=(), payment=(), usb=(), browsing-topics=()
  Cross-Origin-Opener-Policy: same-origin-allow-popups
# Not "immutable": a file that is gone answers with the page, and nobody may keep that for a year.
/_expo/static/*
  Cache-Control: ${kept}
/assets/*
  Cache-Control: ${kept}
/auth/*
  Referrer-Policy: no-referrer
`;
writeFileSync('dist/_headers', headers);
console.log(`dist ready: build ${sha}, ${site}`);
