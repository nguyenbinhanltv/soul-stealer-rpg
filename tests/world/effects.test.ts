import { BoxGeometry, BufferAttribute, Color, Mesh, MeshStandardMaterial, PerspectiveCamera, Scene, Texture, Vector3 } from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { BLADES } from '../../src/game/config';
import { WRITTEN_GHOSTS, SOUL_GHOSTS } from '../../src/render/actors/afterimages';
import { FAMILY_COLORS } from '../../src/render/palette';
import { whose } from '../../src/render/vfx/pool';
import { ORDER } from '../../src/render/vfx/shading';
import type { PondContext } from '../../src/render/world/water';
import { ghostsOf } from '../../src/render/worldActor';
import { WorldEffects } from '../../src/render/worldEffects';
import { DUST, Run } from '../../src/render/worldFists';
import { WorldGround } from '../../src/render/worldGround';
import { inkFor } from '../../src/render/worldInk';
import { WorldKit } from '../../src/render/worldKit';
import { WorldSeals } from '../../src/render/worldSeals';
import type { Family } from '../../src/world/build';
import { array, callings, type Calling } from '../../src/world/callings';
import type { Effect } from '../../src/world/protocol';
import { pt } from '../../src/world/shore';

// It is made of real steel, whose pictures a test has no use for.
vi.mock('../../src/render/actors/greatSword', () => ({
  GreatSword: class {
    readonly calls: string[] = [];
    show = () => void this.calls.push('show');
    hide = () => void this.calls.push('hide');
    dispose() {}
  },
}));

const families: Family[] = ['slash', 'pierce', 'crush'];
const picture = Object.assign(new Texture(), { image: { width: 2, height: 1 } });
/** Every place on the picture of the brush is the whole of it. */
const places = new Proxy({}, { get: () => [0, 0, 1, 1] });
function stage(level = 'high') {
  const scene = new Scene(),
    shape = new BoxGeometry(),
    model = () => [{ geometry: shape, material: new MeshStandardMaterial({ map: picture }) }],
    color = new Color(),
    palette = { key: color, hemiSky: color, keyIntensity: 1, hemiIntensity: 1, keyDirection: new Vector3(0, 1, 0) },
    ctx = {
      scene,
      camera: new PerspectiveCamera(),
      renderer: { getDrawingBufferSize: () => {} },
      quality: { level, particles: 1 },
      env: { palette, uniforms: { uNoise: { value: picture } } },
      assets: { parts: model, node: () => Object.assign(new Mesh(), { userData: places }) },
    } as unknown as PondContext;
  shape.setAttribute('_piece', new BufferAttribute(new Float32Array(shape.attributes.position.count), 1));
  return { ctx, scene };
}
const steel = { track() {} } as unknown as ConstructorParameters<typeof WorldEffects>[2];
const effects = (level?: string) => {
  const { ctx, scene } = stage(level),
    fx = new WorldEffects(ctx, { flash: 1 }, steel),
    frame = (dt = 1 / 60) => fx.draw(dt, pt(0, 0), [], false);
  return { fx, scene, frame };
};
const shown = (scene: Scene) => scene.children.filter((o) => o.name.startsWith('vfx.') && o.visible).map((o) => o.name);
/** How many of one piece the last frame has. */
const count = (scene: Scene, name: string, nth = 0) => {
  const mesh = scene.children.filter((o) => o.name === 'vfx.' + name)[nth] as Mesh;
  return mesh.visible ? (mesh.geometry as unknown as { instanceCount: number }).instanceCount : 0;
};
afterEach(() => {
  whose.own = true;
});

it('puts his marks on the ground under every warning, in every area', () => {
  const { ctx, scene } = stage(),
    kit = new WorldKit(ctx),
    ground = new WorldGround(scene, { value: picture }),
    order = (name: string) => scene.children.filter((o) => o.name === 'vfx.' + name).map((o) => o.renderOrder);
  const [own, hostile] = order('marks');
  expect([kit.marks, kit.dangers].length).toBe(2);
  expect(own).toBeLessThan(order('ground')[0]);
  expect(order('seals')[0]).toBeLessThan(order('ground')[0]);
  expect(order('ground')[0]).toBeLessThan(ORDER.telegraph);
  // What a rival leaves there is a warning itself, but not above one with a clock.
  expect(hostile).toBe(order('ground')[0]);
  // The wind of his circle goes round above the ground, but whoever stands in it has to see what is coming.
  const sweeps = (rival?: true) => {
    const { fx, scene, frame } = effects();
    frame();
    fx.receive([{ type: 'pulse', by: 'seal', ...pt(0, 3), family: 'slash', amount: 5, chained: true, ...(rival && { remote: true, hostile: true }) }], pt(0, 0));
    for (let i = 0; i < 6; i++) frame();
    const orders = scene.children.filter((o) => o.name === 'vfx.arcs' && o.visible).map((o) => o.renderOrder);
    fx.dispose();
    return orders;
  };
  expect(sweeps()).toEqual([ORDER.stroke]);
  expect(ORDER.stroke).toBeLessThan(order('ground')[0]);
  expect(sweeps(true)).toEqual([ORDER.arc]);
  kit.dispose();
  ground.dispose();
});

it('opens every piece with the area, and draws none of them while nobody fights', () => {
  const { fx, scene, frame } = effects();
  frame();
  // Once each, or the first blow would wait for its shader.
  const names = shown(scene);
  for (const name of ['arcs', 'glints', 'sparks', 'marks', 'walls', 'seals', 'shards', 'shadows', 'wheel', 'issen', 'strokes', 'inks'])
    expect(names, name).toContain('vfx.' + name);
  frame();
  expect(shown(scene)).toEqual([]);
  const { calls } = (fx.kit as unknown as { great: { calls: string[] } }).great;
  // It is not even there at first, for its picture is the largest of all.
  expect(new Set(calls)).toEqual(new Set(['hide']));
  fx.dispose();
  expect(shown(scene)).toEqual([]);
});

it('lends the one great sword to a friend until he wants it himself', () => {
  const { fx, frame } = effects(),
    ask = (own: boolean) => {
      whose.own = own;
      return fx.kit.greatSword(1 / 60, {} as Parameters<WorldKit['greatSword']>[1]);
    };
  expect([ask(false), ask(false), ask(true), ask(false), ask(true)]).toEqual([true, false, true, false, false]);
  frame();
  expect(ask(false)).toBe(true);
  fx.dispose();
});

/** Everything a calling can do or have done to it, that is not a danger. What needs something else first comes with it. */
const deeds = (calling: Calling, remote?: true): Effect[][] => {
  const by = calling === 'sword' ? undefined : calling,
    at = { x: 0, z: 0, by, remote, to: pt(0, 3) },
    list: Effect[] = [];
  for (const family of families) {
    list.push({ ...at, type: 'cast', family, amount: 3 }, { ...at, type: 'palm', family }, { ...at, type: 'palm', family, chained: true });
    if (calling === 'seal') list.push({ ...at, type: 'pulse', ...pt(0, 3), family, amount: 5, chained: true }, { ...at, type: 'pulse', ...pt(0, 3), family, amount: 2 });
  }
  for (const amount of [1, 2, 3]) list.push({ ...at, type: 'swing', amount }, { ...at, type: 'swing', amount, chained: true });
  for (const form of ['wide', 'narrow'] as const) list.push({ ...at, type: 'swing', amount: 3, form });
  for (const type of ['dash', 'rush', 'hit', 'parry', 'heal', 'ascend', 'soul', 'death', 'broken'] as const) list.push({ ...at, type, amount: type === 'hit' ? 4 : 0 }, { ...at, type, amount: 1 });
  const alone = list.map((deed) => [deed]);
  if (calling !== 'seal') return alone;
  // A beat strikes who stands inside, and a circle that goes out leaves ash.
  const circles = families.flatMap((family): Effect[][] => [
    [{ type: 'hit', x: 0, z: 0, amount: 4, remote }, { ...at, type: 'pulse', family, amount: 5 }],
    [{ type: 'fade', x: 0, z: 3, by, remote }, { ...at, type: 'cast', family, amount: 3 }],
  ]);
  return [...alone, ...circles];
};
/** Red, orange and amber belong to danger. */
const warm = (c: Color) => {
  const { h, s, l } = c.getHSL({ h: 0, s: 0, l: 0 });
  return s > 0.25 && l > 0.02 && (h < 0.2 || h > 0.86);
};

/** The colour of every single thing in the last frame, a rung of a stroke like a mark on the ground, a grain of dust or ash. */
function* tints(scene: Scene) {
  for (const { geometry, name, visible } of scene.children as Mesh[]) {
    if (!visible || !geometry || !name.startsWith('vfx.')) continue;
    const tint = geometry.getAttribute('aTint') ?? geometry.getAttribute('aLook');
    // Nothing is drawn that this test does not see.
    expect(tint, name).toBeDefined();
    const { instanceCount } = geometry as unknown as { instanceCount?: number },
      { count: drawn } = geometry.drawRange,
      many = instanceCount ?? geometry.index!.getX(drawn - 1) + 1;
    for (let i = 0; i < many; i++) yield { name, tint: new Color(tint.getX(i), tint.getY(i), tint.getZ(i)) };
  }
}

it('never colours what a player does like a danger, whatever he plays', () => {
  for (const type of ['swing', 'hit', 'cast', 'parry', 'pulse', 'soul'] as const)
    for (const family of [undefined, ...families]) {
      expect(warm(inkFor({ type, family }))).toBe(false);
      if (family) expect(inkFor({ type, family })).toBe(FAMILY_COLORS[family]);
      // What lands on a rival is the end of a blow from the own side.
      expect(warm(inkFor({ type, family, hostile: true }))).toBe(type !== 'hit');
    }
  const { fx, scene, frame } = effects(),
    /** The one warm thing there is: what a fist kicks up is the sand it stands on. */
    sand = (c: Color) => Math.abs(c.r / c.b - DUST.r / DUST.b) + Math.abs(c.g / c.b - DUST.g / DUST.b) < 1e-3;
  frame();
  for (const calling of callings)
    for (const remote of [undefined, true] as const)
      for (const [deed, ...first] of deeds(calling, remote)) {
        fx.clear();
        frame();
        fx.receive([...first, deed], pt(0, 0));
        const seen = new Set<string>(),
          run = new Run(),
          at = new Vector3();
        for (let i = 0; i < 20; i++) {
          // His own dash is known before the region says so.
          if (deed.type === 'dash' && calling === 'fist') fx.dash(run, at.setZ(0.4 * i), 0, { remote });
          frame();
          for (const { name, tint } of tints(scene)) {
            if (tint.r + tint.g + tint.b > 0) seen.add(name);
            const dust = name === 'vfx.sparks' && sand(tint);
            expect(warm(tint) && !dust, [calling, deed.type, deed.form, name, tint.getHexString()].join(' ')).toBe(false);
          }
        }
        // Ghosts are pictures of the figure itself: see WorldActor.
        const quiet = (deed.type === 'dash' && calling !== 'fist') || (remote && ['heal', 'soul'].includes(deed.type)) || (calling === 'sword' && ['rush', 'palm'].includes(deed.type));
        if (!quiet) expect(seen.size, [calling, deed.type, remote].join(' ')).toBeGreaterThan(0);
      }
  fx.dispose();
}, 60000);

it('lets a circle of an array master cost one mark for its teeth', () => {
  const { fx, scene, frame } = effects();
  frame();
  frame();
  const circles = (n: number, remote?: true) => {
    fx.clear();
    const events: Effect[] = [];
    for (let i = 0; i < n; i++) events.push({ type: 'cast', by: 'seal', remote, x: 0, z: 0, to: pt(3 * i, 5), family: 'crush', amount: 1 });
    fx.receive(events, pt(0, 0));
    for (let i = 0; i < 60; i++) frame();
    return count(scene, 'marks');
  };
  // A rim, its teeth, and what tells the system: not a mark for each of the 36 teeth.
  const one = circles(1);
  expect(one).toBeLessThanOrEqual(10);
  expect(circles(2)).toBe(2 * one);
  expect(circles(1, true)).toBeLessThan(one + 1);
  fx.dispose();
});

it('knows a circle by its number, wherever it lies, and draws it as wide as it is', () => {
  const { fx, frame } = effects(),
    { circles } = (fx as unknown as { seals: { circles: { ring?: number; x: number; radius: number; left: number }[] } }).seals,
    of = { by: 'seal', family: 'slash', amount: 1 } as const,
    seen = () => circles.map(({ ring, x, radius }) => [ring, x, radius]);
  frame();
  // Two of them on the same ground, one of them wide.
  fx.receive(
    [
      { ...of, type: 'cast', x: 0, z: 0, to: pt(4, 0), ring: 7, radius: 3 },
      { ...of, type: 'cast', x: 0, z: 0, to: pt(4, 0), ring: 8, radius: 5 },
    ],
    pt(0, 0),
  );
  frame();
  expect(seen()).toEqual([[7, 4, 3], [8, 4, 5]]);
  // One is pushed away, and burns where it is now.
  fx.receive([{ ...of, type: 'pulse', x: 6, z: 0, ring: 7, radius: 3, amount: 4, chained: true }], pt(0, 0));
  frame();
  expect(seen()).toEqual([[7, 6, 3], [8, 4, 5]]);
  fx.receive([{ type: 'fade', by: 'seal', x: 4, z: 0, ring: 8, radius: 5 }], pt(0, 0));
  frame();
  expect(seen()).toEqual([[7, 6, 3]]);
  // Without numbers it is still the place that counts.
  fx.receive([{ type: 'fade', by: 'seal', x: 6.1, z: 0 }], pt(0, 0));
  frame();
  expect(seen()).toEqual([]);
  fx.dispose();
});

const lines = (work: (seals: WorldSeals) => void) => {
  const kinds: string[] = [],
    thing = (kind: string) => (kinds.push(kind), { at: new Vector3(), to: new Vector3(), tint: new Color() }),
    pool = { add: thing, burst() {} },
    ground = { add: () => ({ tint: new Color() }) };
  work(new WorldSeals({ arcs: pool, lights: pool, sparks: pool, marks: ground, dangers: ground } as unknown as WorldKit, { flash: 1 }));
  return kinds;
};
it('lets whoever is struck be seen through the star of a drum', () => {
  const signs: { kind: string; power?: number; cover?: number }[] = [],
    pool = {
      add: (kind: string) => {
        const sign = { kind, at: new Vector3(), to: new Vector3(), tint: new Color() };
        signs.push(sign);
        return sign;
      },
      burst() {},
    },
    seals = new WorldSeals({ lights: pool, sparks: pool } as unknown as WorldKit, { flash: 1 });
  seals.strike({ type: 'swing', x: 0, z: 0, to: pt(0, 1.3), amount: 3 }, 0, 1);
  seals.block({ type: 'parry', x: 0, z: 0, amount: 1 }, 0, 1);
  const drums = signs.filter(({ kind }) => kind === 'drum');
  expect(drums.length).toBe(2);
  // Its ink hides as much as `cover`, and its light half as much as `power`.
  for (const { power, cover } of drums) expect(Math.max(cover!, power! / 2)).toBeLessThanOrEqual(0.45);
});
it('draws lightning in lines that bring their own edge of ink, and half of it for others', () => {
  const storm = (share: number) => lines((seals) => seals.storm({ type: 'pulse', x: 0, z: 0 }, 9, 0, FAMILY_COLORS.pierce, 1, share));
  expect(storm(1)).toEqual(Array(27).fill('brushed'));
  expect(storm(0.32)).toEqual(Array(15).fill('brushed'));
});

it('writes no sign that could be read as a letter', () => {
  const blow = (amount: number) => lines((seals) => seals.strike({ type: 'swing', x: 0, z: 0, to: pt(0, 3), amount }, 0, 1)).filter((kind) => kind !== 'comet');
  // One stroke, one stroke, and the star of a drum: never two strokes that cross.
  expect([1, 2, 3].map(blow)).toEqual([['brushed'], ['brushed'], ['drum']]);
  const block = (amount: number) => lines((seals) => seals.block({ type: 'parry', x: 0, z: 0, amount }, 0, 1));
  expect([block(0), block(1)]).toEqual([['loop'], ['drum']]);
});

it('leaves ghosts of light, wind or ink behind a dash, by calling', () => {
  expect(ghostsOf).toEqual({ sword: SOUL_GHOSTS, fist: undefined, seal: WRITTEN_GHOSTS });
  const { fx, scene, frame } = effects(),
    runner = new Vector3(),
    run = new Run();
  frame();
  frame();
  // The wind goes with him and stays behind him.
  for (let i = 0; i < 9; i++) {
    runner.z += 0.3;
    fx.dash(run, runner, 0, {});
    frame();
  }
  const lights = scene.children.find((o) => o.name === 'vfx.glints') as Mesh,
    from = lights.geometry.getAttribute('aFrom'),
    to = lights.geometry.getAttribute('aTo');
  expect(count(scene, 'glints')).toBe(2);
  for (let i = 0; i < 2; i++) for (const end of [from, to]) expect(end.getZ(i)).toBeLessThan(runner.z);
  expect(count(scene, 'sparks')).toBeGreaterThan(0);
  fx.dispose();
});

it('keeps the swords of a crowd from taking the place of his own', () => {
  const { fx, frame } = effects(),
    cast = (family: Family, remote?: true): Effect => ({ type: 'cast', x: 0, z: 0, to: pt(0, 8), family, amount: 2, remote }),
    { items } = (fx as unknown as { flights: { pool: { items: { e: Effect; born: number; life: number }[] } } }).flights.pool,
    flying = (remote?: true) => items.filter((f) => f.born + f.life > fx.kit.now && f.e.remote === remote && f.e.to).length;
  frame();
  for (let i = 0; i < 20; i++) fx.receive([cast('crush', true)], pt(0, 0));
  expect([flying(), flying(true)]).toEqual([0, 9]);
  for (let i = 0; i < 12; i++) fx.receive([cast('slash')], pt(0, 0));
  // Every one of his has its place, and it was one of theirs that made room.
  expect([flying(), flying(true)]).toEqual([12, 6]);
  for (let i = 0; i < 5; i++) fx.receive([cast('pierce', true)], pt(0, 0));
  expect(flying()).toBe(12);
  // All of them are gone soon after they have arrived.
  for (let i = 0; i < 60 * (8 / BLADES.crush.speed + 0.6); i++) frame();
  expect([flying(), flying(true)]).toEqual([0, 0]);
  fx.dispose();
});

it('draws a drum from any radius outward', () => {
  const { fx, scene, frame } = effects();
  frame();
  const { faces, now } = fx.kit;
  faces.stamp(now, 2, 0, 0, array.radius);
  faces.stamp(now, 2, 9, 0, 5).from = 0.62;
  frame();
  const from = (scene.children.find((o) => o.name === 'vfx.seals') as Mesh).geometry.getAttribute('aFrom');
  expect(count(scene, 'seals')).toBe(2);
  expect([from.getX(0), from.getX(1)].sort()).toEqual([0, expect.closeTo(0.62)]);
  fx.dispose();
});
