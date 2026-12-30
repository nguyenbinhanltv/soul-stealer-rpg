/** What the page makes of a match in the ring with all four skills: what it tells of a rival's blows, and what it shows of one's
 * own before the server has answered. */
import { expect, it } from 'vitest';
import { Interest } from '../../server/world/interest';
import { DEFAULTS, flags } from '../../src/flags';
import { incoming, skillsShown } from '../../src/ui/worldHud';
import { terms } from '../../src/world/bouts';
import { skills as swords, ways } from '../../src/world/crafts/sword';
import { nextBlow, strokesIn } from '../../src/world/lords';
import { warning } from '../../src/world/moves';
import { LocalMotion } from '../../src/world/prediction';
import { HZ, key, neutral, pack, unpack, type Frame, type Input, type Pose } from '../../src/world/protocol';
import { distance, pt, type Point } from '../../src/world/shore';
import { ringCenter, ringRadius } from '../../src/world/versus';
import { Warnings } from '../../src/world/warnings';
import { at, begun, blows, bout, e, f, great, guarded, q } from './ring';

type Bout = ReturnType<typeof bout>;
const eyes = new Interest();
/** What one of the two is shown, as an arena sends it. */
const seen = (b: Bout, who = b.p, ack = 0): Frame => ({ ...eyes.frame(b.s.z, who, ack, true, false, true), arena: true, areaPreview: true, duel: b.s.view(who.id) });

it.each(blows)('tells of %s of the %s by what lies on the ground, once, and only whoever stands on it', (...blow) => {
  const { b } = begun(blow),
    frame = seen(b, b.foe),
    { foe, p } = b,
    alarms = new Warnings(),
    [first, ...more] = alarms.read(frame, foe, [p]);
  expect(first).toMatchObject({ kind: 'ronin', id: expect.stringMatching(/^stroke/) });
  // Two blows that belong together are both told, and none of them comes from his body as well.
  expect(1 + more.length).toBe(b.shown().length);
  expect(first.warn).toBe(nextBlow(strokesIn(frame), foe, frame.tick, true)!.warn);
  expect(first.warn - frame.tick).toBeGreaterThanOrEqual(40);
  expect(alarms.read(frame, foe, [p])).toEqual([]);
  expect(incoming([p], frame, foe)).toBe(true);
  // Phi Kiếm alone goes to somebody, but its line ends where he is now.
  const aside = { ...foe, ...at(-8, 6) };
  expect([incoming([p], frame, aside), alarms.live.length]).toEqual([false, 1 + more.length]);
  // He is told nothing of what he does himself.
  expect(incoming([foe], seen(b), p)).toBe(false);
});

/** A round over a line that takes `lag` ticks each way, seen by `a`, who presses one key: every pose his page shows, and by how much
 * it jumps between two pictures. */
function online(b: Bout, press: Partial<Input>, lag = 5, lasts = 150) {
  const page = new LocalMotion(),
    up: [number, Partial<Input>][] = [],
    down: [number, Frame, Pose][] = [],
    shown: { tick: number; at: number; anim: string; warn: number; pose: Pose }[] = [];
  let told: [Frame, Pose] | undefined,
    last: Point | undefined,
    began = 0,
    ack = 0,
    jump = 0;
  for (let i = 0; i < 40 + lasts; i++) {
    const input = up[0]?.[0] <= i ? up.shift()![1] : {};
    if (input.keys) ack = 1;
    b.tick(input);
    if (i % 4 === 0) down.push([i + lag, seen(b, b.p, ack), unpack(pack(b.p))]);
    const now = 1000 + (i * 1000) / HZ;
    while (down[0]?.[0] <= i) {
      const [, frame, self] = down.shift()!;
      told = [{ ...frame, transit: lag }, self];
      page.receive(...told, now);
    }
    if (!told) continue;
    const foe = unpack(pack(b.foe));
    if (i === 40) {
      began = i;
      page.press(1, { ...neutral(), ...press }, now, ...told, [told[1], foe]);
      up.push([i + lag, press]);
    }
    const { anim, warn } = page.advance(1 / HZ, now, pt(0, 0), ...told),
      here = { ...page.position };
    if (began && last) jump = Math.max(jump, distance(here, last));
    last = here;
    if (began) shown.push({ tick: i - began, at: here.x, anim, warn: warn - b.s.z.t, pose: b.p });
  }
  return { shown, jump, off: distance(last!, b.p), page };
}
it.each([
  ['Xuyên Vân', 'sword', q, 3, 'thrust idle'],
  ['Phi Kiếm', 'sword', e, 5, 'cast idle'],
  ['Song Kình', 'fist', q, 5, 'cast rush idle'],
  ['Bày Trận', 'seal', e, 4, 'cast inscribe idle'],
  ['Địa Chấn', 'fist', great, 2, 'quake idle'],
] as const)('winds up for %s on his own page in the moment he presses it, and stays with it until the server is done', (_, calling, keys, apart, poses) => {
  const b = bout(calling, 'sword', apart);
  b.craft.blows = 100;
  const { shown, off } = online(b, { keys });
  // No pose comes back once another one has taken its place, or he would be seen to flinch.
  expect(shown.map((s) => s.anim).filter((anim, i, all) => anim !== all[i - 1]).join(' ')).toBe(poses);
  expect(shown.findIndex((s) => s.anim === 'idle')).toBeGreaterThan(40);
  expect(b.foe.hp).toBeLessThan(b.foe.max);
  expect(off).toBeLessThan(0.1);
});

it('is carried along with Xuyên Vân and Nhất Thiểm in the same tick as on the server, and as far', () => {
  for (const [keys, before] of [[q], [f, guarded]] as const) {
    const b = bout('sword', 'sword', 3);
    before?.(b);
    b.wait(before ? 1 : 0);
    if (before) b.s.arts!.openUntil.set('b', b.s.z.t + 200);
    const from = b.p.x,
      { shown, jump, off } = online(b, { keys }),
      id = keys === q ? 'thrust' : 'issen',
      steps = ways[id].to - ways[id].from + 1,
      went = b.p.x - from;
    expect(went, id).toBeGreaterThan(3);
    expect(off, id).toBeLessThan(0.1);
    expect(jump, id).toBeLessThan((1.6 * went) / steps);
    expect(shown.filter((s, i) => i && s.at - shown[i - 1].at > 0.02).length, id).toBeGreaterThanOrEqual(steps - 2);
  }
});

it('raises his guard at once only against a blow that comes within its time, and strikes back otherwise', () => {
  for (const [ticks, anim] of [[5, 'guard'], [30, 'slash_1']] as const) {
    const b = bout('sword', 'sword', 1.5);
    b.tick({}, { keys: key.slash });
    while (b.foe.warn - b.s.z.t > ticks) b.tick();
    const page = new LocalMotion(),
      frame = seen(b);
    page.receive(frame, b.p, 1000);
    page.press(1, { ...neutral(), keys: key.slash }, 1001, frame, b.p, [b.p, b.foe]);
    expect(page.advance(1 / HZ, 1010, pt(0, 0), frame, b.p).anim).toBe(anim);
  }
});

it('says at once what a skill still lacks in a match, and that nobody is near enough for the first one', () => {
  const asks = (b: Bout, keys: number) => {
    const page = new LocalMotion(),
      frame = seen(b);
    page.receive(frame, b.p, 1000);
    page.press(1, { ...neutral(), keys }, 1001, frame, b.p, [b.p, b.foe]);
    return [page.refusal(frame, 1010), page.advance(1 / HZ, 1010, pt(0, 0), frame, b.p).anim];
  };
  expect(asks(bout('sword'), great)).toEqual([['r', 'heat'], 'idle']);
  expect(asks(bout('sword'), f)).toEqual([['f', 'opening'], 'idle']);
  expect(asks(bout('sword', 'sword', 12), e)).toEqual([['e', 'far'], 'idle']);
  expect(asks(bout('sword', 'sword', 5), e)).toEqual([undefined, 'cast']);
});

it('breaks off what is still wound up by dashing, and not what has begun', () => {
  for (const [ticks, away] of [[10, true], [44, false]] as const) {
    const b = bout('sword', 'sword', 3);
    b.tick({ keys: q });
    b.wait(ticks);
    const page = new LocalMotion(),
      frame = seen(b);
    page.receive(frame, b.p, 1000);
    page.press(2, { ...neutral(), keys: key.dash, x: -1 }, 1001, frame, b.p, [b.p, b.foe]);
    expect(page.advance(1 / HZ, 1010, pt(0, 0), frame, b.p).anim === 'dash').toBe(away);
  }
});

it('stops at the rope whatever carries him', () => {
  const b = bout('sword', 'sword', 1.5);
  Object.assign(b.p, at(ringRadius - 1.6), { face: Math.PI / 2 });
  Object.assign(b.foe, at(ringRadius - 0.1));
  const { shown } = online(b, { keys: q });
  expect(Math.max(...shown.map((s) => s.at))).toBeLessThanOrEqual(ringCenter.x + ringRadius + 1e-6);
});

it('has a button for each of the four, which fills up in the time that its own rest takes there', () => {
  Object.assign(flags, { keys: true });
  const b = bout('sword', 'sword', 3);
  b.craft.heat = 100;
  const buttons = () => skillsShown(seen(b), b.p, false, [b.foe]).map(({ slot, lacks, rest, ready }) => [slot, lacks, rest ? +ready.toFixed(2) : ready]);
  expect(buttons()).toEqual([['q', undefined, 1], ['e', undefined, 1], ['r', undefined, 1], ['f', 'opening', 0]]);
  b.tick({ keys: e });
  b.wait(terms.rest / 2);
  expect(buttons()[1][2]).toBeCloseTo(0.5, 1);
  b.tick({ keys: q });
  // It counts from where he sets off, and he is held before that.
  b.wait(warning(swords.thrust) - swords.thrust.startup + swords.thrust.cooldown / 2);
  expect(buttons()[0][2]).toBeCloseTo(0.5, 1);
  Object.assign(flags, DEFAULTS);
});

it('leaves the place of the last one to the sets for the next round, where thumbs press', () => {
  Object.assign(flags, { keys: true });
  const b = bout('fist', 'sword', 3);
  b.craft.link = { by: 'rush', until: b.s.z.t + 200, family: 'slash' };
  const f = seen(b),
    slots = (count: number, touch: boolean) => skillsShown({ ...f, duel: { ...f.duel!, count } }, b.p, touch, [b.foe]).map(({ slot }) => slot);
  expect(slots(0, true)).toEqual(['q', 'e', 'r', 'f']);
  expect(slots(3, true)).toEqual(['q', 'e', 'r']);
  expect(slots(3, false)).toEqual(['q', 'e', 'r', 'f']);
  Object.assign(flags, DEFAULTS);
});
