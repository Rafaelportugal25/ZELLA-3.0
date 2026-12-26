// A pretend push service of Expo, for the tests. It keeps what it was sent. A phone whose token has
// "gone" in it no longer exists; "late" is only known by the receipt.
import { createServer } from 'node:http';

let sent = [];
let isDown = false;
const GONE = { status: 'error', message: 'gone', details: { error: 'DeviceNotRegistered' } };

createServer(async (request, response) => {
  let text = '';
  for await (const part of request) text += part;
  const body = JSON.parse(text || '{}');
  const answer = (status, value) => {
    response.writeHead(status, { 'content-type': 'application/json' });
    response.end(JSON.stringify(value));
  };
  if (request.url === '/test/sent') return answer(200, sent);
  if (request.url === '/test/reset') {
    sent = [];
    isDown = body.isDown === true;
    return answer(200, {});
  }
  if (isDown) return answer(503, {});
  if (request.url === '/push/send') {
    sent.push(...body);
    return answer(200, {
      data: body.map(({ to }) =>
        to.includes('gone')
          ? GONE
          : { status: 'ok', id: `${to.includes('late') ? 'late' : 'ok'}-${Math.random()}` },
      ),
    });
  }
  if (request.url === '/push/getReceipts') {
    const receipts = body.ids.map((id) => [id, id.startsWith('late') ? GONE : { status: 'ok' }]);
    return answer(200, { data: Object.fromEntries(receipts) });
  }
  return answer(404, {});
}).listen(12113, '0.0.0.0');
