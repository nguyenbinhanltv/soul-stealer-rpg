import { describe, expect, it } from 'vitest';
import { devour } from '../src/game/arsenal';
import { bondOf, isBonded, twinOf, wakenedBy } from '../src/game/bonds';
import { BLESSING_ORDER, BOND, BOND_ORDER, BONDS, BOUND, CRESCENT, MAX_BLESSING, PLAYER, VOLLEY } from '../src/game/config';
import type { BlessingId, BondId, GameEvent } from '../src/game/types';
import { drainPlayer, healPlayer, strikePlayer } from '../src/game/vitals';
import type { World } from '../src/game/world';
import { Field, only } from './field';

const worldOf = (field: Field) => ({ state: field.state, events: [] as GameEvent[], arsenal: { surplus: 0, manifestLeft: 0 }, volley: {}, lastId: 9000 }) as unknown as World;

/** Someone who holds both gifts of a bond, just high enough. */
function bound(id: BondId): Field {
  const field = new Field();
  for (const blessing of BONDS[id].pair) for (let i = 0; i < BOND.level; i++) field.sim.debug.bless(blessing);
  field.sim.drainEvents();
  return field;
}

const noLevels = () => Object.fromEntries(BLESSING_ORDER.map((id) => [id, 0])) as Record<BlessingId, number>;

describe('song lien, the twin lotuses', () => {
  it('every gift has exactly one twin, next to it in the row', () => {
    expect(BOND_ORDER.flatMap((id) => BONDS[id].pair)).toEqual(BLESSING_ORDER);
    for (const id of BLESSING_ORDER) {
      expect(twinOf(twinOf(id))).toBe(id);
      expect(bondOf(twinOf(id))).toBe(bondOf(id));
    }
  });

  it('a bond wakes once, with the level that completes it', () => {
    for (const id of BOND_ORDER) {
      const [one, other] = BONDS[id].pair;
      const field = new Field();
      const { blessings } = field.state;
      const wake = (blessing: BlessingId) => {
        field.sim.debug.bless(blessing);
        return only(field.sim.drainEvents(), 'bond').map(({ bond }) => bond);
      };
      expect([wake(one), wake(one), wake(other)].flat()).toEqual([]);
      expect(isBonded(blessings, id)).toBe(false);
      expect(wakenedBy(blessings, other)).toBe(id);
      expect(wakenedBy(blessings, one)).toBeNull();
      expect(wake(other)).toEqual([id]);
      expect(isBonded(blessings, id)).toBe(true);
      expect([wake(one), wake(other)].flat()).toEqual([]);
      expect(BOND_ORDER.filter((each) => isBonded(blessings, each))).toEqual([id]);
    }
  });

  it('as soon as one twin is ready, the other opens every time', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const field = new Field({ seed });
      for (let i = 0; i < BOND.level; i++) field.sim.debug.bless('moons');
      field.sim.debug.offer();
      const lotuses = field.state.offer?.lotuses.map(({ blessing }) => blessing) ?? [];
      expect(lotuses).toContain('swords');
      expect(new Set(lotuses).size).toBe(3);
    }
  });

  it('without one half awake the lotuses follow no preference', () => {
    const seen = noLevels();
    for (let seed = 1; seed <= 200; seed++) {
      const field = new Field({ seed });
      field.sim.debug.offer();
      for (const { blessing } of field.state.offer?.lotuses ?? []) seen[blessing]++;
    }
    for (const id of BLESSING_ORDER) expect(Math.abs(seen[id] - 75)).toBeLessThan(30);
  });
});

describe('phong loi', () => {
  const dash = (field: Field) => {
    field.sheathe();
    field.dummy('husk', 0.3, 2);
    field.dummy('husk', -0.4, 3.4);
    field.dummy('husk', 4, 3);
    return field.run(0.4, { dash: true, moveZ: 1 });
  };

  it('a dash calls lightning down on the first it cuts, and it leaps on', () => {
    const field = bound('storm');
    const bolts = only(dash(field), 'thunder');
    expect(bolts).toHaveLength(1 + BOND.level);
    expect(bolts[0]).toMatchObject({ fromY: BOUND.storm.sky, divine: false });
    expect(bolts[0].fromX).toBe(bolts[0].x);
    for (const bolt of bolts.slice(1)) expect(bolt.fromY).toBeLessThan(2);
  });

  it('once for each dash, however many it cuts, and never without the bond', () => {
    const field = bound('storm');
    const events = dash(field);
    expect(only(events, 'hit').filter(({ source }) => source === 'gale').length).toBeGreaterThan(1);
    expect(only(events, 'thunder').filter(({ fromY }) => fromY === BOUND.storm.sky)).toHaveLength(1);
    const plain = new Field();
    for (const id of ['gale', 'gale', 'gale', 'thunder'] as const) plain.sim.debug.bless(id);
    expect(only(dash(plain), 'thunder')).toHaveLength(0);
  });
});

describe('nguyet kiem', () => {
  /** Lets a crescent go at somebody, by hand. */
  const loose = (field: Field) => {
    field.state.soul.edge = CRESCENT.souls;
    return field.until(() => field.state.crescents.length > 0, 4, { slash: true });
  };

  it('the blades set out with the crescent, though they were at rest, and owe none afterwards', () => {
    const field = bound('moonlit');
    field.arm(['slash', 2], ['pierce', 2]);
    field.sheathe();
    field.dummy('brute', 0, 4);
    const { volley, player } = field.state;
    volley.phase = 'cooldown';
    volley.cooldownLeft = volley.cooldown = 1e3;
    const events = [...loose(field), ...field.run(0.1)];
    expect(only(events, 'volleyLaunch')).toMatchObject([{ count: 2 }]);
    expect(player.action).toBe('slash');
    field.until(() => volley.phase === 'cooldown', 8);
    field.run(0.05);
    expect(volley.phase).toBe('ready');
  });

  it('those that are out already come home', () => {
    const field = bound('moonlit');
    field.arm(['pierce', 2]);
    field.sheathe();
    field.dummy('brute', 0, 4);
    const { volley } = field.state;
    field.tap({ volley: true });
    field.run(VOLLEY.aimTime + 0.6);
    expect(volley.phase).toBe('flying');
    loose(field);
    field.run(0.1);
    expect(volley.phase).toBe('recalling');
  });

  it('a volley he throws himself costs what it always did', () => {
    const field = bound('moonlit');
    field.arm(['pierce', 2]);
    field.sheathe();
    field.dummy('brute', 0, 4);
    const { volley } = field.state;
    field.tap({ volley: true });
    field.until(() => volley.phase === 'cooldown', 8);
    expect(volley.cooldownLeft).toBeGreaterThan(volley.cooldown - 0.1);
  });
});

describe('thuy hoa', () => {
  it('still water stirs fervor, which does not burn out meanwhile', () => {
    const field = bound('tide');
    const { soul, still } = field.state;
    soul.fervor = 0.2;
    field.tap({ dash: true });
    const before = soul.fervor;
    strikePlayer(worldOf(field), 'husk', 10, 0, 1);
    // A dodge is worth a little as it is.
    expect(soul.fervor - before).toBeGreaterThan(BOUND.tide.fervor);
    expect(soul.fervor - before).toBeLessThan(BOUND.tide.fervor + 0.1);
    const stirred = soul.fervor;
    field.run(1);
    expect(still.left).toBeGreaterThan(0);
    expect(soul.fervor).toBe(stirred);
    field.until(() => still.left === 0);
    field.run(0.5);
    expect(soul.fervor).toBeLessThan(stirred);
  });
});

describe('lien giap', () => {
  it('healing beyond full health becomes armour, up to a point', () => {
    const field = bound('mail');
    const { player } = field.state;
    const w = worldOf(field);
    player.hp = player.maxHp - 6;
    healPlayer(w, 10);
    expect(player).toMatchObject({ hp: player.maxHp, mail: 4 * BOUND.mail.share });
    healPlayer(w, 1e4);
    expect(player.mail).toBeCloseTo(player.maxHp * BOUND.mail.most);
    const plain = new Field();
    healPlayer(worldOf(plain), 50);
    devour(worldOf(plain), 0, 1, 0, 10);
    expect(plain.state.player.mail).toBe(0);
  });

  it('it takes a blow first, and he does not break his stride', () => {
    const field = bound('mail');
    const { player, stats } = field.state;
    const w = worldOf(field);
    healPlayer(w, 30);
    strikePlayer(w, 'husk', 10, 1, 0);
    expect(player).toMatchObject({ hp: player.maxHp, mail: 21, action: 'idle' });
    expect(player.invulnLeft).toBe(PLAYER.hurtInvuln);
    expect(only(w.events, 'mailStruck')).toEqual([{ type: 'mailStruck', kept: 9, left: 21 }]);
    expect(only(w.events, 'playerHit')).toHaveLength(0);
    expect(stats.damageTaken).toBe(0);
    player.invulnLeft = 0;
    strikePlayer(w, 'husk', 30, 1, 0);
    expect(player).toMatchObject({ hp: player.maxHp - 6, mail: 0, action: 'hurt' });
    expect(only(w.events, 'playerHit')).toMatchObject([{ damage: 6 }]);
  });

  it('it keeps cold hands off him as well', () => {
    const field = bound('mail');
    const w = worldOf(field);
    healPlayer(w, 30);
    drainPlayer(w, 'mada', 5);
    expect(field.state.player.hp).toBe(field.state.player.maxHp);
    expect(only(w.events, 'drain')).toHaveLength(0);
  });

  it('it wears off by itself, and is gone with the run', () => {
    const field = bound('mail');
    const { player } = field.state;
    healPlayer(worldOf(field), 1e4);
    const full = player.mail;
    field.run(1);
    expect(player.mail).toBeCloseTo(full - player.maxHp * BOUND.mail.wears, 3);
    field.run(BOUND.mail.most / BOUND.mail.wears);
    expect(player.mail).toBe(0);
    healPlayer(worldOf(field), 30);
    field.sim.startRun({ seed: 2 });
    expect(player.mail).toBe(0);
  });
});

it('nothing rises above the highest level', () => {
  const levels = noLevels();
  for (const id of BLESSING_ORDER) levels[id] = MAX_BLESSING;
  for (const id of BLESSING_ORDER) expect(wakenedBy(levels, id)).toBeNull();
});
