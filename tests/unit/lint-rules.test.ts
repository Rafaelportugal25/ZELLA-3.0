/** @jest-environment node */
import { Linter } from 'eslint';

import zella from '../../scripts/eslint-rules.cjs';

describe('project lint rules', () => {
  const lint = (code: string) =>
    new Linter()
      .verify(code, {
        plugins: { zella },
        languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
        rules: { 'zella/no-dead-button': 'error', 'zella/no-hardcoded-color': 'error' },
      })
      .map((m) => m.ruleId);

  it('reports buttons that do nothing', () => {
    expect(lint('<Button label="Oi" />')).toEqual(['zella/no-dead-button']);
    expect(lint('<Pressable />')).toEqual(['zella/no-dead-button']);
    expect(lint('<Button label="Oi" onPress={go} />')).toEqual([]);
  });

  it('reports hardcoded colors', () => {
    expect(lint('const a = "#C8F542"')).toEqual(['zella/no-hardcoded-color']);
    expect(lint('const a = "rgba(0,0,0,0.5)"')).toEqual(['zella/no-hardcoded-color']);
    expect(lint('const a = "#hashtag"')).toEqual([]);
  });
});
