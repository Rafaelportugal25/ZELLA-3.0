import Anthropic from 'npm:@anthropic-ai/sdk@1.25.0';
import { zodOutputFormat } from 'npm:@anthropic-ai/sdk@1.25.0/helpers/zod';

import { call, personOf, Refusal } from '../_shared/admin.ts';
import {
  backupReply,
  contextOf,
  DECLINED_TEXT,
  fixedAnswer,
  judge,
  ModelAnswer,
  planText,
  REFUSED_TEXT,
  retryText,
  SYSTEM,
} from '../_shared/coach-brain.js';
import { answer, corsFor, fieldsOf } from '../_shared/http.ts';
import { fetchOf, isOn } from '../_shared/keys.ts';

/*
 * One question to the coach. Order matters: danger first, then who may ask, then the model, and
 * nothing the model says reaches the person without passing `judge`.
 */

const MODEL = Deno.env.get('COACH_MODEL') ?? 'claude-haiku-5-5';
const EFFORT = (Deno.env.get('COACH_EFFORT') ?? 'medium') as 'low' | 'medium' | 'high';
const key = Deno.env.get('ANTHROPIC_API_KEY');
const claude = isOn('anthropic', key)
  ? new Anthropic({
      // With the Worker the key is put on the way, and here there is none.
      apiKey: key ?? 'kept',
      fetch: fetchOf('anthropic'),
      baseURL: Deno.env.get('ANTHROPIC_BASE_URL') || undefined,
      timeout: 15_000,
      // A second try after a failure would make the person wait too long: the rules answer.
      maxRetries: 0,
    })
  : null;

interface Asked {
  id: string;
  facts: unknown;
  history: { isMine: boolean; text: string }[];
  isOverBudget: boolean;
}
interface Reply {
  intent?: string;
  text: string;
  change: unknown;
}

/** Asks the model, at most twice. `null` when it is out and the rules must answer. */
async function think(message: string, asked: Asked, ctx: unknown) {
  const usage = { model: MODEL, calls: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
  if (!claude || asked.isOverBudget) return { reply: null, usage };
  const earlier = asked.history.filter(({ isMine }) => isMine).map(({ text }) => text);
  // The conversation only grows: the second try adds to the first.
  const messages: Anthropic.MessageParam[] = [
    ...asked.history.map(({ isMine, text }) => ({
      role: isMine ? ('user' as const) : ('assistant' as const),
      content: text,
    })),
    { role: 'user', content: message },
    // The plan goes as the voice of the app: no word that a person typed is in it.
    { role: 'system', content: planText(ctx) },
  ];
  while (messages[0].role === 'assistant') messages.shift();
  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      const response = await claude.messages.create({
        model: MODEL,
        max_tokens: 4000,
        system: [{ type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } }],
        messages,
        output_config: { effort: EFFORT, format: zodOutputFormat(ModelAnswer) },
      });
      usage.calls++;
      usage.input += response.usage.input_tokens;
      usage.output += response.usage.output_tokens;
      usage.cacheRead += response.usage.cache_read_input_tokens ?? 0;
      usage.cacheWrite += response.usage.cache_creation_input_tokens ?? 0;
      if (response.stop_reason === 'refusal') {
        return { reply: { text: DECLINED_TEXT, change: null } as Reply, usage };
      }
      const said = response.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
      const verdict = judge(
        response.stop_reason === 'end_turn' ? read(said) : null,
        ctx,
        message,
        earlier,
      );
      if ('reply' in verdict) return { reply: verdict.reply as Reply, usage };
      // Which rule, and never what the person wrote.
      console.log(JSON.stringify({ coach: 'refused', attempt, problem: verdict.problem }));
      if (!said) break;
      messages.push(
        { role: 'assistant', content: response.content },
        {
          role: 'user',
          content: retryText(verdict.problem),
        },
      );
    }
    return { reply: { text: REFUSED_TEXT, change: null } as Reply, usage };
  } catch (error) {
    // One that ran out of time was paid for, and nobody told how much.
    if (error instanceof Anthropic.APIConnectionTimeoutError) {
      usage.calls++;
      usage.input += 3000;
      usage.output += 1500;
    }
    const reason = error instanceof Anthropic.APIError ? (error.status ?? 'network') : 'unknown';
    console.error(JSON.stringify({ coach: 'out', reason }));
    return { reply: null, usage };
  }
}

function read(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsFor(request) });
  try {
    const { user, db } = await personOf(request);
    const body = await fieldsOf(request);
    // Characters that the database refuses, and that would leave a cry for help without an answer.
    const message =
      typeof body.message === 'string'
        ? body.message
            .toWellFormed()
            // deno-lint-ignore no-control-regex
            .replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, ' ')
            .trim()
        : '';
    if (!message || message.length > 1000) throw new Refusal('invalid');

    const fixed = fixedAnswer(message);
    if (fixed) {
      // Help goes back even when it is not kept: without consent nothing about health is saved.
      const question = await call<string | null>('coach_say', { person: user.id, message }).catch(
        () => null,
      );
      if (question) {
        await call('coach_answer', {
          person: user.id,
          question,
          answer: fixed.text,
          change: null,
          source: 'fixed',
          usage: null,
        });
      }
      return answer(request, 200, { ok: true, text: fixed.text });
    }

    const asked = await call<Asked>('coach_ask', { message }, db);
    const ctx = contextOf(asked.facts);
    const { reply, usage } = await think(message, asked, ctx);
    const said = asked.history.filter(({ isMine }) => isMine).map((m) => m.text);
    const { intent, text, change } = reply ?? (backupReply(message, ctx, said) as Reply);
    await call('coach_answer', {
      person: user.id,
      question: asked.id,
      answer: text,
      change,
      source: intent === 'emergency' ? 'fixed' : reply ? 'model' : 'rules',
      usage,
    });
    return answer(request, 200, { ok: true });
  } catch (error) {
    if (error instanceof Refusal) return answer(request, error.status, { error: error.code });
    console.error(JSON.stringify({ coach: 'failed', name: (error as Error).name }));
    return answer(request, 500, { error: 'unknown' });
  }
});
