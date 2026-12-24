import { describe, expect, it } from 'vitest';
import { DIPPER, IAIDO, INTENT, SLASH, TICK } from '../src/game/config';
import { fireBolt } from '../src/game/hazards';
import type { Projectile, World } from '../src/game/world';
import { Field, only } from './field';

const SPEED = 6;

/** A bolt that comes straight at him from the front, this many seconds away. */
function shoot(field: Field, owner: { id: number }, seconds: number, { kind = 'wisp', angle = 0 }: { kind?: Projectile['kind']; angle?: number } = {}): Projectile {
  const { player, projectiles } = field.state;
  const reach = SPEED * seconds;
  fireBolt({ state: field.state, lastId: 9e5 + projectiles.length } as World, owner, kind, player.x + Math.sin(angle) * reach, 1.15, player.z + Math.cos(angle) * reach, angle + Math.PI, SPEED, 0.28, 9);
  return projectiles[projectiles.length - 1];
}

/** His sword is in his hand, he looks along +Z, and a wisp hangs there out of reach. */
function facing(kind: 'wisp' | 'husk' | 'brute' | 'warden' = 'wisp') {
  const field = new Field();
  const { player } = field.state;
  player.facing = 0;
  const foe = field.dummy(kind, 0, 7);
  return { field, player, foe };
}

describe('turning fire back', () => {
  it('sends a bolt back to whoever spat it when he slashes as it comes', () => {
    const { field, player, foe } = facing();
    shoot(field, foe, 0.35);
    const events = [...field.tap({ slash: true }), ...field.run(0.2)];
    expect(only(events, 'boltTurned')).toMatchObject([{ count: 1 }]);
    expect(field.state.projectiles).toHaveLength(0);
    expect(field.state.returned).toMatchObject([{ preyId: foe.id }]);
    const later = field.run(0.6);
    expect(only(later, 'hit')).toMatchObject([{ enemyId: foe.id, source: 'turned', crit: true }]);
    expect(only(later, 'returnEnd')).toMatchObject([{ hit: true }]);
    expect(player.hp).toBe(player.maxHp);
  });

  it('puts out a wisp in its own fire, and half of an elite one', () => {
    for (const trait of [undefined, 'volatile'] as const) {
      const { field, foe } = facing();
      foe.trait = trait ?? null;
      shoot(field, foe, 0.35);
      field.tap({ slash: true });
      field.run(1);
      expect(foe.hp).toBe(trait ? foe.maxHp * (1 - DIPPER.snuffs.elite) : 0);
    }
  });

  it('comes too late, or does without it', () => {
    const { field, player, foe } = facing();
    shoot(field, foe, 0.35);
    expect(only(field.run(0.6), 'boltTurned')).toHaveLength(0);
    expect(player.hp).toBeLessThan(player.maxHp);
  });

  it('turns to the bolt that arrives first, whoever stands beside him', () => {
    const { field, player, foe } = facing('husk');
    foe.z = 2;
    shoot(field, foe, 0.3, { angle: Math.PI });
    field.tap({ slash: true });
    expect(Math.abs(player.slashFacing)).toBeCloseTo(Math.PI, 5);
    expect(only(field.run(0.2), 'boltTurned')).toHaveLength(1);
  });

  it('is not done by the sword in his hand alone, but by the one in its scabbard', () => {
    const { field, player, foe } = facing();
    field.run(IAIDO.settles + IAIDO.sheathes + 0.1);
    expect(player.home).toBe(true);
    shoot(field, foe, 1);
    const events = field.run(1.2);
    expect(only(events, 'slash')).toMatchObject([{ drawn: true }]);
    expect(only(events, 'boltTurned')).toHaveLength(1);
    expect(player.hp).toBe(player.maxHp);
  });

  it('lets fire that passes him by pass', () => {
    const { field, player, foe } = facing();
    field.run(IAIDO.settles + IAIDO.sheathes + 0.1);
    shoot(field, foe, 1).x += 2.6;
    expect(only(field.run(1.5), 'slash')).toHaveLength(0);
    expect(player.home).toBe(true);
  });

  it('only turns what is in front of the blade', () => {
    const { field, foe } = facing();
    shoot(field, foe, 0.3);
    shoot(field, foe, 0.34, { angle: Math.PI });
    const events = [...field.tap({ slash: true }), ...field.run(0.2)];
    expect(only(events, 'boltTurned')).toMatchObject([{ count: 1 }]);
    expect(field.state.projectiles).toHaveLength(1);
  });

  it('strikes whoever is in the way, and whoever is left when its owner is gone', () => {
    const { field, foe } = facing('husk');
    shoot(field, { id: 0 }, 0.35);
    field.tap({ slash: true });
    const events = field.run(1);
    expect(only(events, 'hit')).toMatchObject([{ enemyId: foe.id }]);
    expect(foe.maxHp - foe.hp).toBe(Math.round(SLASH.damage * SLASH.critMul * DIPPER.damage.wisp * field.state.player.damageMul));
    expect(foe.anim).toBe('stagger');
  });

  it('shakes the balance of the warden who fills the pond with fire', () => {
    const { field, foe } = facing('warden');
    shoot(field, foe, 0.35, { kind: 'lantern' });
    field.tap({ slash: true });
    expect(only(field.run(1), 'hit')).toMatchObject([{ enemyId: foe.id, source: 'turned' }]);
  });

  it('flies on his time, not on that of his enemies', () => {
    const { field, foe } = facing();
    shoot(field, foe, 0.35);
    field.tap({ slash: true });
    field.until(() => field.state.returned.length > 0);
    field.state.still.left = 1;
    const [bolt] = field.state.returned;
    const from = bolt.z;
    field.run(TICK * 6);
    expect(bolt.z - from).toBeCloseTo(DIPPER.speed * TICK * 6, 3);
  });

  it('adds to his sword intent, once for each cut', () => {
    const { field, foe } = facing();
    shoot(field, foe, 0.3);
    shoot(field, foe, 0.33);
    field.tap({ slash: true });
    const events = field.run(0.2);
    expect(only(events, 'boltTurned')).toMatchObject([{ count: 2 }]);
    expect(field.state.intent.charge).toBeCloseTo(INTENT.gains.turned, 5);
  });

  it('may be asked for with auto-slash on, and a press swings even at nothing', () => {
    const field = new Field();
    expect(field.state.player.autoSlash).toBe(true);
    expect(only(field.tap({ slash: true }), 'slash')).toHaveLength(1);
    // Holding the key is not asking again.
    expect(only(field.run(2, { slash: true }), 'slash')).toHaveLength(0);
  });

  it('is what a wisp gets for aiming: one of its two bolts always comes straight at him', () => {
    const field = new Field();
    field.state.wave.number = 8;
    const wisp = field.enemy('wisp', 0, 7);
    field.sheathe();
    for (let shot = 0; shot < 6; shot++) {
      field.until(() => field.state.projectiles.length > 0, 20);
      const { player, projectiles } = field.state;
      const off = projectiles.map((bolt) => Math.abs((player.x - bolt.x) * bolt.vz - (player.z - bolt.z) * bolt.vx) / Math.hypot(bolt.vx, bolt.vz));
      expect(projectiles).toHaveLength(2);
      expect(Math.min(...off)).toBeLessThan(0.5);
      projectiles.length = 0;
      wisp.cooldown = 0;
      player.hp = player.maxHp;
    }
  });
});
