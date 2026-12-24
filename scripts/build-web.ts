// Production web build: no development screens, and the head tags filled in.
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const FILE = 'dist/index.html';
const env = process.env;

const { EXPO_PUBLIC_DEV_UI: _off, ...clean } = env;
execSync('npx expo export -p web', { stdio: 'inherit', env: clean });

const sha = (
  env.VERCEL_GIT_COMMIT_SHA ??
  env.GITHUB_SHA ??
  execSync('git rev-parse HEAD').toString()
)
  .trim()
  .slice(0, 7);
const host = env.VERCEL_PROJECT_PRODUCTION_URL;
const site = env.ZELLA_SITE_URL ?? (host ? `https://${host}` : 'http://localhost:4173');

const html = readFileSync(FILE, 'utf8')
  .replaceAll('__SITE_URL__', site)
  .replaceAll('__BASE_URL__', env.ZELLA_BASE_URL ?? '')
  .replace('name="zella-build" content="dev"', `name="zella-build" content="${sha}"`);
if (/__[A-Z_]+__/.test(html) || !html.includes(sha))
  throw new Error('index.html has unfilled tags');
writeFileSync(FILE, html);
console.log(`dist ready: build ${sha}, ${site}`);
