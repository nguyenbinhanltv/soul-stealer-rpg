import { expect, test } from 'vitest';
import { HELD, heldAt } from '../../src/render/heldPoses';
import { moveOf } from '../../src/world/moves';

const all = Object.entries(HELD).flatMap(([calling, clips]) => Object.entries(clips!).map(([clip, held]) => ({ calling: calling as 'fist' | 'seal', clip, held })));
/** What a third blow is called in the tables, for the clip that shows it. */
const anims: Record<string, string> = { thrust: 'slash_3n', whirl: 'slash_3w' };

test.each(all)('$calling $clip keeps its hit and its end, and never goes back', ({ calling, clip, held }) => {
  const move = moveOf({ calling, anim: anims[clip] ?? clip })!;
  expect(move.clip).toBe(clip);
  // A move that goes through a part of a clip is left as it is, see worldActor.ts.
  expect(move.part).toBeUndefined();
  // A brush lets go of what flies a little before it lands, and a circle closes with its last frames.
  expect(held.hit).toBe(move.marks.hits.at(-1));
  for (const hit of move.marks.hits) expect(heldAt(held, hit, move.total)).toBeCloseTo(hit, 9);
  const { total } = move,
    seen = Array.from({ length: total * 4 + 1 }, (_, i) => heldAt(held, i / 4, total));
  expect(seen[0]).toBe(0);
  expect(heldAt(held, held.hit, total)).toBeCloseTo(held.hit, 9);
  expect(seen.at(-1)).toBe(total);
  for (let i = 1; i < seen.length; i++) expect(seen[i]).toBeGreaterThan(seen[i - 1] - 1e-9);
  // No jump anywhere: never more than four frames of the clip in one.
  for (let i = 4; i < seen.length; i++) expect(seen[i] - seen[i - 4]).toBeLessThan(4);
});
test('he keeps still before a blow and longer after it', () => {
  const { hit, takes, before, after } = HELD.fist!.quake,
    slow = (at: number) => heldAt(HELD.fist!.quake, at + 1, 54) - heldAt(HELD.fist!.quake, at, 54);
  for (let at = hit - takes - before; at < hit - takes; at++) expect(slow(at)).toBeLessThan(0.2);
  for (let at = hit; at < hit + after; at++) expect(slow(at)).toBeLessThan(0.2);
});
