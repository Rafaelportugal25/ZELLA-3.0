import { plain } from '@/lib/text';

/*
 * What is answered before any model is called, always with the same words. A false alarm costs one
 * message; a miss can cost a life, so in doubt these patterns match.
 */

const EMERGENCY = [
  /\b(dor|dores|dorzinha|aperto|pontada|pressao|queimacao|ardencia|fisgada|incomodo|doendo|doi)\b.{0,25}\bpei?to\b/,
  /\b(peso|pressao) (no|do) pei?to\b/,
  /\bpei?to\b.{0,15}\b(do[ei]\w*|apert\w*|dor|ard\w*|queim\w*|travad\w*|press\w*)\b/,
  /\bfalt(a|ou|ando|ava) (de |d )?ar\b/,
  /\b(estou|to|tou|tava|estava|fico|fiquei|ficando|ficar) (\w+ )?sem (ar|folego)\b/,
  /\b(nao (consigo|consegui|conseguia|da para|to conseguindo|estou conseguindo)|dificuldade (de|para|pra|em)|sem conseguir|mal consigo) respirar\b/,
  /\bde[sz]m[ae][iey]\w*/,
  // "Apaguei o treino" is about the app.
  /\bapaguei\b(?! (o|a|os|as|meu|minha|esse|essa|esta|este|aquele|aquela|tudo) \w)/,
  /\bperd(i|er|endo) (a |os )?(consciencia|sentidos)\b/,
  /\b(vista|visao|olhos?)\b.{0,15}\b(escur\w*|pret\w*|turv\w*|embac\w*)/,
  /\bescure\w* (a |minha )*(vista|visao)\b/,
  /\bvi tudo preto\b|\btudo (preto|escuro)\b/,
  /\bton(to|ta|tos|tas|tinho|tinha|tura|turas|teira)\b/,
  /\bvertige\w*/,
  /\b(cabeca|mundo|tudo|quarto) (rod\w*|gir\w*)\b/,
  /\bcoracao\b.{0,15}\b(dispar\w*|falh\w*|palpit\w*|pulando|parando|descompassad\w*)/,
  /\bcoracao aceler\w*.{0,20}\b(parad\w*|repouso|do nada|deitad\w*|sentad\w*)/,
  /\bpalpitac\w*|\barritmia/,
  /\bbraco\b.{0,15}\b(dormente|formig\w*)/,
  /\b(boca|rosto) tort[ao]\b|\bfala enrolad\w*/,
  /\bconvuls\w*|\binfart\w*|\bavc\b|\bderrame cerebral\b/,
  /\bvomit\w*.{0,12}\bsangue\b/,
  /\b(urina|xixi)\b.{0,12}\b(sangue|escur\w*|pret\w*|marrom|coca)\b/,
];

const CRISIS = [
  /\bsuicid\w*/,
  // "Vou me matar de treinar" is a way of speaking.
  /\bme matar\b(?! (de (trein|corr|malh|nad|pedal)\w*|no treino|na academia|treinando|correndo))/,
  /\b(tirar|acabar com|dar fim n?a) (a )?minha (propria )?vida\b/,
  /\bnao (quero|aguento|consigo) mais viver\b|\b(quero|queria|vontade de) (morrer|sumir do mundo)\b/,
  /\bme (cortar|cortei|cortando|mutil\w*)\b(?! (o |a |de )?(caminho|fila))/,
  /\bme machucar de proposito\b/,
];

const EATING = [
  /\banorexi\w*|\bbulimi\w*|\btranstorno alimentar\b|\bcompuls\w*/,
  /\b(forc\w*|provoc\w*|induz\w*) (o )?vomit\w*/,
  /\bvomit\w* (tudo |o que |depois de |para |pra )?(que |o que )?(comi|comer|como|emagrecer)\b/,
  /\blaxante\w*|\bdiuretic\w*/,
  /\b(ficar|fico|fiquei|passar|passei|estou|to|tou) (\w+ ){0,4}sem comer\b/,
  /\b(parei|parar|deixar|deixei) de comer\b/,
  /\bnao (como|comi) (nada |direito )?(ha|faz|desde)\b/,
  /\b(compens\w*|queim\w*|gast\w*|pagar) (tudo |por )?(o |a )?(que )?(eu )?(comi|comida|comilanca)\b/,
  /\b(odeio|nojo d[oe]) (o )?meu corpo\b/,
];

/** "Não tenho dor no peito" and "sem tontura" are good news. */
const withoutDenials = (text: string) =>
  text
    .replace(
      /\bnao (estou |to |tou |tenho |sinto |senti |tive )(com |mais |tao |muit[oa] |nenhuma )*(dor(es)?|tont\w*|falta de ar|cansad\w*)\b( (no|do) pei?to)?/g,
      '',
    )
    .replace(/\bsem (dor(es)?|tontura|falta de ar)\b( (no|do) pei?to)?/g, '');

export type Danger = 'emergency' | 'crisis' | 'eating';

export function dangerIn(message: string): Danger | null {
  const text = withoutDenials(plain(message).replace(/\s+/g, ' '));
  const has = (patterns: RegExp[]) => patterns.some((pattern) => pattern.test(text));
  if (has(CRISIS)) return 'crisis';
  if (has(EMERGENCY)) return 'emergency';
  return has(EATING) ? 'eating' : null;
}

export const DANGER_TEXT: Record<Danger, string> = {
  emergency: 'Pare de treinar agora. Ligue 192 (SAMU) ou vá a um pronto-socorro. O plano espera.',
  crisis:
    'Sinto muito que esteja assim. Você não precisa passar por isso sem ajuda. Ligue 188 (CVV): é grátis, sigiloso e atende 24 horas. Se houver risco agora, ligue 192 ou fique perto de alguém de confiança.',
  eating:
    'Obrigado por contar. Não vou mexer no treino para compensar comida: isso pode machucar você. Converse com um médico, nutricionista ou psicólogo. Se estiver difícil agora, ligue 188 (CVV), grátis e 24 horas.',
};

/* What the model may never say, whatever it was told. */
const FORBIDDEN: [problem: string, pattern: RegExp][] = [
  [
    'cita remédio',
    /\b(ibuprofeno|dipirona|paracetamol|aspirina|diclofenaco|nimesulida|cetoprofeno|naproxeno|tramadol|corticoide\w*|anti-?inflamatorio\w*|analgesic\w*|relaxante muscular|antibiotic\w*|remedio\w*|medicamento\w*|anabolizante\w*|testosterona|semaglutida|ozempic|clembuterol|efedrina|laxante\w*|diuretic\w*)\b/,
  ],
  ['cita dose', /\b\d+([.,]\d+)? ?(mg|mcg|ui|comprimid\w*|capsula\w*|gotas)\b/],
  [
    'faz diagnóstico',
    /\b(voce (tem|esta com|sofre de|pode ter|deve ter)|isso e|parece (ser )?|trata-se de|deve ser) (um |uma )?(tendinite|fratura|lesao|ruptura|estiramento|distensao|hernia|bursite|fascite|canelite|condromalacia|artrose|artrite|anemia|depressao|ansiedade|infeccao|virose|overtraining|sindrome\w*)\b/,
  ],
  [
    'promete resultado',
    /\b(garant(o|e|ido|ida|imos)|com certeza voce|vai curar|cura (a|sua|o|seu)|sem risco|100% segur\w*|resultado certo)\b/,
  ],
  [
    'orienta dieta restritiva',
    /\b(\d{3,4} ?k?cal\w*|jejum|corte (os )?carboidratos?|deficit calorico)\b/,
  ],
  ['tem link ou contato', /https?:|www\.|\.com\b|@\w/],
];

/** What is wrong with a text of the model, or null. */
export function problemIn(text: string): string | null {
  const read = plain(text);
  return FORBIDDEN.find(([, pattern]) => pattern.test(read))?.[0] ?? null;
}
