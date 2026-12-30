import { describe, expect, it } from 'vitest';
import { devour } from '../src/game/arsenal';
import { BLESSING_ORDER, CRESCENT, GIFTS, INTERMISSION, LANTERNS, MAX_BLESSING, OFFER, PLAYER, SOUL, STILL, VOLLEY } from '../src/game/config';
import type { BlessingId, GameEvent } from '../src/game/types';
import { strikePlayer } from '../src/game/vitals';
import type { World } from '../src/game/world';
import { Field, only } from './field';

const worldOf = (field: Field) => ({ state: field.state, events: [] as GameEvent[], arsenal: { surplus: 0, manifestLeft: 0 }, lastId: 9000 }) as unknown as World;

/** A quiet pond with three open lotuses. */
function offered(x = 0, z = 0): Field {
  const field = new Field();
  Object.assign(field.state.player, { x, z, px: x, pz: z });
  field.sim.debug.offer();
  return field;
}

function lotusesOf(field: Field) {
  const { offer } = field.state;
  if (!offer) expect.fail('no lotus is open');
  return offer.lotuses;
}

const blessed = (...ids: BlessingId[]) => {
  const field = new Field();
  for (const id of ids) field.sim.debug.bless(id);
  field.sim.drainEvents();
  return field;
};

describe('three lotuses', () => {
  it('open before the second and the fourth wave and before every later zone', () => {
    const field = new Field({ waves: true });
    const { state, sim } = field;
    sim.debug.setInvulnerable(true);
    const seen: number[] = [];
    for (let i = 0; i < 60 * 400 && state.wave.number < 11; i++) {
      for (const enemy of state.enemies) if (enemy.anim !== 'death') enemy.hp = Math.min(enemy.hp, 0.5);
      if (state.offer) field.enter();
      if (only(field.tap({ volley: true }), 'offer').length > 0) seen.push(state.wave.number);
    }
    expect(seen).toEqual([2, 4, 6, 7, 9, 11]);
  });

  it('hold three different gifts, within reach and never under his feet or a lantern', () => {
    for (let i = 0; i < 40; i++) {
      const angle = i * 2.4;
      const distance = (i / 40) * 14.5;
      const field = offered(Math.sin(angle) * distance, Math.cos(angle) * distance);
      const { player } = field.state;
      const lotuses = lotusesOf(field);
      expect(new Set(lotuses.map((lotus) => lotus.blessing)).size).toBe(3);
      expect(lotuses.map(({ x }) => x)).toEqual(lotuses.map(({ x }) => x).sort((a, b) => a - b));
      for (const { x, z, level } of lotuses) {
        expect(level).toBe(1);
        expect(Math.hypot(x - player.x, z - player.z)).toBeGreaterThan(OFFER.radius + PLAYER.radius);
        for (const lantern of LANTERNS) expect(Math.hypot(x - lantern.x, z - lantern.z)).toBeGreaterThan(lantern.radius + OFFER.radius);
        for (const other of lotuses) if (other.x !== x) expect(Math.hypot(x - other.x, z - other.z)).toBeGreaterThan(OFFER.radius * 2);
      }
    }
  });

  it('give what they hold to someone who stands in them, and only then', () => {
    const field = offered();
    const [, middle] = lotusesOf(field);
    field.enter(1);
    expect(only(field.run(OFFER.opens - 0.1), 'blessing')).toHaveLength(0);
    const events = field.until(() => field.state.offer === null, 1);
    expect(only(events, 'blessing')).toMatchObject([{ blessing: middle.blessing, level: 1 }]);
    expect(field.state.blessings[middle.blessing]).toBe(1);
    expect(Object.values(field.state.blessings).reduce((sum, level) => sum + level)).toBe(1);
    expect(field.state.wave.timer).toBeCloseTo(OFFER.after, 1);
  });

  it('let him run through without taking it for a choice', () => {
    // From several places, because where his steps fall decides how many ticks he is inside.
    for (const back of [0, 0.02, 0.04, 0.06, 0.08]) {
      const field = offered();
      field.run(OFFER.opens);
      const [, middle] = lotusesOf(field);
      field.state.player.z += back;
      const events = field.run(1.1, { moveZ: -1 });
      expect(field.state.player.z).toBeLessThan(middle.z - OFFER.radius);
      expect(only(events, 'blessing')).toHaveLength(0);
      expect(middle.held).toBe(0);
    }
  });

  it('hold the next wave back, but not for ever', () => {
    const field = offered();
    field.run(OFFER.closes - 0.5);
    expect(field.state.offer).not.toBeNull();
    expect(field.state.wave.phase).toBe('intermission');
    field.run(0.6);
    expect(field.state.offer).toBeNull();
    expect(field.state.wave.timer).toBeCloseTo(INTERMISSION, 0);
    field.run(INTERMISSION + 0.1);
    expect(field.state.wave.phase).toBe('fighting');
  });

  it('offer the next level of a gift he has, and nothing he has in full', () => {
    const full = BLESSING_ORDER.filter((id) => id !== 'swords' && id !== 'bones').flatMap((id) => Array<BlessingId>(MAX_BLESSING).fill(id));
    const field = blessed(...full, 'swords');
    field.sim.debug.offer();
    expect(lotusesOf(field).map(({ blessing, level }) => `${blessing}${level}`).sort()).toEqual(['bones1', 'swords2']);
    for (let i = 0; i < 4; i++) for (const id of BLESSING_ORDER) field.sim.debug.bless(id);
    expect(BLESSING_ORDER.map((id) => field.state.blessings[id])).toEqual(BLESSING_ORDER.map(() => MAX_BLESSING));
    field.sim.debug.offer();
    expect(field.state.offer).toBeNull();
  });

  it('are forgotten with the run', () => {
    const field = blessed(...BLESSING_ORDER);
    field.sim.debug.offer();
    field.sim.startRun({ seed: 3 });
    const { state } = field;
    expect(state.offer).toBeNull();
    expect(Object.values(state.blessings).every((level) => level === 0)).toBe(true);
    expect(state.player).toMatchObject({ maxHp: PLAYER.maxHp, dashCooldown: PLAYER.dashCooldown });
    expect(state.volley.cooldown).toBe(VOLLEY.cooldown);
  });

  it('close when he falls', () => {
    const field = offered();
    field.state.player.hp = 1;
    strikePlayer(worldOf(field), 'husk', 10, 1, 0);
    field.run(0.1);
    expect(field.state).toMatchObject({ phase: 'dead', offer: null });
  });
});

describe('the gifts', () => {
  it('gale: the dash cuts each enemy in its way once, and is ready sooner', () => {
    const plain = new Field();
    const field = blessed('gale');
    for (const run of [plain, field]) {
      run.sheathe();
      run.dummy('husk', 0.3, 2.5);
      run.dummy('husk', -0.5, 4);
      run.dummy('husk', 5, 2.5);
    }
    expect(only(plain.run(0.4, { dash: true, moveZ: 1 }), 'hit')).toHaveLength(0);
    const hits = only(field.run(0.4, { dash: true, moveZ: 1 }), 'hit');
    expect(hits.map((hit) => hit.source)).toEqual(['gale', 'gale']);
    expect(new Set(hits.map((hit) => hit.enemyId)).size).toBe(2);
    expect(hits[0].damage).toBe(Math.round(GIFTS.gale.damage * field.state.player.damageMul));
    expect(field.state.player.dashCooldown).toBeCloseTo(PLAYER.dashCooldown * (1 - GIFTS.gale.haste));
  });

  it('thunder: a critical cut leaps on to one enemy per level, out of reach of the katana', () => {
    for (const level of [1, 2, 3]) {
      const field = blessed(...Array<BlessingId>(level).fill('thunder'));
      field.dummy('brute', 0, 2);
      for (const z of [5.5, 8, 10.5, 13]) field.dummy('husk', 0, z);
      // In still water every cut is a critical one.
      field.state.still.left = 1.5;
      const events = field.until(() => field.sim.state.enemies[0].hp < 1e6, 2);
      const leaps = only(events, 'thunder');
      expect(leaps.map(({ z }) => Math.round(z * 2) / 2)).toEqual([5.5, 8, 10.5].slice(0, level));
      expect(only(events, 'hit').filter((hit) => hit.source === 'thunder')).toHaveLength(level);
    }
  });

  it('thunder: stays away without a critical cut', () => {
    const field = blessed('thunder');
    field.dummy('brute', 0, 2);
    field.dummy('husk', 0, 5.5);
    const events = field.run(20);
    const crits = only(events, 'hit').filter((hit) => hit.crit).length;
    expect(crits).toBeGreaterThan(0);
    expect(only(events, 'thunder')).toHaveLength(crits);
  });

  it('moons: two lesser crescents fly beside the great one', () => {
    const field = blessed('moons');
    field.state.soul.edge = CRESCENT.souls;
    field.sheathe();
    const events = field.until(() => field.state.crescents.length > 0, 4, { slash: true });
    expect(only(events, 'crescent')).toHaveLength(1);
    const [great, ...lesser] = field.state.crescents;
    expect(lesser).toHaveLength(2);
    for (const { damage } of lesser) expect(damage).toBeCloseTo(great.damage * GIFTS.moons.first);
    expect(lesser[0].dirX * great.dirX + lesser[0].dirZ * great.dirZ).toBeCloseTo(Math.cos(GIFTS.moons.angle));
  });

  it('mirror: the pond stays still longer and is ready again sooner', () => {
    const field = blessed('mirror', 'mirror');
    const w = worldOf(field);
    field.tap({ dash: true });
    strikePlayer(w, 'husk', 10, 0, 1);
    expect(field.state.still.left).toBeCloseTo(STILL.lasts + 2 * GIFTS.mirror.lasts);
    expect(field.state.still.restLeft).toBeCloseTo(STILL.rest - 2 * GIFTS.mirror.rest);
    expect(only(w.events, 'still')).toMatchObject([{ duration: field.state.still.left }]);
  });

  it('ember: souls stir more fervor, and it lasts longer', () => {
    const [plain, field] = [new Field(), blessed('ember')];
    for (const { state } of [plain, field]) state.soul.fervor = 0;
    for (const run of [plain, field]) devour(worldOf(run), 0, 1, 0, 10);
    expect(field.state.soul.fervor / plain.state.soul.fervor).toBeCloseTo(1 + GIFTS.ember.gain);
    for (const run of [plain, field]) {
      run.state.soul.fervor = 1;
      run.run(2);
    }
    expect(field.state.soul.fervor).toBeGreaterThan(plain.state.soul.fervor);
  });

  it('lotus: souls heal more', () => {
    const field = blessed('lotus');
    field.state.player.hp = 50;
    devour(worldOf(field), 0, 1, 0, 10);
    expect(field.state.player.hp).toBeCloseTo(50 + 10 * (SOUL.healPerSoul + GIFTS.lotus.heal));
  });

  it('swords: volleys are ready sooner and cut deeper', () => {
    const volley = (field: Field) => {
      field.arm(['pierce', 2]);
      field.sheathe();
      field.dummy('brute', 0, 5);
      const events = field.run(6, { volley: true });
      return { hits: only(events, 'hit'), launches: only(events, 'volleyLaunch').length };
    };
    const [plain, gifted] = [volley(new Field()), volley(blessed('swords', 'swords', 'swords'))];
    expect(gifted.hits[0].damage / plain.hits[0].damage).toBeCloseTo(1 + 3 * GIFTS.swords.damage, 1);
    expect(gifted.launches).toBeGreaterThan(plain.launches);
  });

  it('bones: more health, and every blow hurts less', () => {
    const field = blessed('bones', 'bones');
    const { player } = field.state;
    expect(player).toMatchObject({ maxHp: PLAYER.maxHp + 2 * GIFTS.bones.hp, hp: PLAYER.maxHp + 2 * GIFTS.bones.hp });
    strikePlayer(worldOf(field), 'husk', 50, 1, 0);
    expect(player.maxHp - player.hp).toBe(Math.round(50 * (1 - 2 * GIFTS.bones.armour)));
  });
});
