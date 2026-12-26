// A pretend Claude, for the tests. It answers in the shape of the Messages API what the test told it
// to, and keeps what it was sent, so the tests see that nothing personal left. The real model is
// judged by `npm run coach:eval`.
import { createServer } from 'node:http';

let queue = [];
let calls = [];

const server = createServer(async (request, response) => {
  let text = '';
  for await (const part of request) text += part;
  const body = JSON.parse(text || '{}');
  const send = (status, value) => {
    response.writeHead(status, { 'content-type': 'application/json' });
    response.end(JSON.stringify(value));
  };
  if (request.url === '/test/say') {
    queue = body;
    calls = [];
    return send(200, {});
  }
  if (request.url === '/test/calls') return send(200, calls);
  if (request.url !== '/v1/messages') return send(404, { error: { type: 'not_found_error' } });
  calls.push(body);
  const next = queue.shift() ?? { intent: 'advice', text: 'Oi!', days: [], raceDate: null };
  if (next.error) return send(next.error, { type: 'error', error: { type: 'overloaded_error' } });
  return send(200, {
    id: 'msg_test',
    type: 'message',
    role: 'assistant',
    model: body.model,
    content: next.refusal
      ? []
      : [{ type: 'text', text: JSON.stringify({ danger: 'none', ...next }) }],
    stop_reason: next.refusal ? 'refusal' : 'end_turn',
    stop_sequence: null,
    usage: {
      input_tokens: 600,
      output_tokens: 300,
      cache_read_input_tokens: 1000,
      cache_creation_input_tokens: 0,
    },
  });
});
server.listen(12112, '0.0.0.0');
