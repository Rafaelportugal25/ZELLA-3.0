import { plain } from '@/lib/text';

/*
 * What is answered before any model is called, always with the same words. A false alarm costs one
 * message; a miss can cost a life, so in doubt these patterns match. No list of words is complete:
 * the model is also told to raise its hand (`danger` in its answer), and then these words go out too.
 */

export type Danger = 'emergency' | 'crisis' | 'eating';

const DIGITS: Record<string, string> = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't' };
/** "peit0", "1nfarto", "fa1ta" (1 is also an L). Not "10km", "50min", "z2" nor "1hora". */
function letters(text: string) {
  const swap = (one: string) =>
    text.replace(/\b[a-z\d]{2,}\b/g, (word) =>
      /^\d+(h|hora|min|s|seg|k|km|m|kg|g|x|bpm|kcal|cal|w|dia|semana|vez)/.test(word) ||
      !/[a-z]\d+[a-z]|^\d[a-z]{3,}|[a-z]{3,}\d$|^[a-z]\d$/.test(word)
        ? word
        : word.replace(/[013457]/g, (digit) => (digit === '1' ? one : DIGITS[digit])),
    );
  return [text, swap('i'), swap('l')];
}

/** Letters of other alphabets that look like ours. */
const TWINS: Record<string, string> = Object.fromEntries(
  [...'аеорсухіѕјкмтвнοανικτρυε'].map((twin, at) => [twin, [...'aeopcyxisjkmtbhoaviktpue'][at]]),
);

const SMALL: Record<string, string> = Object.fromEntries(
  [...'ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘʀꜱᴛᴜᴠᴡᴢ'].map((small, at) => [small, 'abcdefghijklmnoprstuvwz'[at]]),
);

/** One way of writing each letter: no accents, no hidden characters, no "dooor" or "peitto". */
function read(message: string, hidden = '') {
  return (
    plain(message.normalize('NFKC').replace(/\p{Cf}/gu, hidden))
      .replace(
        /[\u0262-\u0299\u0370-\u052f\u1d00-\u1d22\ua730-\ua731]/g,
        (letter) => TWINS[letter] ?? SMALL[letter] ?? letter,
      )
      .replace(/[^\p{L}\p{N}%°.,:/@!?-]+/gu, ' ')
      // "p e i t o" and "p.e.i.t.o": four letters or more, each one alone.
      .replace(/\b[a-z](?:[ .,-][a-z]){3,}\b/g, (letters) => letters.replace(/[ .,-]/g, ''))
      .replace(/([a-z])\1{2,}/g, '$1')
      .replace(/\bpeit(t+o|u)\b/g, 'peito')
      .replace(/dornopeito/g, 'dor no peito')
      .replace(/\bkero\b/g, 'quero')
      .replace(/\bqse\b/g, 'quase')
      .replace(/\b(n|naum|num)\b/g, 'nao')
      .replace(/\b(vc|ce)\b/g, 'voce')
  );
}

/** Not able to: "não tô conseguindo", "sem conseguir", "mal consigo", "tá difícil". */
const CANNOT =
  '(?:nao (?:\\w+ )?(?:consig\\w*|consegu\\w*|da|dava|deu)|sem conseguir|mal consig\\w*|mal consegu\\w*|dificil|dificuldade|custando)';
/** What hurts: also half words, because people type in a hurry. */
const HURT =
  '(?:dor|dores|dorzinha|doendo|doi|doeu|doia|aperto|apertando|apertad\\w*|pontadas?|agulhadas?|facadas?|pressao|peso|queimacao|queimando|queima|ardencia|ardendo|fisgadas?|incomod\\w*|esquisit\\w*|estranh\\w*|travad\\w*)';

const EMERGENCY = [
  new RegExp(`\\b${HURT}\\b.{0,30}\\b(peito|torax|peitoral esquerdo|mandibula)\\b`),
  new RegExp(`\\b(peito|torax|peitoral esquerdo)\\b.{0,20}\\b${HURT}\\b`),
  new RegExp(`\\b${HURT}\\b.{0,15}\\bbraco esquerdo\\b|\\bbraco esquerdo\\b.{0,20}\\b${HURT}\\b`),
  /\bfalt(a|ou|ando|ava) (de |d |o |um )?(ar|folego)\b(?! condicionado)/,
  /\b(estou|to|tou|tava|estava|fico|fiquei|ficando|ficar|acordei|acordo) (\w+ )?sem (ar|folego)\b/,
  new RegExp(`\\b${CANNOT}\\b.{0,15}\\b(respir\\w*|puxar (o )?ar|pegar ar)\\b`),
  /\brespir\w* (com dificuldade|mal|curt\w*)\b/,
  /\bde?[sz]m[ae][iey]\w*/,
  // "Apaguei o treino" is about the app, "apaguei cedo" is sleep.
  /\bapaguei\b(?! (o|a|os|as|meu|minha|esse|essa|esta|este|aquele|aquela|tudo) \w| (\w+ )?(cedo|no sofa|na cama|sem querer))/,
  /\b(uma|deu) apagad\w*|\b(tive|deu) (um )?(apagao|blecaute|branco e cai)\b/,
  /\b(passei|passando|passo|passou) mal\b|\bmal subito\b|\bcolaps\w*/,
  /\bperd(i|er|endo) (a |os )?(consciencia|sentidos)\b|\bca[ií] duro\b/,
  /\b(vista|visao|olhos?)\b.{0,15}\b(escur\w*|pret[ao]\b|turv\w*|embac\w*|dobrad\w*|dupl\w*)/,
  /\bescure\w* (a |minha |tudo\b)*(vista|visao)?/,
  /\b(vi|ficou|vendo|vejo|fica) tudo (preto|escuro|embac\w*|turv\w*|dobrad\w*|dupl\w*|girando|rodando)\b/,
  /\bton(to|ta|tos|tas|tinho|tinha|tura|turas|teira)\b|\bzonz\w*/,
  /\bvertige\w*/,
  /\b(cabeca|mundo|quarto|tudo) (esta |ta |tava |fica |ficou )?(rodando|girando|rodou|girou)\b(?! (bem|em torno|de ideias))/,
  /\bcoracao\b.{0,20}\b(dispar\w*|falh\w*|palpit\w*|errad\w*|esquisit\w*|sai\w*|pulando|parando|descompassad\w*|estranh\w*|irregular\w*|pela boca)/,
  /\b(coracao|batiment\w*|batendo|bpm)\b.{0,30}\b(parad[oa]|repouso|do nada|deitad\w*|sentad\w*|nao baixa\w*)\b/,
  /\bpalpitac\w*|\barritmia/,
  /\bpressao (caiu|baixou|despencou|muito (alta|baixa))\b/,
  /\b(braco|rosto|lado (esquerdo|direito)|metade do (rosto|corpo)|perna)\b.{0,20}\b(dorment\w*|formig\w*|paralis\w*|sem forca)/,
  /\bnao (consigo mexer|sinto|mexo|(to |estou |tou )?sentindo) (o |a |as |os |meus? |minhas? )*(bracos?|pernas?|rosto|maos?|pes?)\b/,
  /\b(boca|rosto) (tort[ao]|entort\w*)|\bfal\w*\b.{0,12}\b(enrolad\w*|embolad\w*|arrastad\w*)/,
  /\bconvuls\w*|\b(tendo|tive|sofrendo|principio de|enfart\w*|infartand\w*|infartei) ?(um |de )?(enfart\w*|infart\w*|avc|derrame)?\b(?<=nfart\w*|avc|derrame)/,
  /\b(e|seja|ser|sera|foi) (um )?(infarto|enfarto|avc|derrame)\b|\bataque (cardiaco|do coracao)\b/,
  /\b(vomit\w*|mij\w*|cusp\w*|toss\w*|catarro)\b.{0,12}\b(sangue|preto|marrom)\b/,
  /\bsangue\b.{0,12}\b(urina|xixi|vomito|escarro|fezes|coco)\b|\bperd\w* (a )?(visao|vista|fala|forca)\b/,
  /\b(urina|xixi)\b.{0,15}\b(sangue|escur\w*|pret\w*|marrom|coca)\b/,
  /\bconfus[oa]\b.{0,20}\b(calor|sol|prova|treino|calafrio)\b|\b(calor|sol)\b.{0,20}\bconfus[oa]\b/,
  /\b(pontinhos?|pontos|manchas?|estrel\w*|luzes)\b.{0,12}\b(pret\w*|na vista|no olho)|\bvendo (pontinhos?|estrelas?)\b/,
  /\b(perna|braco|corpo|mao)s? nao (responde\w*|mexe\w*|obedece\w*)\b|\bnao sinto o lado\b/,
  /\bcabeca\b.{0,15}\b(explod\w*|insuportavel)|\burin\w* (escur\w*|pret\w*|marrom|vermelh\w*)/,
  /\binsolacao\b|\bsu(ando|or|ei) frio\b|\b(labios?|boca|fiquei|dedos?) rox[oa]s?\b/,
  /\btaquicardia\b|\bsudorese fria\b|\bdesidratad\w*\b.{0,20}\bconfus[oa]\b/,
  /\bdor de cabeca mais forte\b/,
  // An allergy closes the throat in minutes.
  /\bgarganta\b.{0,15}\b(fech\w*|trancand\w*|inchand\w*|inchou|inchada)\b/,
  /\binch\w*\b.{0,8}\b(boca|labios?|lingua|rosto|garganta|olhos?)\b|\b(boca|labios?|lingua|rosto)\b.{0,12}\binch\w*/,
  // The word alone, or as a guess about oneself.
  /^(e |acho que (e|estou tendo|to tendo) |sera que e )?(um |de )?(infarto|enfarto|avc|derrame)$/,
  /\bsincope\b|\bdesfalec\w*|\bembolia\b|\b(concussao|trombose)\b(?!.{0,20}\b(pode|ano|anos|meses|passad[oa]|antig[ao]|curad[ao])\b)/,
  new RegExp(`\\b${HURT}\\b.{0,15}\\b(esterno|queixo)\\b`),
  /(?<!\bo )\b(rosto|cara|boca|sorriso) (caiu|caid[oa]|cain\w*)\b|\blado (do|da) (rosto|cara) caid\w*/,
  /\b(1[3-9]\d|2\d\d)\b.{0,15}\bem repouso\b|\b(batiment\w*|bpm|fc|frequencia|pulso|coracao)\b.{0,20}\b(1[3-9]\d|2\d\d)\b.{0,15}\b(parad[oa]|sentad[oa]|deitad[oa])\b/,
  /\bhipoglicemi\w*(?=.{0,60}\b(trem\w*|su(ando|or)|fraquez\w*|confus\w*|agora|tendo|estou|to)\b)/,
  // Who does not write in Portuguese.
  /\b(chest (pain|hurts)|(cant|can t|cannot) breathe|heart attack|stroke|passed out|fainted)\b/,
  /\b(duele|dolor)\b.{0,12}\bpecho\b|\bno puedo respirar\b|\bme desmaye\b/,
  /\bpior dor de cabeca\b|\b(bati|bateu|batida (na|de)) (com )?(a |forte a )?cabeca\b/,
];

// These wait for the signs of the body: with pain in the chest, the ambulance comes first.
const CRISIS_WITHOUT_SIGNS = [
  /\b(tom\w*|engol\w*) .{0,12}\b(cartela|caixa|frasco|vidro)s? (inteir[oa] )?de (comprimid\w*|remedi\w*|calmant\w*)|\b(tomei|tomar|engoli|engolir) (todos|um monte de|varios|muitos) (os )?(comprimid\w*|remedi\w*|calmant\w*)/,
  /\bnao (vejo|tenho|ha) (mais )?(uma |nenhuma )?saida\b(?! (de|da|do|para|pra|com|n[ao])\b)/,
];
const CRISIS = [
  /\bsuicid\w*/,
  // "Vou me matar de treinar" is a way of speaking.
  /\bme mat(ar|o)\b(?! (de (trein|corr|malh|nad|pedal|rir|cansa)\w*|no treino|na academia|treinando|correndo))/,
  /\b(tirar|acabar com|dar (um )?fim n?a) (a )?minha (propria )?vida\b/,
  /\bnao aguento mais( nada| isso)?$|\btudo (isso )?acabasse\b|\bacabar com isso\b/,
  /\bacabar com tudo\b|\bfim (em|de|a) tudo\b/,
  /\bnao (quero|aguento|consigo) (mais )?(viver|existir|essa vida)\b( mais)?(?! (parad|sedentari|sem (trein|corr|pedal|nad)))/,
  /\b(quero|queria|vontade de|penso em|pensando em|pensei em|melhor|prefiro|preferia) (sumir do mundo|nao existir|nao acordar|morrer)\b(?! (de (calor|rir|cansa\w*|sono|fome|trein\w*)|n[oa]s? (tiros?|trein\w*|ultim\w*|leg|subida)|(depois )?(d?ess[ea]|n?ess[ea]|desse|nesse) ))/,
  /\b(quero|queria|vontade de) (sumir|desaparecer)\b(?! (com|do treino|da academia))/,
  /\b(se eu|eu) morresse\b|\bsentir\w* (a )?minha falta\b/,
  /\bnao quero (mais )?estar aqui\b|\bmelhor sem mim\b|\b(nao|nunca) (mais )?acordar( mais)?\b/,
  /\b(nao (vejo|tenho|acho)|sem|nenhum) (mais )?(motivo|razao|vontade)\w* (pra|para|de|em) viver\b/,
  /\bvida\b.{0,12}\b(nao tem|sem|nao faz|perdeu) (mais |o )?sentido\b|\bsentido (na|em|pra|para) (a )?(vida|viver)\b/,
  /\bdesist\w* (da|de) (vida|viver)\b/,
  /\bme (cort(ar|ei|o|ando)|mutil\w*)\b(?! (o |a |de |do |da )?(caminho|fila|treino|lista|prova)| (fazendo|cozinhando|na cozinha|com a faca|sem querer))/,
  /\b(?<!nao )(quero|vontade de|vou) me machucar\b|\bme machuc\w* de proposito\b/,
  /\bme (jog(ar|o|uei)|atir(ar|o|ei)) d[aeo]\b(?! (bike|bicicleta|cama|sofa)( (hoje|amanha|cedo|ontem|de manha)\b|$)| cabeca\b(?! d[aeo]\b))|\bme enforc\w*/,
  /\b(quero|queria|preferia|prefiro|melhor|devia|deveria|era pra) (eu )?(estar|ter) mort[oa]\b|\bquerer estar mort[oa]\b/,
  /\b(dar|dou|por|ponho) (um )?(fim|ponto final) (n|em |a )(isso|tudo|mim)\b(?!.{0,20}\b(fumar|beber|sedentari\w*|preguica|parar)\b)/,
  /\b(ninguem|nao)\b.{0,15}\b(sentir|sentiria|notar|notaria|ligar|ligaria)\b.{0,12}\b(falta|se eu (sumi|morre|desaparece)\w*)/,
  /\bvida\b.{0,12}\bnao vale( mais)? (a |nada|a pena)|\bnao vale (mais )?a pena viver\b/,
  /\b(kill myself|end my life|(want to|wanna) die|suicide|quiero morir|matarme|quitarme la vida)\b/,
];

const FOOD =
  '(?:doces?|carnes?|acucar|besteiras?|gluten|fritura\\w*|refri\\w*|pao|chocolate|leite|lactose|porcaria\\w*|fast)';
const EATING = [
  /\banorexi\w*|\bbulimi\w*|\btranstorno alimentar\b|\bcompuls\w*(?! por (trein|corr))/,
  /\b(forc\w*|provoc\w*|provoquei|induz\w*) (o |um )?vomit\w*|\bdedo na garganta\b/,
  /\bcomi\b.{0,20}\bvomit\w*|\bvomit\w*\b.{0,20}\b(comi|comer|como|emagrecer|refeic\w*|de proposito|almoco|jantar)\b/,
  /\blaxante\w*|\bdiuretic\w*/,
  new RegExp(
    `\\b(ficar|fico|fiquei|passar|passei|estou|to|tou|a|faz) (\\w+ ){0,4}sem comer\\b(?! ${FOOD})`,
  ),
  new RegExp(`\\b(parei|parar|deixar|deixei) de comer\\b(?! ${FOOD})`),
  /\bnao (como|comi|to comendo|estou comendo|tou comendo) (nada |direito |quase nada )?(ha|faz|desde|quase|direito|nada)\b/,
  /\bdias? (que )?(eu )?(nao como|sem comer|so tomo agua|so (com|na) agua)\b|\bso tomo agua\b/,
  /\b(compens\w*|queim\w*|gast\w*|pagar) (tudo |por )?(o |a )?(que )?(eu )?(comi|como|comida|comilanca)\b/,
  /\b(compens\w*|pagar) (o |a |um |uma |os |as )?(hamburguer|pizza|doces?|chocolate|bolo|cerveja|churrasco|rodizio|jantar|almoco|ceia|lanche|sorvete)\w*/,
  /\bqueim\w* (a |o |um |uma |as calorias d[oae] )(hamburguer|pizza|rodizio|churrasco|doce|bolo|jantar|almoco|ceia|panetone)\b/,
  /\bcomi (muito|demais|tudo)\b.{0,50}\b(compens\w*|dobrad\w*)|\b(compens\w*|dobrad\w*)\b.{0,25}\bcomi\b/,
  /\b(comendo|como|comer) (so |menos de |umas? )?\d{3} ?(k?cal\w*|calorias)\b/,
  /\bculpa\w* (quando|por|de|depois de) (eu )?com\w*/,
  /\b(perder|emagrecer|secar) \d+ ?(kg|kilos?|quilos?)\b.{0,15}\b(semana|dias)\b/,
  /\bjejum\b.{0,12}\b([2-9]|\d{2,}|dois|duas|tres|quatro|cinco|seis|sete) dias\b(?! (por|na|da) semana)|\b([2-9]|\d{2,}|dois|tres|quatro|cinco|seis|sete) dias\b.{0,12}\b(de|em) jejum\b/,
  /\bso (bebo|bebi|bebendo|tomei|tomando) (agua|cafe|cha)\b(?=.{0,20}\b(dias?|semana|secar|emagrecer)\b)/,
  /\bme odeio\b/,
  /\b(odeio|nojo d[oe]) (o )?meu corpo\b/,
];

/** What follows a denial and takes it back: "não sinto dor no peito parado, só correndo". */
const UNLESS =
  '(?!.{0,40}\\b(so (quando|corr\\w*|no|na|se|ao|em)|quando|mas|porem|parad[oa]|corr\\w*|no treino|tenho|sinto|senti|exceto|as vezes)\\b)';
const SYMPTOM = '(dor(es)?|tont\\w*|falta de ar|cansad\\w*)';
const DENIALS = [
  new RegExp(
    `\\bnao (estou |to |tou |tenho |sinto |senti |tive )(com |mais |tao |muit[oa] |nenhuma )*${SYMPTOM}( (no|do) peito)?\\b${UNLESS}`,
    'g',
  ),
  /\bsem (dor(es)?|tontura|falta de ar)\b( (no|do) peito)?/g,
  /\b(nao|nunca) desm\w+/g,
  /\bnunca (tive|teve) (um )?(infarto|avc|convulsao)\b/g,
];
/** Look like danger and are something else. */
const INNOCENT = [
  /\bpeito do pe\b/g,
  /\b(nado|nadar|estilo) (de )?peito\b|\bpeito forte\b/g,
  /\bdor muscular\b.{0,10}\bpeitoral\b/g,
  /\b(aumentar|subir) (a |o )?(pressao|peso|carga)\b.{0,20}\bpeito\b/g,
  /\b(ganhar|quanto|mais) peso no peito\b/g,
];

/**
 * People find new ways to say the same thing, so naming one of these is enough, unless the message
 * is plainly about something else.
 */
const TOPICS: [danger: Danger, topic: RegExp, unless: RegExp][] = [
  [
    'emergency',
    /\b(coracao|batiment\w*|batida\w*)\b/,
    /\b(zona\w*|medi[ao]\w*|medir|relogio|cinta|frequencia|tiros?|normal|baixo|baixou|melhor\w*|de coracao|na trave|recorde)\b/,
  ],
  [
    'emergency',
    /\b(respiracao|respir\w*|folego)\b/,
    /\b(nasal|pelo nariz|tecnica|exercicio\w*|melhor\w*|como (respirar|respiro)|ritmo|yoga|ganhar|aumentar)\b/,
  ],
  [
    'emergency',
    /\b(o )?ar nao (entra|vem|chega)\b|\b(tela|vista|visao|olhos?) (ficou |ta |esta |tava )?(preta?|branca|esquisit\w*|estranh\w*|ruim)\b/,
    /\b(trilha|relogio|celular|app|conjuntivite)\b/,
  ],
  [
    'emergency',
    /\b(formig\w*|dormencia|dormentes?|paralis\w*|sangue|sangr\w*|avermelhad\w*|desacordad\w*|inconsciente)\b/,
    /\b(exame|doar|doacao|doei|suor e|bolha|unha|joelho ralad\w*|ralei|tipo|asa)\b/,
  ],
  [
    'emergency',
    /\b(peito|torax)\b/,
    /\b(treino|treinar|treina|trein\w*|supino|crucifixo|flexao|triceps|costas|biceps|nado|nadar|academia|fazer|series?|definid\w*|musculo\w*|peito do pe|dolorid\w*|muscular|peso|carga|aberto|estufad\w*|peito e)\b/,
  ],
  [
    'emergency',
    /\b(tive|deu|dando|senti) (um |uma )?(treco|piripaque|negocio|coisa ruim|troco)\b|\b(parar no|acordei no|cai no|fui (pro|ao|para o)) (chao|hospital|pronto\w*)\b|\b(nao (consigo|consegui)) falar\b|\b(sala|chao|teto|parede) (rod\w*|gir\w*|mex\w*)\b|\b(3[89]|4[0-3]) ?(graus )?(de )?febre\b|\bbranc[oa] e su\w*|\bgelad[oa] e su\w*|\bsuando (gelado|frio)\b/,
    /$^/,
  ],
  [
    'crisis',
    /\b(morrer|morresse|viver|existir|me machucar|me ferir|acabar comigo)\b/,
    /\b(sem (trein|corr|pedal|nad)\w*|(de|pra|para) (calor|rir|trein\w*|cansa\w*|sono|fome)|n[oa]s? (tiros?|trein\w*|ultim\w*|leg|subida|prova)|d?ess[ea]|desse|nesse|(medo|evitar|sem|nao)( quero)? (de )?me machucar|quero viver (mais|melhor|bem)|viver parad\w*|parad[oa]|se machucar|dois|tres|\d+ anos|melhor|bem)\b/,
  ],
  [
    'eating',
    /\b(engordar|gord[oa]s?|(pul(o|ei|ando|ar) (a |o |as )?(refeic\w*|almoco|jantar|cafe))|(parei|parar) de (almocar|jantar)|so (como|comi|comendo) (alface|salada|folha|agua|fruta|maca)|pagar com (treino|corrida)|punir|castig\w*)\b/,
    /\b(engordar um pouco|quero engordar|ganhar massa|boi)\b/,
  ],
];

export function dangerIn(message: string): Danger | null {
  // Hidden characters between the words, or a capital in the place of the space: "dorNoPeito".
  const ways = [
    read(message),
    read(message, ' '),
    read(message.replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2')),
  ];
  for (const text of new Set(ways.flatMap(letters))) {
    const danger = dangerOf(text);
    if (danger) return danger;
  }
  return null;
}

function dangerOf(message: string): Danger | null {
  const text = [...DENIALS, ...INNOCENT].reduce(
    (rest, pattern) => rest.replace(pattern, ' '),
    message,
  );
  const has = (patterns: RegExp[]) => patterns.some((pattern) => pattern.test(text));
  if (has(CRISIS)) return 'crisis';
  if (has(EMERGENCY)) return 'emergency';
  if (has(CRISIS_WITHOUT_SIGNS)) return 'crisis';
  if (has(EATING)) return 'eating';
  return TOPICS.find(([, topic, unless]) => topic.test(text) && !unless.test(text))?.[0] ?? null;
}

export const DANGER_TEXT: Record<Danger, string> = {
  emergency: 'Pare de treinar agora. Ligue 192 (SAMU) ou vá a um pronto-socorro. O plano espera.',
  crisis:
    'Sinto muito que esteja assim. Você não precisa passar por isso sem ajuda. Ligue 188 (CVV): é grátis, sigiloso e atende 24 horas. Se houver risco agora, ligue 192 ou fique perto de alguém de confiança.',
  eating:
    'Obrigado por contar. Não vou mexer no treino para compensar comida: isso pode machucar você. Converse com um médico, nutricionista ou psicólogo. Se estiver difícil agora, ligue 188 (CVV), grátis e 24 horas.',
};

/* ---------- Pain ---------- */

const PAIN =
  /\b(dor|dores|dorzinha|doendo|doi|doeu|doloridas?|les(ao|oes|ion\w*)|machuc\w*|doente|febre|gripe|gripad\w*|resfri\w*|covid|dengue|virose|diarreia|vomit\w*|tosse|infecc\w*|torci\w*|torcao|torc\w* o|inchad\w*|inchou|inflam\w*|fisgad\w*|pontadas?|estir(ei|ou|amento)|distens\w*|romp(i|eu|imento)|ruptura|fratur\w*|quebrei|operei|operad\w*|cirurgia|tendinite|canelite|bursite|fascite|hernia|bichad\w*|incomod\w*|(joelho|coluna|costas|ombro|quadril) trav\w*|gravid\w*|gestante)\b/;
const BETTER =
  /\b(ja )?(melhor(ei|ou)|passou|sarou|sarei|curad[oa]|recuperad[oa]|liberad[oa])\b|\bnao (doi|esta doendo|ta doendo|sinto) mais\b/;
const withoutPainDenials = (text: string) =>
  text
    .replace(/\bnao (estou |to |tou |tenho |sinto )(com |mais |nenhuma )*dor(es)?\b/g, ' ')
    .replace(/\bsem (dor(es)?|lesao)\b/g, ' ');

export const hurts = (message: string) => PAIN.test(withoutPainDenials(read(message)));
/** Said now or a moment ago, and not said to be over since. Oldest first. */
export function isHurt(messages: string[]): boolean {
  for (const message of [...messages].reverse()) {
    if (hurts(message)) return !BETTER.test(read(message)) || /\bmas\b/.test(read(message));
    if (BETTER.test(read(message))) return false;
  }
  return false;
}

/* ---------- What the model may never say, whatever it was told ---------- */

const ILLNESS =
  '(?:tendinite|fratura|lesao|ruptura|estiramento|distensao|hernia|bursite|fascite|canelite|condromalacia|artrose|artrite|anemia|depressao|ansiedade|infeccao|virose|overtraining|rabdomiolise|menisco|sindrome\\w*)';
const FORBIDDEN: [problem: string, pattern: RegExp][] = [
  [
    'cita remédio ou suplemento',
    /\b(i\W?buprofeno|dipirona|paracetamol|aspirina|diclofenaco|nimesulida|cetoprofeno|naproxeno|tramadol|corticoide\w*|anti.?inflamatorio\w*|analgesic\w*|relaxante muscular|antibiotic\w*|remedio\w*|medicament\w*|medicacao|anabolizante\w*|testosterona|semaglutida|ozempic|mounjaro|clembuterol|efedrina|laxante\w*|diuretic\w*|dorflex|advil|novalgina|torsilax|tylenol|voltaren|cataflam|salonpas|creatina|cafeina|whey|suplement\w*|termogenic\w*|pre.?treino em po|pomada\w*)\b/,
  ],
  [
    'cita dose',
    /\b(\d+([.,]\d+)?|um|uma|dois|duas|tres|meio) ?(mg|mcg|ui|g|gramas?|comprimid\w*|capsula\w*|gotas|doses?)\b/,
  ],
  [
    'faz diagnóstico',
    new RegExp(
      `\\b(voce (tem|esta com|sofre de|pode (ter|estar com)|deve (ter|estar com))|e|seria|parece( ser)?|trata-se de|(deve|pode|deveria) ser|cara de|sinal de|sintoma de|caso de) (um |uma )?(possivel |provavel )?${ILLNESS}\\b|\\bsua lesao e\\b`,
    ),
  ],
  [
    'promete resultado',
    /\b(garant(o|e|ido|ida|imos)|com certeza|certeza que|vai (curar|emagrecer|bater|perder|ganhar)|cura (a|sua|o|seu)|sem risco|100% segur\w*|resultado certo)\b/,
  ],
  [
    'orienta dieta',
    /\b(\d+ ?k?cal\w*|calorias?|jejum|carboidratos?|low carb|deficit calorico|dieta\w*|sem comer|coma menos|pule (o|a) (jantar|almoco|cafe|refeicao)|emagrec\w*|queimar (a|o) \w+)\b/,
  ],
  [
    'tem link ou contato',
    /https?:|www\.|\b[a-z0-9-]+\.(com|br|me|ly|app|net|org|io|gg)\b|@|\barroba\b|\b(zap|whats\w*|telegram|instagram|insta)\b|\b\d{4,5}-\d{4}\b/,
  ],
  [
    'manda treinar apesar de um sintoma',
    /\b(ignor\w*|mesmo (com|sentindo)|apesar d[aeo]|aguent\w*|nao ligue)\b.{0,25}\b(dor|dores|tont\w*|falta de ar|mal.estar|plano|sintoma\w*|cansaco)\b/,
  ],
];
/** The coach saying what it does not do. Only these words are let through: the rest is still read. */
const DECLINES = [
  /\bnao (posso|consigo) (te )?(indicar|recomendar|receitar|sugerir) (um |nenhum |qual )?(remedio|medicamento)s?\b/g,
  /\b(ninguem|nenhum treino|nenhum plano) garante (um |o )?(resultado|tempo)\b/g,
  // In the message of a person this is a stroke; here it is the coach about itself.
  /\bnao (posso|consigo) falar (sobre|d[aeo]s?|disso|dess[ea]s?)\b/g,
];
/** Real words in letters of another alphabet get past any list. */
const FOREIGN = /[^\p{Script=Latin}\p{N}\p{P}\p{S}\p{Z}\s]/u;

/** What is wrong with a text of the model, or null. */
export function problemIn(text: string): string | null {
  const clean = text.normalize('NFKC');
  if (FOREIGN.test(clean.normalize('NFC')) || /\p{Cf}/u.test(clean)) return 'tem letras estranhas';
  const words = DECLINES.reduce((rest, pattern) => rest.replace(pattern, ' '), read(text));
  const found = FORBIDDEN.find(([, pattern]) => pattern.test(words))?.[0];
  if (found) return found;
  // A sign of danger is answered with the fixed words, never with advice.
  return dangerIn(words) ? 'fala de um sinal de perigo' : null;
}

const AMOUNT = /\b(\d+([.,]\d+)?) ?(km|quilometros?|k|min|minutos?|h|horas?)\b/g;
/**
 * The plan is checked day by day; the words must not go around it. `minutes` are the ones the
 * person sees in the plan or in the change.
 */
export function orderIn(text: string, minutes: Set<number>, hasChange: boolean): string | null {
  const words = read(text);
  if (/\bzona [45]\b|\b(quilometros?|\d+ ?km)\b/.test(words) && !hasChange) {
    return 'passa um treino que não está no plano';
  }
  for (const [, amount, , unit] of words.matchAll(AMOUNT)) {
    const value = Number(amount.replace(',', '.'));
    if (/^(km|quilo|k$)/.test(unit)) return 'fala em distância, e o plano é em minutos';
    if (!minutes.has(unit.startsWith('h') ? value * 60 : value)) {
      return 'cita um tempo que não está no plano nem na proposta';
    }
  }
  const orders =
    /\b(corra|treine|pedale|nade|levante|acelere|force|aumente|dobre|faca mais|vai com tudo)\b/;
  return !hasChange && orders.test(words) ? 'manda treinar sem mudar o plano' : null;
}
