/*
 * Names that would pass for another one, or for the team. The server decides, with the same rule
 * (supabase/migrations/20261229000000_safety.sql): here the person hears it before sending.
 */
const HIDDEN =
  /[\u0001-\u001F\u007F-\u009F\u00AD\u034F\u061C\u115F\u1160\u180E\u200B\u200C\u200E\u200F\u2028-\u202E\u2060-\u206F\u3164\uFEFF\uFFA0]/;
const TEAM =
  /\b(admin|administrador|administradora|administracao|moderador|moderadora|moderacao|suporte)\b/;
const LOOKALIKE =
  /^(equipe|time|app|suporte|oficial)?[z2]e(ll|11|l1|1l|ii)a(app|oficial|suporte|sports|pro)?$/;

/** A club may say that it has a moderator; a person called "Moderador" is pretending. */
export function isFreeName(name: string, of: 'person' | 'group' = 'person') {
  const plain = name
    .normalize('NFD')
    .replace(/[\u0300-\u036F]/g, '')
    .toLowerCase();
  const mixesAlphabets = /[a-z]/i.test(name) && /[\u0370-\u052F]/.test(name);
  return !(
    HIDDEN.test(name) ||
    mixesAlphabets ||
    /\bzella\b/.test(plain) ||
    (of === 'person' && TEAM.test(plain)) ||
    LOOKALIKE.test(plain.replace(/[^a-z0-9]/g, ''))
  );
}

/** What everybody tries first when guessing the password of somebody. */
const COMMON =
  /^(\d+|(.)\2+|(senha|password|qwerty\w*|asdf\w*|abc|abcd|admin|zella|brasil|flamengo|corinthians|iloveyou|teamo)[\d!@#.]*)$/i;
export const isCommonPassword = (password: string) => COMMON.test(password);
