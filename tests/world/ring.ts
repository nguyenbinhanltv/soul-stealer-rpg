/** One round in the ring of the arena in which both have all their skills, and every blow there is in it. */
import { numbers, withArts } from '../../src/world/bouts';
import type { Calling } from '../../src/world/callings';
import type { Opener } from '../../src/world/crafts/fist';
import { key, neutral, slotKeys, type Input } from '../../src/world/protocol';
import { pt } from '../../src/world/shore';
import { ringCenter } from '../../src/world/versus';
import { Spar } from '../../server/world/spar';

export const { q, e, r: great, f } = slotKeys;
export const at = (x: number, z = 0) => pt(ringCenter.x + x, ringCenter.z + z);
export type Press = Partial<Input>;
/** One round, and what the first of the two shows the second of his blows. */
export function bout(mine: Calling, theirs: Calling = 'sword', apart = 2, arts = true, still = false) {
  const s = new Spar(
    'm',
    [mine, theirs].map((calling, i) => ({
      ...{ id: 'ab'[i], name: 'ab'[i], blade: 'slash' as const, calling },
      ...{ auto: false, session: true, falls: true, arts, still },
      numbers: arts ? withArts(numbers(calling), calling, still) : numbers(calling),
    })),
    0,
  );
  while (s.z.t < s.begins) s.step();
  const [p, foe] = ['a', 'b'].map((id) => s.z.people.get(id)!);
  Object.assign(p, at(0), { face: Math.PI / 2 });
  Object.assign(foe, at(apart));
  const told: [string, string?, number?][] = [];
  let ticks = 0;
  const tick = (one: Press = {}, other: Press = {}) => {
    // Whatever a test waits for has come by then.
    if (++ticks > 5000) throw Error('It never comes');
    for (const [x, press] of [[p, one], [foe, other]] as const) Object.assign(x, { lastInput: s.z.t, input: { ...neutral(), ...press } });
    s.step();
    for (const e of s.z.events.splice(0)) told.push([e.type, e.actor, e.amount]);
  };
  const wait = (ticks: number, one: Press = {}, other: Press = {}) => {
    for (let i = 0; i < ticks; i++) tick(one, other);
  };
  const shown = () => s.view('b').strokes!;
  return { s, p, foe, tick, wait, shown, told, craft: p.craft! };
}
export type Bout = ReturnType<typeof bout>;
/** A circle of hers that lies under both and beats already. */
export function laid(b: Bout, apart = 1) {
  Object.assign(b.foe, at(apart));
  b.tick({ keys: e });
  while (!b.craft.circles.length) b.tick();
  b.foe.hp = b.foe.max;
  b.foe.poise = b.foe.stats.poise;
}
export const linked = (by: Opener) => (b: Bout) => (b.craft.link = { by, until: b.s.z.t + 400, family: 'slash' });
export const guarded = (b: Bout) => {
  // The other one strikes, and it is turned.
  b.tick({}, { keys: key.slash });
  while (b.foe.warn - b.s.z.t > 6) b.tick();
  b.tick({ keys: key.slash });
  while (b.foe.warn) b.tick();
};
/** Every blow there is, how it is brought about, and what the first sign of it is. `still`: where Q keeps his feet where they are. */
export const blows: [name: string, calling: Calling, keys: number, shape: string, before?: (b: Bout) => unknown, apart?: number, still?: boolean][] = [
  ['a cut', 'sword', key.slash, 'fan'],
  ['Phi Kiếm', 'sword', e, 'lane', undefined, 5],
  ['Xuyên Vân', 'sword', q, 'lane', undefined, 3],
  ['Kiếm Luân', 'sword', great, 'fan', (b) => (b.craft.heat = 100)],
  ['Nhất Thiểm', 'sword', f, 'lane', guarded],
  ['a punch', 'fist', key.slash, 'fan', undefined, 1.5],
  ['Song Kình', 'fist', q, 'lane fan', undefined, 5],
  ['Địa Chấn', 'fist', great, 'fan', (b) => (b.craft.blows = 100)],
  ['Xuyên Tâm', 'fist', f, 'fan lane', linked('rush')],
  ['Đẩy Sơn', 'fist', f, 'fan fan', linked('ward_out')],
  ['Toàn Phong', 'fist', f, 'fan fan', linked('quake')],
  ['a stroke of the brush', 'seal', key.slash, 'fan', undefined, 3],
  ['Bày Trận', 'seal', e, 'fan', undefined, 4],
  ['Huyền Nguyệt', 'sword', q, 'lane', undefined, 4, true],
  ['Thốn Lôi', 'fist', q, 'lane', undefined, 3, true],
  ['Điểm Tinh', 'seal', q, 'fan', undefined, 6, true],
];
/** Presses, and waits for the first blow that is shown. Whoever has just turned a blow has to lower his guard first. */
export function begun([, calling, keys, , before, apart = 2, still]: (typeof blows)[number]) {
  const b = bout(calling, 'sword', apart, true, still);
  before?.(b);
  b.wait(before ? 1 : 0);
  b.tick({ keys });
  while (!b.shown().length) b.tick();
  return { b, from: b.s.z.t, first: b.shown() };
}
