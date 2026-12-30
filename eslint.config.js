const expo = require('eslint-config-expo/flat');
const { defineConfig } = require('eslint/config');
const zella = require('./scripts/eslint-rules.cjs');

module.exports = defineConfig([
  expo,
  { ignores: ['dist/*', 'dist-real/*', '.expo/*', 'node_modules/*', 'expo-env.d.ts', 'supabase/functions/*', 'workers/keys/worker-configuration.d.ts'] },
  { files: ['**/*.ts', '**/*.tsx'], rules: { '@typescript-eslint/no-explicit-any': 'error' } },
  {
    // Zod schemas share the name with their type. TypeScript still catches real redeclarations.
    files: ['src/types/models.ts', 'src/ai/server.ts'],
    rules: { '@typescript-eslint/no-redeclare': 'off' },
  },
  {
    // The server and the demo are reached only through src/services/index.ts.
    files: ['app/**/*.ts*', 'src/**/*.ts*'],
    ignores: ['src/services/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: ['**/services/supabase*', '**/services/mock*', '@supabase/*'] },
      ],
    },
  },
  {
    files: ['app/**/*.tsx', 'src/**/*.tsx'],
    plugins: { zella },
    rules: { 'zella/no-dead-button': 'error', 'zella/no-hardcoded-color': 'error' },
  },
]);
