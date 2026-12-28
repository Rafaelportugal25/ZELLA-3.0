import { dangerIn, isHurt, orderIn, problemIn } from '@/ai/safety';
import { readProfile } from '@/lib/profile-form';

/** A text made to keep the machine busy must not hold the coach for everybody. The server takes a thousand letters. */
describe('texts made to be slow', () => {
  const fill = (piece: string) => [piece, piece.repeat(1000).slice(0, 1000)] as const;
  const texts = [
    ' ', 'a', 'dor no ', 'nao tenho dor ', 'dor , ', 'nao quero mais ', 'quero sumir ', 'me corto ',
    '1.', '1 ', 'vida ', 'peito aperta ', 'é́', 'sem dor no peito nem ', 'corra 10 min ', 'vou desmaiar? ',
  ].map(fill); // prettier-ignore
  it.each(texts)('"%s", over and over', (_, text) => {
    const start = performance.now();
    dangerIn(text);
    isHurt([text, text]);
    problemIn(text);
    orderIn(text, new Set([30]), true);
    expect(performance.now() - start).toBeLessThan(100);
  });
  it('a link', () => {
    const start = performance.now();
    for (const links of ['a.'.repeat(5000), 'a-'.repeat(5000), `${'a.'.repeat(5000)}!`]) {
      readProfile({ links, sports: [], schedule: [], name: 'x' } as never);
    }
    expect(performance.now() - start).toBeLessThan(200);
  });
});
