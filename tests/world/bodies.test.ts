/** Whether a fighter is a man or a woman: who chooses it and when, who sees it, and that nothing else goes by it. */
import { expect, it } from 'vitest';
import { bodies, bodyOf, isBody, usual } from '../../src/world/bodies';
import { applied } from '../../src/world/workshop';
import { freshHero, type Hero } from '../../src/world/build';
import type { BodyId } from '../../src/world/bodies';
import { callings, type Calling } from '../../src/world/callings';
import { features, journeyCommand, unlock } from '../../src/world/journey';
import { bodyIn, lookOf, looks } from '../../src/world/looks';
import { pack, unpack, type Reply } from '../../src/world/protocol';
import { Rehearsal } from '../../src/world/rehearsal';
import { decodeFrame, encodeFrame } from '../../src/world/wire';
import { equip, Zone } from '../../src/world/zone';
import { Interest } from '../../server/world/interest';

/** Somebody who may be of any calling. */
function grown(calling: Calling, body?: BodyId): Hero {
  const h = freshHero('An', calling, body);
  unlock(h, [...features], 0);
  return h;
}
const nowhere = { x: 0, z: 40, area: 'shore' as const };

it('keeps whoever has never chosen as he was, and says nothing of it', () => {
  for (const calling of callings) {
    const h = grown(calling);
    expect([h.body, bodyOf(calling, h.body), lookOf(h)]).toEqual([undefined, usual[calling], 0]);
    // Nor does whoever has chosen just that look any different to an older page.
    expect(lookOf(grown(calling, usual[calling]))).toBe(0);
  }
  for (const value of ['', 'Male', 'toString', 0, null, undefined, ['male']]) expect(isBody(value), String(value)).toBe(false);
});

it('is told to others by one bit, in whatever calling he is seen', () => {
  for (const calling of callings)
    for (const body of bodies) {
      const h = grown(calling, body);
      // In a match and in a lesson he is lent another calling, and stays who he is.
      for (const lent of callings) {
        expect(bodyIn(lookOf(h, lent), lent), `${body} ${calling} as ${lent}`).toBe(body);
        expect(lookOf(h, lent) & ~looks.body).toBe(0);
      }
    }
  for (const calling of callings) expect(bodyIn(undefined, calling)).toBe(usual[calling]);
});

it('changes wherever he stands and as often as he likes, and changes nothing else', () => {
  const h = grown('seal');
  const before = structuredClone(h),
    build = applied(h);
  for (const [to, now] of [['male', 1], ['female', 2], ['male', 3]] as const) {
    expect(journeyCommand(h, nowhere, 'body:' + to, now)).toMatchObject({ code: 'receipts.bodyChanged' });
    expect(h).toEqual({ ...before, body: to });
  }
  expect(applied(h)).toEqual(build);
  // The same again, and what there is not, are refused and leave him as he is.
  for (const to of ['male', 'other', '', 'constructor']) expect(() => journeyCommand(h, nowhere, 'body:' + to, 4), to).toThrow();
  expect(h.body).toBe('male');
  // Whoever has never chosen is told that he is that already, by what everybody sees.
  expect(() => journeyCommand(grown('seal'), nowhere, 'body:female', 0)).toThrow();
});

it('is seen by everybody around as soon as it is changed', () => {
  const z = new Zone('shore', 'bodies'),
    [me, other] = (['sword', 'fist'] as const).map((calling, i) => z.join('p' + i, grown(calling), { x: i * 2, z: 40 })),
    eyes = new Interest(),
    seen = () => {
      const row = decodeFrame(encodeFrame(eyes.frame(z, me, 1)) as Uint8Array).actors.map(unpack).find(({ id }) => id === other.id)!;
      return bodyIn(row.look, row.calling);
    };
  expect(seen()).toBe('male');
  const h = structuredClone(other.hero);
  h.body = 'female';
  equip(other, h);
  expect(seen()).toBe('female');
  // The same hero in a calling that is lent to him.
  other.calling = 'seal';
  expect(seen()).toBe('female');
});

it('is tried on before anybody is made', () => {
  for (const body of [undefined, ...bodies]) {
    const told: Reply[] = [];
    const r = new Rehearsal(['seal'], (m) => void told.push(structuredClone(m)), false, body);
    for (let i = 0; i < 30; i++) r.advance(1 / 60);
    const frames = told.flatMap((m) => (m.op === 'frame' ? [m] : []));
    expect(frames.length).toBeGreaterThan(0);
    for (const { actors } of frames) {
      const row = actors.map(unpack).find(({ id }) => id === r.me.id)!;
      expect(bodyIn(row.look, 'seal')).toBe(body ?? 'female');
    }
  }
});

it('goes through the table of a frame together with everything else that is seen', () => {
  const h = freshHero('An', 'sword', 'female'),
    z = new Zone('shore', 'bodies'),
    p = z.join('p', h, nowhere),
    most = Object.values(looks).reduce((sum: number, bit) => sum | bit, 0) | 0x3fff;
  expect(unpack(pack(p, most)).look).toBe(most);
  expect(bodyIn(most, 'sword')).toBe('female');
});
