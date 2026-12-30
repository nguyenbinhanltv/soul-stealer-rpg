import { expect, it } from 'vitest';
import { brings, detailOf, joined, readSaid, say, takes, textOf, thing } from '../../src/world/say';

const nam = { id: 'a', name: 'Nam {n} <b>' };
it('writes the sentence that was always kept, and beside it what was said, what came and went, and about whom', () => {
  const note = joined(
    brings(say('receipts.picked', { good: thing('ore') }), { ore: 1 }),
    false,
    undefined,
    takes(say('dealings.lampHung', { who: nam, step: 2, ash: 240 }), { ash: 240 }),
    takes(say('dealings.agreed', { who: nam }), { ash: 1 }),
  );
  expect(textOf(note)).toContain('Nam {n} <b> treo đèn thứ 2 cho bang · −240 tro');
  const kept = detailOf(note);
  expect(kept).toMatchObject({ came: { ore: 1 }, went: { ash: 241 }, whom: ['a'] });
  expect(kept.said.map((s) => Object.keys(s))).toEqual(kept.said.map(() => ['code', 'params']));
  expect(textOf(readSaid(JSON.parse(JSON.stringify(kept.said)))!)).toBe(textOf(note));
  expect(detailOf(say('receipts.jobPinned'))).toEqual({ said: [{ code: 'receipts.jobPinned' }] });
});
it('reads only what it can say, and leaves the rest to the sentence', () => {
  const good = [{ code: 'receipts.jobPinned' }];
  expect(readSaid(good)).toEqual(good);
  for (const bad of [
    ...[undefined, null, '', 'receipts.jobPinned', {}, [], [null], ['x'], Array.from({ length: 41 }, () => good[0])],
    // A line of a newer release, or one that is no line at all.
    ...[[{ code: 'receipts.later' }], [{ code: 'receipts.toString' }], [{ code: '__proto__.x' }], [good[0], { code: 'x' }]],
    // Without what the line needs, or with something that is neither a word, a sum, a person nor a line.
    ...[[{ code: 'dealings.agreed' }], [{ code: 'dealings.agreed', params: { who: { id: 1 } } }]],
    [{ code: 'dealings.agreed', params: { who: [nam] } }],
  ])
    expect(readSaid(bad), JSON.stringify(bad)).toBeUndefined();
});
