/** The buttons of the four skills in the open world: one for each slot that he has, with its own name and sign. */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { handOf } from '../../src/engine/hands';
import { secondOf } from '../../src/engine/commands';
import { DEFAULTS, flags } from '../../src/flags';
import { load, speakers } from '../../src/i18n';
import { looks } from '../../src/ui/crafts';
import { nameOf } from '../../src/ui/habits';
import { face } from '../../src/ui/WorldHub';
import { craftOf, skillsShown } from '../../src/ui/worldHud';
import type { Calling } from '../../src/world/callings';
import type { Seen } from '../../src/world/crafts/craft';
import type { Frame, Pose } from '../../src/world/protocol';
import { homeOf, skillsOf, slotsOf } from '../../src/world/skills';

const callings: Calling[] = ['sword', 'fist', 'seal'];
const self = { id: 'me', kind: 'ronin', x: 0, z: 0, hp: 9, calling: 'sword' } as Pose;
const foe = { id: 'm1', kind: 'husk', x: 0, z: 3, hp: 9 } as Pose;
const frame = (craft?: Seen, rests: Frame['rests'] = {}) => ({ tick: 9, cast: 0, rests, craft }) as Frame;
const plain = (text: string) => text;

beforeAll(async () => void (await Promise.all([load('en'), load('vi')])));
beforeEach(() => void Object.assign(flags, { keys: true }));
afterEach(() => {
  Object.assign(flags, DEFAULTS);
  vi.unstubAllGlobals();
});

describe('every skill of every calling', () => {
  for (const calling of callings)
    it('has a name, a short name and a sign: ' + calling, () => {
      const all = skillsOf(calling, {});
      for (const { id } of all) expect(looks[calling].skills[id], id).toBeDefined();
      const signs = all.map(({ id }) => looks[calling].skills[id]!.icon);
      expect(new Set(signs).size).toBe(signs.length);
      // One that says nothing would leave a black line over the buttons.
      const known = ['rest', 'far', 'circle'];
      for (const { id, move } of all) if (move.needs && !known.includes(move.needs)) expect(looks[calling].skills[id] && (looks[calling].reasons[move.needs] ?? move.needs === 'intent'), id).toBeTruthy();
      if (all.length > 1) for (const slot of slotsOf(calling, {})) expect(looks[calling].slots[slot], slot).toBeDefined();
    });
});

describe('the buttons of a swordsman', () => {
  const shown = (f: Frame, touch = false, near: Pose[] = [foe]) => skillsShown(f, self, touch, near);
  const ids = (f: Frame, touch = false, near?: Pose[]) => shown(f, touch, near).map(({ id }) => id);

  it('are one for each slot, in the order of the keys', () => {
    expect(shown(frame({ heat: 100, intent: 0 })).map(({ slot, id }) => slot + ' ' + id)).toEqual(['q thrust', 'e cast', 'r wheel', 'f issen']);
    const { icon, label } = face('thrust', 'sword', {}, speakers.vi, plain);
    expect([icon, label]).toEqual(['pierce', 'Xuyên Vân']);
    expect(face('myriad', 'sword', {}, speakers.en, plain).label).toBe('Vạn Kiếm Quy Tông (ten thousand swords)');
    expect(face('myriad', 'sword', {}, speakers.en, plain, 'short').label).toBe('Vạn Kiếm');
  });

  it('are the old one as long as he has nothing else, or his page has the old keys', () => {
    const old = [{ slot: 'e', id: 'cast' }];
    expect(shown(frame())).toMatchObject(old);
    expect(face('cast', 'sword', undefined, speakers.vi, plain)).toEqual({ icon: 'volley', label: 'Phi kiếm' });
    Object.assign(flags, DEFAULTS);
    const all = frame({ heat: 100, intent: 100 });
    expect(craftOf(all)).toBeUndefined();
    expect(shown(all)).toMatchObject(old);
    expect(shown(all)[0]).toMatchObject({ lit: false, ready: 1, lacks: undefined });
  });

  it('wait for heat, and turn into the great one when his intent is full', () => {
    const r = (craft: Seen) => shown(frame(craft))[2];
    expect(r({ heat: 0, intent: 0 })).toMatchObject({ id: 'wheel', lacks: 'heat', ready: 0, lit: false });
    expect(r({ heat: 100, intent: 0 })).toMatchObject({ id: 'wheel', lacks: undefined, ready: 1, lit: false });
    expect(r({ heat: 3, intent: 0, wheel: 40 })).toMatchObject({ id: 'wheel', lacks: undefined, lit: true });
    expect(r({ heat: 0, intent: 100 })).toMatchObject({ id: 'myriad', ready: 1, lit: true });
    // Its two blades turn round him.
    expect(shown(frame({ heat: 60, intent: 0, wheel: 40 }))[1]).toMatchObject({ id: 'cast', lacks: 'blades', ready: 0 });
  });

  it('light up for Nhất Thiểm only while somebody within reach is open, and thumbs have it only then', () => {
    const open: Seen = { heat: 0, intent: 0, open: [['m1', 30]] };
    expect(shown(frame(open))[3]).toMatchObject({ id: 'issen', lit: true, ready: 1 });
    expect(shown(frame({ heat: 0, intent: 0 }))[3]).toMatchObject({ lacks: 'opening', lit: false, ready: 0 });
    expect(shown(frame(open), false, [{ ...foe, z: 30 }])[3]).toMatchObject({ lacks: 'opening', lit: false });
    expect(ids(frame(open), true)).toContain('issen');
    expect(ids(frame({ heat: 0, intent: 0 }), true)).toEqual(['thrust', 'cast', 'wheel']);
  });

  it('count down each for itself', () => {
    const [q, e] = shown(frame({ heat: 0, intent: 0 }, { q: 90 }));
    expect(q).toMatchObject({ rest: 90, lit: false });
    expect(q!.ready).toBeGreaterThan(0);
    expect(q!.ready).toBeLessThan(1);
    expect(e).toMatchObject({ rest: 0, ready: 1 });
  });
});

describe('the hand of a player', () => {
  it('has all slots with all skills, and stays the same object as long as nothing changes', () => {
    expect(handOf('sword').slots).toEqual(['e']);
    expect(handOf('sword', { heat: 1 }).slots).toEqual(['q', 'e', 'r', 'f']);
    expect(handOf('sword', { heat: 1 })).toBe(handOf('sword', { heat: 2 }));
    expect(handOf('sword')).toBe(handOf('sword', undefined));
  });

  it('knows where the skill stands that everybody starts with, whatever else he has', () => {
    for (const calling of callings) for (const craft of [undefined, {}]) expect(secondOf(handOf(calling, craft))).toBe(homeOf(calling));
  });

  it('calls each slot by the names of what stands there', () => {
    const names = (['q', 'e', 'r', 'f'] as const).map((slot) => speakers.vi(nameOf(slot, handOf('sword', {})) as 'keys.thrust'));
    expect(names).toEqual(['Xuyên Vân', 'Phi kiếm', 'Kiếm Luân · Vạn Kiếm Quy Tông', 'Nhất Thiểm']);
    expect(speakers.vi(nameOf('e', handOf('sword')) as 'keys.thrust')).toBe('Phi kiếm');
  });
});
