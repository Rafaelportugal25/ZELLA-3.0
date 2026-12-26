/**
 * Puts the brain of the coach (src/ai/server.ts) into one file the functions of the server can read.
 * `--check` fails when the file is old, for the CI.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { build } from 'esbuild';

const root = join(__dirname, '..');
const target = join(root, 'supabase/functions/_shared/coach-brain.js');
const version = (name: string) =>
  JSON.parse(readFileSync(join(root, 'node_modules', name, 'package.json'), 'utf8')).version;

async function main() {
  const { outputFiles } = await build({
    entryPoints: [join(root, 'src/ai/server.ts')],
    bundle: true,
    format: 'esm',
    platform: 'neutral',
    target: 'es2022',
    charset: 'utf8',
    write: false,
    alias: { '@': join(root, 'src') },
    banner: { js: '// Made by scripts/build-coach.ts from src/ai. Do not edit.' },
    plugins: [
      {
        name: 'server',
        setup({ onResolve, onLoad }) {
          onResolve({ filter: /^(zod|date-fns)(\/.*)?$/ }, ({ path }) => {
            const [name, ...rest] = path.split('/');
            const inside = rest.length > 0 ? `/${rest.join('/')}` : '';
            return { path: `npm:${name}@${version(name)}${inside}`, external: true };
          });
          // Icons of the sports: the server only reads their names.
          onResolve({ filter: /^lucide-react-native$/ }, () => ({ path: 'icons', namespace: 'x' }));
          onLoad({ filter: /.*/, namespace: 'x' }, () => {
            const source = readFileSync(join(root, 'src/data/sports.ts'), 'utf8');
            const names = /import \{([^}]*)\} from 'lucide/.exec(source)?.[1].match(/\b[A-Z]\w+/g);
            return {
              contents: (names ?? [])
                .filter((name) => name !== 'LucideIcon')
                .map((name) => `export const ${name} = null;`)
                .join('\n'),
            };
          });
        },
      },
    ],
  });
  const next = outputFiles[0].text;
  if (process.argv.includes('--check')) {
    if (existsSync(target) && readFileSync(target, 'utf8') === next) return;
    console.error('coach-brain.js is old. Run: npm run coach:build');
    process.exit(1);
  }
  writeFileSync(target, next);
  console.log(`coach-brain.js: ${Math.round(next.length / 1024)} KB`);
}
void main();
