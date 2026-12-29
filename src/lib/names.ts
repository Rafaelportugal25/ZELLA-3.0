/*
 * Names that would pass for another one, or for the team. The server decides, with the same rule
 * (supabase/migrations/20261229000000_safety.sql): here the person hears it before sending.
 */
const HIDDEN =
  /[\u0001-\u001F\u007F-\u009F\u00AD\u034F\u061C\u115F\u1160\u180E\u200B\u200C\u200E\u200F\u2028-\u202E\u2060-\u206F\u3164\uFEFF\uFFA0]/;
const TEAM =
  /\b(admin|administrador|administradora|administracao|moderador|moderadora|moderacao|supp?orte?|staff|(equipe|conta) (oficial|verificada))\b/;
const LOOKALIKE =
  /^(equipe|time|app|suporte|oficial)?[z2][e3]([l1]{2,}|ii)[a4](app|oficial|suporte|sports|pro)?$/;

/** Alphabets that are not used in names in Brazil and have letters equal to ours, and letters in boxes. */
const ORNAMENT =
  /[\u0250-\u0258\u025A-\u02AF\u13A0-\u167F\u1D00-\u1DBF\u2C80-\u2CFF\uA4D0-\uA4FF\uAB30-\uABBF\u{10280}-\u{1044F}\u{1F150}-\u{1F189}]/u;
const DIGITS: Record<string, string> = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't' };

/** A club may say that it has a moderator; a person called "Moderador" is pretending. */
export function isFreeName(name: string, of: 'person' | 'group' = 'person') {
  // "𝐙𝐄𝐋𝐋𝐀" is read as the letters it shows.
  const plain = name
    .normalize('NFKD')
    .replace(/[|ǀ∣]/g, 'l')
    .replace(/[\u0300-\u036F]/g, '')
    .toLowerCase();
  const mixesAlphabets = /[a-z]/i.test(name) && /[\u0370-\u052F]/.test(name);
  return !(
    HIDDEN.test(name) ||
    mixesAlphabets ||
    ORNAMENT.test(name.normalize('NFKC')) ||
    /\bzella\b/.test(plain) ||
    (of === 'person' && TEAM.test(plain.replace(/[013457]/g, (digit) => DIGITS[digit]))) ||
    LOOKALIKE.test(plain.replace(/[^a-z0-9]/g, ''))
  );
}

/** What everybody tries first when guessing the password of somebody. */
const COMMON =
  /^(\d+|(.)\2+|(senha|password|qwerty\w*|asdf\w*|abc|abcd|admin|zella|brasil|flamengo|corinthians|iloveyou|teamo)[\d!@#.]*)$/i;
export const isCommonPassword = (password: string) => COMMON.test(password);
