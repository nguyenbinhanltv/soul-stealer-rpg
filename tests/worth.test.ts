import { describe, expect, it } from 'vitest';
import { heldOf, worthOf, type What } from '../src/engine/worth';
import { devour } from '../src/game/arsenal';
import { strike } from '../src/game/blows';
import { CALLINGS } from '../src/game/callings';
import { damageOf } from '../src/game/combat';
import { BLESSINGS, BOND, CRESCENT, MAX_BLESSING, SLASH, SOUL } from '../src/game/config';
import { loose } from '../src/game/crescent';
import { thunderRests } from '../src/game/fist';
import { drainFervor, stir } from '../src/game/progression';
import { bears, haste } from '../src/game/seal';
import { honourDodge } from '../src/game/still';
import type { BlessingId, CallingId, GameEvent, OathId } from '../src/game/types';
import { strikePlayer } from '../src/game/vitals';
import type { World } from '../src/game/world';
import { speakers } from '../src/i18n';
import { amountIn } from '../src/ui/parts/Amounts';
import { Field, only } from './field';

const LEVELS = Array.from({ length: MAX_BLESSING }, (_, i) => i + 1);

/** A run of his in which he has so many levels of one blessing, and the rules to ask about it. */
function run(blessing: BlessingId, level: number, { calling = 'sword', vows = [], oath }: { calling?: CallingId; vows?: OathId[]; oath?: OathId } = {}) {
  const field = new Field();
  field.sim.startRun({ seed: 1, biome: 'spring', calling, vows });
  field.state.wave.timer = Number.MAX_SAFE_INTEGER;
  if (oath) field.sim.debug.swear(oath);
  const first = { ...field.state.player };
  for (let i = 0; i < level; i++) field.sim.debug.bless(blessing);
  field.tap();
  const events: GameEvent[] = [];
  const world = { state: field.state, events, arsenal: { surplus: 0, manifestLeft: 0 }, lastId: 9000, rng: { chance: () => false, range: () => 0, sign: () => 1 } } as unknown as World;
  return { field, state: field.state, first, world, events };
}
const said = (state: Parameters<typeof worthOf>[0], blessing: BlessingId, level: number) =>
  Object.fromEntries(worthOf(state, blessing, level).map(({ what, will }) => [what, will])) as Partial<Record<What, number>>;
/** What the lotus with this level has said, and the run in which he has taken it. */
const taken = (blessing: BlessingId, level: number, how?: Parameters<typeof run>[2]) => ({ ...run(blessing, level, how), said: said(run(blessing, level - 1, how).state, blessing, level) });

describe('what a lotus says of its blessing is what the rules then do', () => {
  it.each(LEVELS)('gale %i: what the dash does, and when the next one is ready', (level) => {
    const { field, state, said } = taken('gale', level);
    expect(said.dashRests).toBeCloseTo(state.player.dashCooldown, 6);
    field.dummy('brute', 0, state.player.z + 2);
    const hit = only(field.run(0.4, { dash: true, moveZ: 1 }), 'hit').find(({ source }) => source === 'gale')!;
    expect(hit.damage).toBeCloseTo(said.dash!, -0.5);
  });

  it.each(LEVELS)('thunder %i: how often a blow finds an opening', (level) => {
    const { world, state, said } = taken('thunder', level, { calling: 'fist' });
    let asked = 0;
    world.rng.chance = (chance) => ((asked = chance), false);
    strike(world, state.enemies.length ? state.enemies : [new Field().dummy('husk', 0, 2)], { power: 1, push: 0, stagger: 0, poise: 0, source: 'katana' } as Parameters<typeof strike>[2], 0, 0);
    expect(said.crit).toBeCloseTo(asked, 6);
    expect(said.crit).toBeGreaterThan(CALLINGS.fist.crit.chance);
    expect(said.leaps).toBe(level > 1 ? level : undefined);
  });

  it.each(LEVELS)('moons %i: the lesser ones against the great one', (level) => {
    const { world, state, said } = taken('moons', level);
    state.soul.edge = CRESCENT.souls;
    loose(world, 0);
    const [great, one, other] = state.crescents;
    expect([one.damage / great.damage, other.damage / great.damage]).toEqual([expect.closeTo(said.lesser!, 6), expect.closeTo(said.lesser!, 6)]);
  });

  it.each(LEVELS)('swords %i: what a blade does, and when they fly again', (level) => {
    const { world, state, said } = taken('swords', level);
    const plain = run('swords', 0);
    expect(damageOf(world, state.blades[0]) / damageOf(plain.world, plain.state.blades[0])).toBeCloseTo(1 + said.blades!, 6);
    expect(said.bladesRest).toBeCloseTo(state.volley.cooldown, 6);
  });

  it.each(LEVELS)('mirror %i: how long the water is still, and when it is again', (level) => {
    const { world, state, said } = taken('mirror', level);
    state.player.dodgeLeft = 10;
    honourDodge(world);
    expect([said.lasts, said.returns]).toEqual([expect.closeTo(state.still.left, 6), expect.closeTo(state.still.restLeft, 6)]);
  });

  it.each(LEVELS)('ember %i: how his fervor rises and fades', (level) => {
    const [plain, now] = [run('ember', 0), taken('ember', level)].map((one) => {
      const { soul } = one.state;
      soul.fervor = 0;
      stir(one.world, 1);
      const rises = soul.fervor;
      soul.fervor = 0.5;
      drainFervor(one.world);
      return { rises, fades: 0.5 - soul.fervor };
    });
    const { said } = taken('ember', level);
    expect(now.rises / plain.rises).toBeCloseTo(1 + said.rises!, 6);
    expect(now.fades / plain.fades).toBeCloseTo(1 - said.fades!, 6);
  });

  it.each([undefined, 'soulless', 'vowed'] as const)('lotus: what a soul heals, sworn %s', (sworn) => {
    for (const level of LEVELS) {
      const { world, state, said } = taken('lotus', level, sworn === 'vowed' ? { vows: ['soulless'] } : { oath: sworn });
      state.player.hp = 20;
      devour(world, 0, 0, 0, 1);
      expect(state.player.hp - 20).toBeCloseTo(said.soul!, 6);
    }
  });

  it.each([undefined, 'frail'] as const)('bones: his health, and how much less a blow hurts, vowed %s', (vow) => {
    for (const level of LEVELS) {
      const { world, state, events, said } = taken('bones', level, { vows: vow ? [vow] : [] });
      expect(said.health).toBe(state.player.maxHp);
      state.player.hp = state.player.maxHp = 1e6;
      strikePlayer(world, 'husk', 1000, 0, 1);
      expect(only(events, 'playerHit')[0].damage).toBe(Math.round(1000 * (1 - said.bears!)));
    }
  });

  it.each(LEVELS)('twinforce %i: when Thốn Lôi is ready again', (level) => {
    const { world, said } = taken('twinforce', level, { calling: 'fist' });
    // The first level does something else, and the words say so.
    if (level === 1) expect(said).toEqual({});
    else expect(said.rumbles).toBeCloseTo(thunderRests(world), 6);
  });

  it.each(LEVELS)('eye %i: how much faster she is inside her circle, and how much less a blow hurts', (level) => {
    const { world, state, said } = taken('eye', level, { calling: 'seal' });
    Object.assign(state.seal!, { circle: { x: state.player.x, z: state.player.z, radius: 4 } });
    expect([said.inside, said.bears]).toEqual([expect.closeTo(haste(world) - 1, 6), expect.closeTo(1 - bears(world), 6)]);
  });
});

describe('the numbers over a lotus', () => {
  const ALL = Object.keys(BLESSINGS) as BlessingId[];
  const owner = (id: BlessingId) => (Object.keys(CALLINGS) as CallingId[]).find((calling) => CALLINGS[calling].gifts.includes(id))!;

  it('go on from what he has, and every further level has some', () => {
    for (const id of ALL)
      for (const level of LEVELS) {
        const { state } = run(id, level - 1, { calling: owner(id) }), worth = worthOf(state, id, level);
        if (level > 1) expect(worth, `${id} ${level}`).not.toEqual([]);
        for (const { what, was, will } of worth) {
          expect(will, `${id} ${level} ${what}`).not.toBe(was);
          const held = heldOf(state, id).find((one) => one.what === what);
          if (level > 1 && held) expect(held.will).toBe(was);
        }
      }
    expect(BOND.level).toBeLessThanOrEqual(MAX_BLESSING);
  });

  it('do not change with his fervor, which comes and goes', () => {
    const { state, field } = run('gale', 1), before = worthOf(state, 'gale', 2)[0];
    state.soul.fervor = 1;
    field.tap();
    expect(state.player.damageMul).toBeGreaterThan(1 + SOUL.damage * 0.9);
    expect(worthOf(state, 'gale', 2)[0].will).toBeCloseTo(before.will, -0.5);
    expect(SLASH.critChance).toBe(CALLINGS.sword.crit.chance);
  });

  it('are written the way the language writes them', () => {
    const { state } = run('gale', 1), write = (id: BlessingId, level: number) => worthOf(state, id, level).map((one) => [amountIn(speakers.en, one), amountIn(speakers.vi, one)]);
    expect(write('gale', 2)).toEqual([
      ['Dash deals 60 → 120', 'Lướt gây 60 → 120'],
      ['Ready in 0.75 → 0.65 s', 'Hồi 0,75 → 0,65 giây'],
    ]);
    expect(write('bones', 1)).toEqual([
      ['Health 120 → 140', 'HP 120 → 140'],
      ['Hurts 5% less', 'Bớt đau 5%'],
    ]);
  });
});
