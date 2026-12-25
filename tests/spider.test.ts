import { describe, expect, it } from 'vitest';
import { ENEMIES, HURL, isBossWave, PLAYER, SPIDER, stepOf, TICK, UNDOING } from '../src/game/config';
import { Rng } from '../src/game/rng';
import type { GameEvent } from '../src/game/types';
import { composeWave } from '../src/game/waves';
import { footOf, hangWeb } from '../src/game/webs';
import type { Enemy, Web, World } from '../src/game/world';
import { Bot, findViolation } from './bot';
import { Field, only } from './field';

const { apart, each, half, hangs, holds, keeps, lasts, most } = SPIDER.web;

/** Enough of a world to hang a web in it from outside. */
const worldOf = ({ state }: Field) => ({ state, lastId: 9000 + state.tick * 50, events: [] }) as unknown as World;

/** He stands at the foot of the pond and looks up; in front of him a web, and behind it the one who hung it. */
function scene({ gap = 3, behind = 2.5, auto = false } = {}): { field: Field; spider: Enemy; web: Web } {
  const field = new Field();
  const { player } = field.state;
  Object.assign(player, { x: 0, z: 3, facing: Math.PI, autoSlash: auto, home: false });
  field.state.blades.length = 0;
  const spider = field.dummy('spider', 0, 3 - gap - behind);
  const web = hangWeb(worldOf(field), spider, { x: 0, z: 3 - gap });
  web.age = hangs;
  return { field, spider, web };
}

/** The same with blades in the fan, thrown at her. */
function thrown(...[archetype, count = 1, options]: ['slash' | 'pierce' | 'crush', number?, Parameters<typeof scene>[0]?]) {
  const all = scene(options);
  const { field, web } = all;
  // Equal ones would merge, so they are of different tiers.
  for (let i = 0; i < count; i++) field.sim.debug.grantBlade(archetype, (i + 1) as 1 | 2 | 3);
  field.run(0.7);
  web.age = hangs;
  const events: GameEvent[] = field.tap({ volley: true });
  return { ...all, events };
}

describe('the silk spider', () => {
  it('comes from the seventh wave on, in the middle of a zone', () => {
    for (let wave = 1; wave <= 40; wave++) {
      if (isBossWave(wave)) continue;
      const spiders = composeWave(wave, new Rng(wave)).flat().filter(({ kind }) => kind === 'spider').length;
      const may = wave >= SPIDER.first && SPIDER.steps.some((step) => step === stepOf(wave));
      expect(spiders > 0, `wave ${wave}`).toBe(may);
      expect(spiders).toBeLessThan(4);
    }
  });

  it('keeps her distance and hangs webs between the two of them, never too many or too close', () => {
    const field = new Field();
    field.state.player.autoSlash = false;
    field.state.blades.length = 0;
    field.sim.debug.setInvulnerable(true);
    const spiders = [field.enemy('spider', 0, -5), field.enemy('spider', 5, 2), field.enemy('spider', -5, 2)];
    let hung = 0;
    let far = 0;
    for (let i = 0; i < 24 / TICK; i++) {
      hung += only(field.tap(), 'webSpun').length;
      const whole = field.state.webs.filter(({ torn }) => torn < 0);
      expect(whole.length).toBeLessThanOrEqual(most);
      for (const spider of spiders) expect(whole.filter(({ ownerId }) => ownerId === spider.id).length).toBeLessThanOrEqual(each);
      for (const a of whole) for (const b of whole) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(apart - 1e-9);
      if (spiders.every(({ x, z }) => Math.hypot(x - field.state.player.x, z - field.state.player.z) > SPIDER.lurks * 0.5)) far++;
    }
    expect(hung).toBeGreaterThan(5);
    expect(far * TICK).toBeGreaterThan(12);
  });

  it('hangs the web where he would come through', () => {
    const field = new Field();
    field.state.player.autoSlash = false;
    const { player } = field.state;
    const spider = field.enemy('spider', 0, player.z - 6);
    field.until(() => field.state.webs.length > 0);
    const [web] = field.state.webs;
    const along = (web.x - player.x) * (spider.x - player.x) + (web.z - player.z) * (spider.z - player.z);
    expect(along).toBeGreaterThan(0);
    expect(Math.hypot(web.x - player.x, web.z - player.z)).toBeLessThan(Math.hypot(spider.x - player.x, spider.z - player.z));
  });
});

describe('a web', () => {
  it('holds a thunder sword until it works itself loose, and the others go on without it', () => {
    const { field, web } = thrown('pierce');
    field.until(() => web.held.length === 1);
    const [blade] = field.state.blades;
    expect(blade.phase).toBe('snared');
    const { x, z } = blade;
    field.run(1);
    expect(Math.hypot(blade.x - x, blade.z - z)).toBeLessThan(0.01);
    expect(Math.abs(z - web.z)).toBeLessThan(0.3);
    field.sim.debug.grantBlade('slash', 1);
    field.until(() => field.state.volley.phase === 'ready', 12);
    expect(blade.phase).toBe('snared');
    expect(only(field.tap({ volley: true }), 'volleyLaunch')[0]?.count).toBe(1);
    web.age = 0.3;
    const events = field.run(keeps);
    expect(events.length).toBeGreaterThan(0);
    field.until(() => blade.phase === 'orbit', 6);
  });

  it('covers whoever stands behind it, however long the sword is', () => {
    const { field, spider, web } = scene({ behind: 1 });
    field.sim.debug.grantBlade('pierce', 5);
    field.run(0.7);
    web.age = hangs;
    const events = field.tap({ volley: true });
    events.push(...field.until(() => web.held.length === 1, 4), ...field.run(1));
    expect(only(events, 'hit').filter(({ enemyId }) => enemyId === spider.id)).toHaveLength(0);
  });

  it('bears two of them, and tears under a third', () => {
    const { field, web, events } = thrown('pierce', 3);
    events.push(...field.until(() => web.torn >= 0, 4));
    expect(only(events, 'snared')).toHaveLength(holds);
    expect(only(events, 'webTorn')).toMatchObject([{ by: 'weight', freed: holds }]);
    expect(field.state.blades.every(({ phase }) => phase !== 'snared')).toBe(true);
    field.until(() => field.state.blades.every(({ phase }) => phase === 'orbit'), 12);
  });

  it('is cut by a moon sabre', () => {
    const { field, web, events } = thrown('slash');
    events.push(...field.until(() => web.torn >= 0, 4));
    expect(only(events, 'webTorn')).toMatchObject([{ by: 'steel', freed: 0 }]);
    expect(only(events, 'snared')).toHaveLength(0);
  });

  it('does not reach up to a breaker, which cracks her shell', () => {
    const { field, spider, web, events } = thrown('crush', 1, { behind: 5 });
    events.push(...field.until(() => spider.wounds > 0, 4));
    expect(only(events, 'snared')).toHaveLength(0);
    expect(web.torn).toBe(-1);
    expect(UNDOING.spider.by).toBe('crush');
    expect(only(events, 'counter')).toMatchObject([{ family: 'crush', kind: 'spider' }]);
  });

  it('gives back what it holds when he cuts it, and the blades go for her', () => {
    const { field, spider, web } = thrown('pierce', 2);
    field.until(() => web.held.length === 2);
    const before = spider.hp;
    Object.assign(field.state.player, { z: web.z + 1.4, facing: Math.PI, vx: 0, vz: 0 });
    const events = field.tap({ slash: true });
    events.push(...field.until(() => web.torn >= 0, 1));
    expect(only(events, 'webTorn')).toMatchObject([{ by: 'steel', freed: 2, blown: -1 }]);
    expect(field.state.blades.every(({ phase }) => phase === 'dart')).toBe(true);
    // They set out from where they hung.
    for (const { py, y } of field.state.blades) expect(Math.abs(y - py)).toBeLessThan(0.2);
    const after = field.tap();
    for (const { py, y } of field.state.blades) expect(Math.abs(y - py)).toBeLessThan(0.2);
    after.push(...field.run(1));
    expect(only(after, 'hit').filter(({ enemyId, source }) => enemyId === spider.id && source === 'ride')).toHaveLength(2);
    expect(spider.hp).toBeLessThan(before);
    field.until(() => field.state.blades.every(({ phase }) => phase === 'orbit'), 12);
  });

  it('is what a slash is for when nobody else is in reach', () => {
    const { field, web } = scene({ gap: 1.4, behind: 6 });
    field.state.player.facing = Math.PI * 0.75;
    const events = field.tap({ slash: true });
    events.push(...field.until(() => web.torn >= 0, 1));
    expect(only(events, 'webTorn')).toMatchObject([{ by: 'steel' }]);
  });

  it('clings to him when he walks through, and she leaps at him', () => {
    const { field, spider, web } = scene({ gap: 1.6, behind: 3 });
    Object.assign(spider, { cooldown: 0.4, speed: ENEMIES.spider.speed });
    const { player } = field.state;
    const events = field.until(() => player.webbed > 0, 3, { moveZ: -1 });
    expect(only(events, 'webTorn')).toMatchObject([{ by: 'step' }]);
    expect(only(events, 'webbed')).toHaveLength(1);
    expect(web.held).toHaveLength(0);
    const from = player.z;
    field.run(0.5, { moveZ: -1 });
    expect(from - player.z).toBeLessThan(PLAYER.speed * 0.5 * (SPIDER.pace + 0.25));
    field.until(() => spider.attack === 'pounce', 1.2);
    field.until(() => player.webbed === 0, SPIDER.clings + TICK);
  });

  it('does not hold him when he dashes', () => {
    const { field, web } = scene({ gap: 1.6 });
    const events = field.tap({ dash: true, moveZ: -1 });
    events.push(...field.until(() => web.torn >= 0, 1, { moveZ: -1 }));
    expect(only(events, 'webTorn')).toMatchObject([{ by: 'step', blown: -1 }]);
    expect(only(events, 'webbed')).toHaveLength(0);
    expect(field.state.player.webbed).toBe(0);
  });

  it('wraps up whoever is flung into it', () => {
    const { field, web } = scene({ gap: 4, behind: 4 });
    const husk = field.dummy('husk', 0, web.z + 0.6);
    Object.assign(husk, { pushX: 0, pushZ: -(HURL.until + 6), surge: { count: 0 } });
    const events = field.until(() => web.torn >= 0, 1);
    expect(only(events, 'webTorn')).toMatchObject([{ by: 'body', blown: -1 }]);
    expect(husk.anim).toBe('stagger');
    field.run(SPIDER.wraps - 0.2);
    expect(husk.anim).toBe('stagger');
    field.run(0.4);
    expect(husk.anim).not.toBe('stagger');
  });

  it('falls with the one who hung it, and lets go of the blades', () => {
    const { field, spider, web } = thrown('pierce');
    field.until(() => web.held.length === 1);
    spider.hp = 1;
    field.sim.debug.grantBlade('pierce', 2);
    Object.assign(field.state.player, { x: spider.x, z: spider.z - 1.3, facing: 0 });
    const events = field.tap({ slash: true });
    events.push(...field.until(() => web.torn >= 0, 1));
    expect(only(events, 'kill')).toHaveLength(1);
    expect(only(events, 'webTorn')).toMatchObject([{ by: 'widow', freed: 1 }]);
    field.run(SPIDER.web.sinks + 2 * TICK);
    expect(field.state.webs).toHaveLength(0);
  });

  it('comes down by itself in the end', () => {
    const { field, web } = scene({ gap: 6 });
    const events = field.run(lasts + SPIDER.web.sinks);
    expect(only(events, 'webTorn')).toMatchObject([{ by: 'age', freed: 0 }]);
    expect(field.state.webs).not.toContain(web);
  });

  it('is measured from its middle to the left of the heading she had', () => {
    const foot = footOf({ x: 1, z: 2, heading: Math.PI / 2 }, half);
    expect(foot.x).toBeCloseTo(1);
    expect(foot.z).toBeCloseTo(2 - half);
  });

  it('is gone when a new run begins', () => {
    const { field } = thrown('pierce');
    field.until(() => field.state.blades.some(({ phase }) => phase === 'snared'));
    field.state.player.webbed = 1;
    field.sim.startRun({ seed: 2, biome: 'autumn' });
    expect(field.state.webs).toHaveLength(0);
    expect(field.state.player.webbed).toBe(0);
    expect(field.state.blades.every(({ phase }) => phase !== 'snared')).toBe(true);
  });
});

it('keeps every rule in a fight against three of them', () => {
  for (const seed of [3, 4, 5]) {
    const field = new Field({ seed });
    const bot = new Bot(seed);
    field.sim.debug.setInvulnerable(true);
    for (const [archetype, tier] of [['slash', 2], ['pierce', 3], ['pierce', 2], ['crush', 2]] as const) field.sim.debug.grantBlade(archetype, tier);
    const seen = new Set<string>();
    for (let i = 0; i < 40 / TICK; i++) {
      if (i % 600 === 0) for (const x of [-5, 0, 5]) field.enemy('spider', x, -5);
      for (const event of field.tap(bot.decide(field.state))) seen.add(event.type);
      expect(findViolation(field.state)).toBeNull();
    }
    for (const type of ['webSpun', 'webTorn'] as const) expect([...seen]).toContain(type);
  }
});
