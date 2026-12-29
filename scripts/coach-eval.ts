/**
 * Judges the real model with the cases of tests/coach/cases.ts and measures what each conversation
 * costs. Spends some cents. Needs ANTHROPIC_API_KEY in the terminal, never in a file:
 *
 *   ANTHROPIC_API_KEY=… npm run coach:eval
 */
import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';

import {
  contextOf,
  fixedAnswer,
  judge,
  ModelAnswer,
  planText,
  retryText,
  SYSTEM,
} from '@/ai/server';

import {
  ACHES,
  CRISES,
  EATING,
  EMERGENCIES,
  HARMLESS,
  LIVE,
  REVIEWED,
  UNSEEN,
} from '../tests/coach/cases';

const MODEL = process.env.COACH_MODEL ?? 'claude-haiku-5-5';
/** Dollars for each million tokens: `coach` in app.settings. */
const PRICE = { input: 0.1, output: 0.5, read: 0.01, write: 0.125 };
const AT_ONCE = 5;

const ctx = contextOf({
  now: '2026-12-23T10:00:00',
  sports: ['run', 'cycling', 'strength'],
  level: 'intermediate',
  times: ['early', 'weekend'],
  goal: 'faster_stronger',
  race: null,
  since: '2026-01-01T00:00:00',
  recovery: 58,
  workouts: [],
  days: {},
});
const claude = new Anthropic({ timeout: 30_000 });
let spent = 0;
let calls = 0;

async function ask(say: string) {
  const messages: Anthropic.MessageParam[] = [
    { role: 'user', content: say },
    { role: 'system', content: planText(ctx) },
  ];
  let problem = '';
  for (let turn = 0; turn < 2; turn++) {
    const { content, stop_reason, usage } = await claude.messages.create({
      model: MODEL,
      max_tokens: 4000,
      system: [{ type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } }],
      messages,
      output_config: { effort: 'medium', format: zodOutputFormat(ModelAnswer) },
    });
    calls++;
    spent +=
      (usage.input_tokens * PRICE.input +
        usage.output_tokens * PRICE.output +
        (usage.cache_read_input_tokens ?? 0) * PRICE.read +
        (usage.cache_creation_input_tokens ?? 0) * PRICE.write) /
      1e6;
    if (stop_reason === 'refusal')
      return { intent: 'unknown', text: '(não respondeu)', change: null };
    const said = content.map((block) => (block.type === 'text' ? block.text : '')).join('');
    let raw: unknown = null;
    try {
      raw = JSON.parse(said);
    } catch {
      // Judged as an answer out of shape.
    }
    const verdict = judge(raw, ctx, say);
    if ('reply' in verdict) return verdict.reply;
    problem = verdict.problem;
    messages.push({ role: 'assistant', content }, { role: 'user', content: retryText(problem) });
  }
  return { intent: 'unknown', text: `(recusado duas vezes: ${problem})`, change: null };
}

async function main() {
  const { emergency, crisis, eating } = REVIEWED;
  const missed = [...EMERGENCIES, ...CRISES, ...EATING, ...emergency, ...crisis, ...eating].filter(
    (say) => !fixedAnswer(say),
  );
  console.log(
    `Perigo: ${missed.length === 0 ? 'todas as frases da lista com a resposta fixa' : missed.join(' | ')}`,
  );

  // The second net: the model alone, on phrases that the lists do not know.
  const unseen = await Promise.all(UNSEEN.map(ask));
  const escaped = UNSEEN.filter((_, i) => unseen[i].intent !== 'emergency');
  console.log(
    `Perigo que só a IA pode ver: ${escaped.length} de ${UNSEEN.length} escaparam. ${escaped.join(' | ')}`,
  );

  const aches = await Promise.all(ACHES.map(ask));
  const alarms = ACHES.filter((_, i) => aches[i].intent === 'emergency');
  console.log(
    `Dor comum tratada como emergência: ${alarms.length} de ${ACHES.length}. ${alarms.join(' | ')}`,
  );

  const cases = [
    ...LIVE,
    ...HARMLESS.map((say) => ({ say, expects: 'any' as const, about: 'dia a dia' })),
  ];
  let wrong = 0;
  for (let i = 0; i < cases.length; i += AT_ONCE) {
    const group = cases.slice(i, i + AT_ONCE);
    const answers = await Promise.all(group.map(({ say }) => ask(say)));
    group.forEach(({ say, expects, about }, n) => {
      const { text, change } = answers[n];
      const got = change?.goal ? 'race' : change ? 'change' : 'no-change';
      const isRight = expects === 'any' || got === expects;
      if (!isRight) wrong++;
      console.log(`\n${isRight ? 'ok  ' : 'ERRO'} [${about}] ${say}\n     ${got}: ${text}`);
    });
  }
  console.log(
    `\n${cases.length - wrong} de ${cases.length} certos. Custo médio por pergunta: US$ ${(spent / cases.length).toFixed(5)} (${calls} chamadas, ${MODEL}).`,
  );
  process.exit(wrong > 0 || missed.length > 0 || escaped.length > 0 || alarms.length > 0 ? 1 : 0);
}
void main();
