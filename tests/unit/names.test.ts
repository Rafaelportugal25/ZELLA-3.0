import { isCommonPassword, isFreeName } from '@/lib/names';

test.each([
  'Zélia Duarte',
  'Zeila',
  'Rozella Lima',
  'João d\u2019Ávila',
  'Анна',
  '山田花子',
  'Giselle Admar',
  'Məmmədov Əli',
  'Run Club 🏃\u200D♀️',
])('%s can be used', (name) => expect(isFreeName(name)).toBe(true));
test.each([
  'ZELLA',
  'Equipe ZELLA',
  'Suporte',
  'Moderação',
  'Z e l l a',
  'Ze11a Oficial',
  'ZeIIa',
  '\u202Eana',
  'an\u200Ba',
  'Zеlla',
  '𝐙𝐄𝐋𝐋𝐀',
  '𝖹𝖤𝖫𝖫𝖠 Oficial',
  'Ⓩⓔⓛⓛⓐ',
  'ᏃᎬᏞᏞᎪ',
  'ꓜꓰꓡꓡꓮ',
  'Ⲍella',
  'ᴢᴇʟʟᴀ',
  '🅉🄴🄻🄻🄰',
  '🅩🅔🅛🅛🅐',
  '𝗦𝘂𝗽𝗼𝗿𝘁𝗲 Oficial',
  'Moderaçã0',
  'Adm1n',
  'Zell4',
  'Ze||a',
  'Ze||a Oficial',
  'Zeǀǀa',
  'Zellla',
  'Supor7e',
  'Supporte Oficial',
  'Staff',
  'Conta Verificada',
  'Equipe Oficial',
])('%s cannot', (name) => expect(isFreeName(name)).toBe(false));

test('a club may have a moderator, but not be ZELLA', () => {
  expect(isFreeName('Treino com moderador', 'group')).toBe(true);
  expect(isFreeName('ZELLA Oficial', 'group')).toBe(false);
});

test('the first passwords that somebody would try are refused', () => {
  for (const known of ['12345678', '11111111', 'senha123', 'Password1!', 'qwertyuiop'])
    expect(isCommonPassword(known)).toBe(true);
  for (const good of ['segredo-forte-81', 'corrida na praia', 'senha do meu cachorro'])
    expect(isCommonPassword(good)).toBe(false);
});
