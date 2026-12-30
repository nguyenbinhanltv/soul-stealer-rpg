import { Mesh, Vector3, type Color, type Scene } from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { whose } from '../../src/render/vfx/pool';
import { CHEST } from '../../src/render/worldFists';
import { WorldEffects } from '../../src/render/worldEffects';
import type { Field } from '../../src/render/worldSword';
import type { Family } from '../../src/world/build';
import { chain, lastsFor, out, quake, skills, spans, stages, ward, type Chain } from '../../src/world/crafts/fist';
import { secondsOf } from '../../src/world/frames';
import { SkillLead } from '../../src/world/hand';
import type { Lead } from '../../src/world/prediction';
import type { Effect, Pose } from '../../src/world/protocol';
import { offset, pt } from '../../src/world/shore';
import { count, stage, tints, warm } from './backdrop';

vi.mock('../../src/render/actors/greatSword', () => ({ GreatSword: class { show() {} hide() {} dispose() {} } }));
afterEach(() => {
  whose.own = true;
});

type Setting = { level?: string; flash?: number; still?: boolean; allies?: 'full' | 'soft' | 'off' };
/** A fist fighter in the middle of an empty field, a friend beside him, and what is drawn of them. */
function field({ level, flash = 1, still = false, allies }: Setting = {}) {
  const { ctx, scene } = stage(level),
    places = new Map([['', new Vector3()], ['mate', new Vector3(4, 0, 0)]]),
    shaken = vi.fn(),
    known: Field = {
      where: (id) => places.get(id),
      face: () => 0,
      hands: () => undefined,
      foes: () => [],
      pair: () => [],
      systems: () => ['pierce', 'crush'],
      shaken,
    },
    fx = new WorldEffects(ctx, { flash }, { track() {} } as unknown as ConstructorParameters<typeof WorldEffects>[2]),
    frame = (n = 1) => {
      for (let i = 0; i < n; i++) fx.draw(1 / 60, pt(0, 0), [], false, false, still);
    },
    say = (e: Partial<Effect>, remote = false) => {
      const at = remote ? pt(4, 0) : pt(0, 0);
      fx.receive([{ type: 'act', by: 'fist', began: 0, ...at, ...(remote ? { actor: 'mate', remote: true } : e.told === 'ahead' ? {} : { actor: 'me' }), ...e } as Effect], pt(0, 0), allies);
    };
  fx.field = known;
  frame(2);
  return { fx, scene, places, shaken, frame, say };
}
type Setup = ReturnType<typeof field>;

/** Each skill as the region tells it, stage by stage: in which frame, and to where. */
type Told = Record<number, Pick<Effect, 'skill' | 'amount'> & { far?: number; family?: Family }>;
const w = stages.ward,
  q = stages.quake,
  beats = skills.quake.after.map(({ at }) => at),
  ends = (skill: Chain, family: Family): Told =>
    Object.fromEntries([0, ...skills[skill].marks.hits].map((at, amount) => [at, { skill, amount, family, far: amount === 3 ? spans[skill] : chain.blow.reach }]));
const story: Record<'ward' | 'ward_out' | 'quake' | Chain, Told> = {
  ward: Object.fromEntries([[0, w.begins], [8, w.stands], [30, w.first], [50, w.second], [70, w.third], [90, w.gone]].map(([at, amount]) => [at, { skill: 'ward', amount, family: 'pierce' as const }])),
  ward_out: { 0: { skill: 'ward_out', amount: 0, family: 'pierce', far: 1 }, 8: { skill: 'ward_out', amount: 1, family: 'pierce', far: out.reach[3] } },
  quake: Object.fromEntries([0, 24, ...beats].map((at, amount) => [at, { skill: 'quake', amount, family: 'crush' as const }])),
  chain_thrust: ends('chain_thrust', 'pierce'),
  chain_push: ends('chain_push', 'slash'),
  chain_whirl: ends('chain_whirl', 'crush'),
};
type Skill = keyof typeof story;
const all = Object.keys(story) as Skill[];
/** What the region says of a skill in this frame of it. */
function tell(f: Setup, skill: Skill, i: number, remote = false, more: Partial<Effect> = {}) {
  const told = story[skill][i];
  if (!told) return;
  const { far, ...e } = told;
  f.say({ ...e, ...(far && { to: pt(remote ? 4 : 0, far) }), ...more }, remote);
}
function play(f: Setup, skill: Skill, remote = false, each: (frame: number) => void = () => {}) {
  for (let i = 0; i < 240; i++) {
    tell(f, skill, i, remote);
    f.frame();
    each(i);
  }
}
const pieces = ['arcs', 'glints', 'marks', 'walls', 'seals', 'shards', 'sparks'] as const;
type Piece = (typeof pieces)[number];
/** There are two of the arcs, one of them close to the ground, and two of the marks, one of them for a rival. */
const amount = (scene: Scene, name: Piece) => count(scene, name) + (name === 'arcs' || name === 'marks' ? count(scene, name, 1) : 0);
const most = (scene: Scene, so: Partial<Record<Piece, number>> = {}) => {
  for (const name of pieces) so[name] = Math.max(so[name] ?? 0, amount(scene, name));
  return so as Record<Piece, number>;
};
const nothing = Object.fromEntries(pieces.map((name) => [name, 0]));
const mesh = (scene: Scene, name: string) => scene.children.find((o) => o.name === 'vfx.' + name) as Mesh;
/** All of one kind of mark or light in the last frame: its place in the buffer. */
const KINDS = { ring: 0, crack: 1, streak: 3, teeth: 4 } as const;
const marked = (scene: Scene, kind: keyof typeof KINDS) => {
  const at = mesh(scene, 'marks').geometry.getAttribute('aPlace');
  return Array.from({ length: count(scene, 'marks') }, (_, i) => i).filter((i) => at.getW(i) === KINDS[kind]);
};
const phase = (scene: Scene, i: number) => {
  const at = mesh(scene, 'marks').geometry.getAttribute('aPhase');
  return { left: at.getX(i), power: at.getY(i) };
};
/** The ring that stands and empties: the only one that is not on its way anywhere. */
const standing = (scene: Scene) => {
  const { geometry } = mesh(scene, 'marks');
  return marked(scene, 'ring').find((i) => geometry.getAttribute('aSize').getW(i) === 0.25);
};

it('keeps every skill within what the plan gives it, those of others below that, and leaves nothing behind', () => {
  // Arcs, lights and marks. A turn on one heel is three crescents and a wall is three, too, with the gust under it.
  const limits: Record<Skill, Partial<Record<Piece, number>>> = {
    ward: { arcs: 0, glints: 15, marks: 10, walls: 0, seals: 0 },
    ward_out: { arcs: 6, glints: 15, marks: 10, walls: 0, seals: 0 },
    quake: { arcs: 0, glints: 9, marks: 53, walls: 1, seals: 1 },
    chain_thrust: { arcs: 7, glints: 12, marks: 2, walls: 0, seals: 0 },
    chain_push: { arcs: 7, glints: 12, marks: 2, walls: 0, seals: 0 },
    chain_whirl: { arcs: 7, glints: 12, marks: 2, walls: 0, seals: 0 },
  };
  for (const skill of all) {
    const [his, others] = [false, true].map((remote) => {
      const f = field(),
        so = most(f.scene),
        burst = vi.spyOn(f.fx.kit.sparks, 'burst');
      play(f, skill, remote, () => most(f.scene, so));
      so.sparks = burst.mock.calls.reduce((sum, [, many]) => sum + many, 0);
      expect(most(f.scene), skill).toEqual(nothing);
      f.fx.dispose();
      return so;
    });
    expect(his.glints, skill).toBeGreaterThan(0);
    for (const [name, limit] of Object.entries(limits[skill]) as [Piece, number][]) {
      expect(his[name], skill + ' ' + name).toBeLessThanOrEqual(limit);
      expect(others[name], skill + ' ' + name).toBeLessThanOrEqual(his[name]);
    }
    expect(others.sparks, skill).toBeLessThan(his.sparks);
  }
}, 60_000);

it('has no wall of dust, no stones and no gust on a weak machine, and the same shapes and marks', () => {
  const seen = (level: string, skill: Skill) => {
    const f = field({ level }),
      so = most(f.scene);
    let gusts = 0;
    play(f, skill, false, () => {
      most(f.scene, so);
      gusts = Math.max(gusts, count(f.scene, 'arcs', 1));
    });
    f.fx.dispose();
    return { ...so, gusts };
  };
  for (const skill of all) {
    const [rich, plain] = [seen('high', skill), seen('low', skill)];
    expect([plain.walls, plain.shards, plain.gusts], skill).toEqual([0, 0, 0]);
    expect([rich.walls > 0, rich.shards > 0], skill).toEqual([skill === 'quake', skill === 'quake']);
    expect(rich.gusts > 0, skill).toBe(skill === 'ward_out' || skill === 'chain_push');
    for (const name of ['marks', 'glints'] as const) expect(plain[name], skill + ' ' + name).toBe(rich[name]);
    expect(plain.arcs, skill).toBe(rich.arcs - rich.gusts);
  }
}, 60_000);

it('is hot in all that a rival strikes with, dust and stones aside', () => {
  for (const skill of all.filter((name) => name !== 'ward')) {
    const f = field();
    let seen = 0;
    for (let i = 0; i < 240; i++) {
      tell(f, skill, i, true, { hostile: true });
      f.frame();
      for (const { name, tint } of tints(f.scene))
        if (['vfx.arcs', 'vfx.marks', 'vfx.glints'].includes(name)) {
          seen++;
          // Grey is the dust along the ground.
          expect(tint.b - tint.r, [skill, i, name].join(' ')).toBeLessThan(0.04);
        }
    }
    expect(seen, skill).toBeGreaterThan(0);
    f.fx.dispose();
  }
});
it('has nothing warm in it but dust, own or of others', () => {
  for (const remote of [false, true])
    for (const skill of all) {
      const f = field();
      play(f, skill, remote, (i) => {
        if (i % 3) return;
        for (const { name, tint } of tints(f.scene)) if (name !== 'vfx.sparks') expect(warm(tint as Color), [skill, i, name].join(' ')).toBe(false);
      });
      f.fx.dispose();
    }
}, 120_000);

it('draws where and when the table of moves says', () => {
  for (const skill of all) {
    const f = field(),
      { sparks, trail } = skills[skill].marks as { sparks: readonly number[]; trail: readonly [number, number] },
      burst = vi.spyOn(f.fx.kit.sparks, 'burst'),
      lights = vi.spyOn(f.fx.kit.lights, 'add'),
      seen: number[] = [],
      drawn: number[] = [];
    play(f, skill, false, (i) => {
      // Whatever flies in the system's colour flies because something was hit or broken.
      if (burst.mock.calls.length) seen.push(i);
      if (lights.mock.calls.some(([kind]) => kind === 'comet' || kind === 'cut')) drawn.push(i);
      burst.mockClear();
      lights.mockClear();
    });
    for (const at of sparks) expect(seen, skill).toContain(at);
    expect(drawn.some((at) => Math.abs(at - trail[0]) <= 1), skill + ' ' + drawn).toBe(true);
    f.fx.dispose();
  }
});

it('strikes the two low blows of Liên Hoàn from his fist and below the chest, where the ordinary ones go', () => {
  const winds = (e: Partial<Effect>, hands?: readonly [Vector3, Vector3]) => {
    const f = field(),
      add = vi.spyOn(f.fx.kit.lights, 'add');
    f.fx.field = { ...(f.fx.field as Field), hands: () => hands };
    f.say(e);
    const seen = add.mock.calls.map(([kind, , , x, y, z], i) => ({ kind, x, y, z, end: add.mock.results[i].value.to.y as number }));
    f.fx.dispose();
    return seen;
  };
  const ordinary = winds({ type: 'swing', amount: 1, to: pt(0, 2.4) });
  expect(ordinary.map(({ kind, y }) => [kind, y])).toEqual([['comet', CHEST], ['ring', CHEST]]);
  for (const skill of ['chain_thrust', 'chain_push', 'chain_whirl'] as const)
    for (const [amount, x] of [[stages[skill].left, 0.2], [stages[skill].right, -0.2]] as const) {
      const say = { skill, amount, to: pt(0, chain.blow.reach) },
        bare = winds(say);
      // Nobody can say where his hands are, so it is the place that the table has.
      expect(bare.map(({ kind }) => kind)).toEqual(['comet', 'ring']);
      for (const { y, end } of bare) expect(Math.max(y, end)).toBeLessThan(CHEST - 0.3);
      for (const { y, z, end, ...at } of winds(say, [new Vector3(0.2, 0.8, 0.9), new Vector3(-0.2, 0.8, 0.9)])) expect({ ...at, y, z, end }).toEqual({ kind: at.kind, x, y: 0.8, z: 0.9, end: 0.8 });
    }
});

it('throws up a wall of dust that stays below half a metre', () => {
  const f = field();
  let high = 0;
  play(f, 'quake', false, () => {
    // The shader has the highest points of a wave stand a third above what it is told.
    if (count(f.scene, 'walls')) high = Math.max(high, mesh(f.scene, 'walls').geometry.getAttribute('aShape').getY(0) * 1.37);
  });
  expect(high).toBeGreaterThan(0.3);
  expect(high).toBeLessThan(0.5);
  f.fx.dispose();
});

it('empties the ring of a ward with the time that is left, and gives it a bar for every blow', () => {
  const f = field(),
    left = () => phase(f.scene, standing(f.scene)!).left / 0.2;
  f.say({ skill: 'ward', amount: w.begins, family: 'pierce' });
  f.frame(8);
  expect(standing(f.scene)).toBeUndefined();
  f.say({ skill: 'ward', amount: w.stands, family: 'pierce' });
  f.frame(8);
  const bars = () => marked(f.scene, 'streak').length;
  // Four teeth, and no blow yet.
  const [first, teeth] = [left(), bars()];
  expect(first).toBeGreaterThan(0.85);
  expect(teeth).toBe(4);
  f.frame(50);
  const half = left();
  expect(half).toBeLessThan(first - 0.35);
  // A blow gives it more time, so it is fuller again.
  f.say({ skill: 'ward', amount: w.first, family: 'pierce' });
  f.frame();
  expect(left()).toBeGreaterThan(half + 0.1);
  const one = bars();
  f.say({ skill: 'ward', amount: w.second, family: 'pierce' });
  f.frame();
  expect(bars() - one).toBeGreaterThanOrEqual(1);
  f.fx.dispose();
});

it('has the ring go with him who walks, and close when he lets go of it', () => {
  const f = field(),
    where = () => {
      const i = standing(f.scene);
      return i === undefined ? undefined : [mesh(f.scene, 'marks').geometry.getAttribute('aPlace').getX(i), mesh(f.scene, 'marks').geometry.getAttribute('aPlace').getY(i)];
    };
  f.say({ skill: 'ward', amount: w.begins });
  f.say({ skill: 'ward', amount: w.stands });
  f.frame(20);
  expect(where()).toEqual([0, 0]);
  f.places.get('')!.set(1, 0, 2);
  f.frame();
  expect(where()).toEqual([1, 2]);
  f.say({ skill: 'ward_out', amount: 0, to: pt(0, 1), began: 40 });
  f.frame(20);
  expect(where()).toBeUndefined();
  // The region still speaks of the one he has let go of, and not of the next.
  f.say({ skill: 'ward', amount: w.still });
  f.frame(12);
  expect(where()).toBeUndefined();
  f.say({ skill: 'ward', amount: w.still, began: 600 });
  f.frame(12);
  expect(where()).toEqual([1, 2]);
  f.fx.dispose();
});

it('opens a ring when he sets his feet that never stays behind on the ground', () => {
  const f = field(),
    rings = () => marked(f.scene, 'ring').map((i) => [mesh(f.scene, 'marks').geometry.getAttribute('aPlace').getX(i), mesh(f.scene, 'marks').geometry.getAttribute('aPlace').getY(i)]);
  f.say({ skill: 'ward', amount: w.begins });
  f.frame(8);
  f.say({ skill: 'ward', amount: w.stands });
  let most = 0;
  for (let i = 1; i <= 40; i++) {
    // He may walk behind it.
    f.places.get('')!.set(i * 0.05, 0, 0);
    f.frame();
    for (const [x, z] of rings()) expect([x, z], 'frame ' + i).toEqual([expect.closeTo(i * 0.05, 5), 0]);
    most = Math.max(most, rings().length);
  }
  expect([most, rings().length]).toEqual([2, 1]);
  f.fx.dispose();
});

it('shows whoever comes near a ward that already stands with all it has taken, and lets it go once nobody speaks of it', () => {
  const f = field();
  f.say({ skill: 'ward', amount: w.still + ward.most, family: 'slash' }, true);
  f.frame(8);
  // Four teeth and three bars, and no flash for blows that he took before.
  expect(marked(f.scene, 'streak').length).toBe(4 + ward.most);
  f.frame(50);
  f.say({ skill: 'ward', amount: w.still + ward.most, family: 'slash' }, true);
  f.frame(60);
  expect(standing(f.scene)).toBeDefined();
  f.frame(24);
  expect(standing(f.scene)).toBeUndefined();
  expect(most(f.scene)).toEqual(nothing);
  f.fx.dispose();
});

it('lets go of what his own page has begun and the region never heard of', () => {
  for (const skill of ['ward', 'quake'] as const) {
    const f = field(),
      at = skill === 'ward' ? 8 : 24;
    f.say({ skill, amount: 0, told: 'ahead', began: undefined });
    f.frame(at);
    f.say({ skill, amount: 1, told: 'ahead', began: undefined });
    f.frame(4);
    expect(amount(f.scene, 'marks'), skill).toBeGreaterThan(0);
    // No longer than an answer may take on a bad line.
    f.frame(30);
    expect(standing(f.scene), skill).toBeUndefined();
    f.frame(120);
    expect(most(f.scene), skill).toEqual(nothing);
    f.fx.dispose();
  }
});

it('leaves nothing of a fist that is stopped before it strikes the ground, and lets the ground answer without him afterwards', () => {
  for (const early of [true, false]) {
    const f = field();
    let answered = 0;
    for (let i = 0; i < 200; i++) {
      // The region says no more of one that never struck.
      if (!early || i < 20) tell(f, 'quake', i, false, { began: 500 });
      if (i === (early ? 20 : 30)) f.say({ type: 'broken', skill: 'quake', began: 500 });
      f.frame();
      if (i > 114 && marked(f.scene, 'ring').length) answered++;
      // It goes on just as if he still stood there.
      if (!early && i > 36 && i < 114) expect(marked(f.scene, 'teeth').map((nth) => +phase(f.scene, nth).power.toFixed(3)), 'frame ' + i).toEqual([0.8]);
      // The ink that everybody spills who is stopped has dried by then.
      if (early && i > 46) expect(most(f.scene), 'frame ' + i).toMatchObject({ glints: 0, marks: 0, walls: 0, shards: 0 });
    }
    expect(answered > 0).toBe(!early);
    expect(f.shaken.mock.calls.length).toBe(early ? 0 : 2);
    f.fx.dispose();
  }
});

it('stops the ground from beating when whoever struck it has died', () => {
  const f = field();
  for (let i = 0; i < 70; i++) {
    tell(f, 'quake', i);
    f.frame();
  }
  expect([marked(f.scene, 'crack').length, marked(f.scene, 'teeth').length]).toEqual([1, 1]);
  f.say({ skill: 'quake', amount: q.gone });
  f.frame(30);
  expect(most(f.scene)).toEqual(nothing);
  f.fx.dispose();
});

it('counts the teeth of the ground down to the moment in which it answers, and lights the cracks with every beat', () => {
  const f = field(),
    left: number[] = [],
    power: number[] = [];
  play(f, 'quake', false, (i) => {
    const [teeth] = marked(f.scene, 'teeth'),
      // What lasts is written before what passes.
      [crack] = marked(f.scene, 'crack');
    if (i > 30 && i < 114) {
      left.push(phase(f.scene, teeth).left);
      power[i] = phase(f.scene, crack).power;
    }
  });
  for (let i = 1; i < left.length; i++) expect(left[i]).toBeLessThan(left[i - 1]);
  expect(left[0]).toBeGreaterThan(0.9);
  expect(left.at(-1)!).toBeLessThan(0.03);
  // Brighter each time, and dim again before the next.
  const lit = beats.slice(0, 4).map((at) => power[at]);
  for (const [i, at] of beats.slice(0, 4).entries()) expect(lit[i]).toBeGreaterThan(power[at - 1] * 1.4);
  expect(lit).toEqual([...lit].sort((a, b) => a - b));
  f.fx.dispose();
});

it('has the last tooth go out when the ground answers, however late the region has heard of the fist', () => {
  const f = field(),
    left = () => phase(f.scene, marked(f.scene, 'teeth')[0]).left,
    say = (amount: number, told: Effect['told']) => f.say({ skill: 'quake', amount, told, ...(told === 'ahead' && { began: undefined }) });
  say(q.begins, 'ahead');
  f.frame(12);
  say(q.begins, 'echo');
  f.frame(12);
  say(q.strikes, 'ahead');
  f.frame(12);
  say(q.strikes, 'echo');
  f.frame(80);
  expect(left()).toBeGreaterThan(0.08);
  f.frame(10);
  expect(left()).toBeLessThan(0.02);
  f.fx.dispose();
});

it('draws a second ground that he strikes before the first has answered', () => {
  const f = field();
  for (let i = 0; i < 90; i++) {
    tell(f, 'quake', i);
    if (i >= 60) tell(f, 'quake', i - 60, false, { began: 60, x: 2 });
    f.frame();
  }
  expect(marked(f.scene, 'teeth').length).toBe(2);
  f.fx.dispose();
});

it('draws a use of a skill right after the last one', () => {
  for (const skill of ['ward_out', 'chain_thrust', 'chain_push', 'chain_whirl'] as const) {
    const f = field(),
      last = Number(Object.keys(story[skill]).at(-1)),
      add = vi.spyOn(f.fx.kit.lights, 'add'),
      seen = [0, 40].map((began) => {
        add.mockClear();
        for (let i = 0; i < 40; i++) {
          tell(f, skill, i, false, { began });
          f.frame();
        }
        return add.mock.calls.length;
      });
    expect(last).toBeLessThan(40);
    expect(seen[0], skill).toBeGreaterThan(0);
    expect(seen[1], skill).toBe(seen[0]);
    f.fx.dispose();
  }
});

it('draws a skill when his own page shows it, and not once more when the region says so', () => {
  const pose = (anim: string): Pose => ({ id: 'me', kind: 'ronin', calling: 'fist', x: 0, z: 0, face: 0, hp: 9, max: 9, anim, until: 0, name: '', style: '', warn: 0, radius: 0 });
  for (const skill of all) {
    const ahead = new SkillLead(),
      { total } = skills[skill],
      lead = field(),
      told = field(),
      own = Object.entries(story[skill]).filter(([, { amount }]) => skill !== 'ward' || amount! <= w.stands),
      way: Lead = { skill, total, seq: 1, began: 0, sure: false, ahead: true, from: pt(0, 0), to: pt(0, 3) },
      ofLead = vi.spyOn(lead.fx.kit.lights, 'add'),
      ofTold = vi.spyOn(told.fx.kit.lights, 'add');
    // The region hears of everything five frames later.
    for (let i = 0; i < total + 5; i++) {
      if (i < total) lead.fx.receive(ahead.draw(pose(skill), way, i / total), pt(0, 0));
      if (i === 5) way.sure = true;
      for (const [at, { far, ...e }] of own) {
        const event: Effect = { type: 'act', by: 'fist', began: 0, x: 0, z: 0, actor: 'me', ...e, ...(far && { to: pt(0, 3) }) };
        if (i === +at + 5) lead.fx.receive(ahead.receive([event]), pt(0, 0));
        if (i === +at) told.fx.receive([event], pt(0, 0));
      }
      lead.frame();
      told.frame();
    }
    expect(ofTold.mock.calls.length, skill).toBeGreaterThan(0);
    expect(ofLead.mock.calls.length, skill).toBe(ofTold.mock.calls.length);
    expect(lead.shaken.mock.calls, skill).toEqual(told.shaken.mock.calls);
    for (const f of [lead, told]) f.fx.dispose();
  }
});

it('pushes the view as far as a ward goes, and never for others', () => {
  for (const [notches, reach] of out.reach.entries()) {
    const f = field(),
      says = { skill: 'ward_out', amount: stages.ward_out.opens, to: pt(0, reach) };
    f.say(says);
    expect(f.shaken).toHaveBeenCalledWith(expect.objectContaining({ push: out.push[notches] }), 0);
    f.shaken.mockClear();
    f.say(says, true);
    for (const skill of all) play(f, skill, true);
    expect(f.shaken).not.toHaveBeenCalled();
    f.fx.dispose();
  }
}, 30_000);

it('breathes behind a ward, and not for eyes that bear no motion', () => {
  const lights = (still: boolean) => {
    const f = field({ still, flash: 0 }),
      seen = new Set<number>();
    f.say({ skill: 'ward', amount: w.begins });
    f.say({ skill: 'ward', amount: w.stands });
    f.frame(40);
    for (let i = 0; i < 12; i++) {
      f.frame();
      seen.add(mesh(f.scene, 'glints').geometry.getAttribute('aPhase').getY(0));
    }
    f.fx.dispose();
    return seen.size;
  };
  expect(lights(true)).toBe(1);
  expect(lights(false)).toBeGreaterThan(6);
});

it('sets off no star without flashes, and keeps the cross and the bars', () => {
  const stars = (flash: number) => {
    const f = field({ flash }),
      add = vi.spyOn(f.fx.kit.lights, 'add'),
      draw = vi.spyOn(f.fx.kit.lights, 'draw');
    for (const skill of all) play(f, skill);
    f.fx.dispose();
    return [add, draw].map(({ mock }) => (mock.calls as unknown[][]).filter(([kind]) => kind === 'star').length);
  };
  // A blow taken three times, the ground struck once, and a fist that goes through. None of them stays.
  expect([stars(0), stars(1)]).toEqual([[0, 0], [5, 0]]);
  const f = field({ flash: 0 });
  f.say({ skill: 'ward', amount: w.still + 2 });
  f.frame(20);
  expect(marked(f.scene, 'streak').length).toBe(4 + 2);
  const lines = Array.from({ length: count(f.scene, 'glints') }, (_, i) => i).filter((i) => mesh(f.scene, 'glints').geometry.getAttribute('aTo').getW(i) === 4);
  expect(lines).toHaveLength(2);
  // Fainter than any cut that passes.
  for (const i of lines) expect(mesh(f.scene, 'glints').geometry.getAttribute('aPhase').getY(i)).toBeLessThan(0.25);
  f.fx.dispose();
}, 30_000);

it('shows as much of others as he wants to see, and his own whole', () => {
  const seen = (allies: 'full' | 'soft' | 'off', remote = true) => {
    const f = field({ allies });
    let power = 0;
    play(f, 'quake', remote, (i) => {
      if (i === 60) power = Math.max(0, ...marked(f.scene, 'teeth').map((nth) => phase(f.scene, nth).power));
    });
    f.fx.dispose();
    return power;
  };
  const [full, soft, off] = (['full', 'soft', 'off'] as const).map((allies) => seen(allies));
  expect(full).toBeGreaterThan(soft);
  expect(soft).toBeGreaterThan(0);
  expect(off).toBe(0);
  for (const allies of ['full', 'off'] as const) expect(seen(allies, false)).toBeGreaterThan(full);
});

it('has four of them strike the ground at once, with his own whole', () => {
  const f = field(),
    [alone, together] = [field(), f];
  for (const x of [4, -4, 7]) f.places.set('mate' + x, new Vector3(x, 0, 0));
  for (let i = 0; i < 60; i++) {
    for (const x of [4, -4, 7]) tell(f, 'quake', i, true, { actor: 'mate' + x, x });
    tell(alone, 'quake', i);
    tell(together, 'quake', i);
    f.frame();
    alone.frame();
  }
  expect(marked(f.scene, 'teeth').length).toBe(4);
  expect(marked(f.scene, 'crack').length).toBe(4);
  // His stand first in the buffer, as bright as if he were alone.
  const bright = ({ scene }: Setup) => phase(scene, marked(scene, 'teeth')[0]).power;
  expect(bright(together)).toBeCloseTo(bright(alone));
  for (const { fx } of [alone, together]) fx.dispose();
});

it('kicks up more dust with Song Kình once the other skills are there, too', () => {
  const sizes = [false, true].map((skilled) => {
    const f = field(),
      burst = vi.spyOn(f.fx.kit.sparks, 'burst');
    f.fx.skilled = skilled;
    f.say({ type: 'rush', to: offset(pt(0, 0), 0, 3) });
    const [recipe] = burst.mock.calls[0];
    f.fx.dispose();
    return recipe.size[1];
  });
  expect(sizes[1]).toBeGreaterThan(sizes[0]);
});

it('keeps a ward up for as long as the region may let it stand', () => {
  // Otherwise its ring would be empty, or full, when it goes.
  const f = field();
  f.say({ skill: 'ward', amount: w.begins });
  const whole = lastsFor(0);
  for (let i = 1; i <= whole; i++) {
    if (i === 8) f.say({ skill: 'ward', amount: w.stands });
    if (i % 30 === 8) f.say({ skill: 'ward', amount: w.still });
    f.frame();
    if (i === whole - 2) expect(phase(f.scene, standing(f.scene)!).left / 0.2).toBeLessThan(0.05);
  }
  expect(secondsOf(whole)).toBeCloseTo(128 / 60);
  expect(quake.again).toBeGreaterThan(quake.reach);
  f.fx.dispose();
});
