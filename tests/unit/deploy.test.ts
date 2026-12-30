/** @jest-environment node */
import { readFileSync } from 'node:fs';

import root from '../../package-lock.json';
import tools from '../../scripts/deploy/package.json';

// The keys that publish never share a machine with the hundreds of packages of the app.
const file = readFileSync('.github/workflows/deploy.yml', 'utf8').replace(/^\s*#.*$/gm, '');
const [, build, publish] = file.split(/^ {2}(?:build|publish):$/m);

test('the machine that installs the packages of the app has no key', () => {
  expect(build).toContain('npm ci');
  expect(build).not.toMatch(/secrets[.[]|environment:/);
  expect(file.split('secrets.')).toHaveLength(publish.split('secrets.').length);
});

test('the machine with the keys installs only the two programs that publish', () => {
  expect(publish).toContain('environment:');
  expect(publish.match(/npm (ci|i|install|run|exec)\b.*/g)).toEqual([
    'npm ci --ignore-scripts --prefix scripts/deploy',
  ]);
  expect(publish).not.toMatch(/npx|cache: npm/);
  expect(Object.keys(tools.dependencies)).toEqual(['supabase', 'wrangler']);
});

test('in the versions that the app was tested with', () => {
  const packages = root.packages as Record<string, { version?: string }>;
  for (const [name, version] of Object.entries(tools.dependencies)) {
    expect(packages[`node_modules/${name}`].version).toBe(version);
  }
});

test('every program of others is fixed by its commit', () => {
  for (const [, used] of file.matchAll(/uses: (\S+)/g)) expect(used).toMatch(/@[0-9a-f]{40}$/);
});
