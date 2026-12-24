const expo = require('eslint-config-expo/flat');
const { defineConfig } = require('eslint/config');
const zella = require('./scripts/eslint-rules.cjs');

module.exports = defineConfig([
  expo,
  { ignores: ['dist/*', '.expo/*', 'node_modules/*', 'expo-env.d.ts'] },
  { files: ['**/*.ts', '**/*.tsx'], rules: { '@typescript-eslint/no-explicit-any': 'error' } },
  {
    // Zod schemas share the name with their type. TypeScript still catches real redeclarations.
    files: ['src/types/models.ts'],
    rules: { '@typescript-eslint/no-redeclare': 'off' },
  },
  {
    files: ['app/**/*.tsx', 'src/**/*.tsx'],
    plugins: { zella },
    rules: { 'zella/no-dead-button': 'error', 'zella/no-hardcoded-color': 'error' },
  },
]);
