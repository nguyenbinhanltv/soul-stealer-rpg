import { describe, expect, it } from 'vitest';
import { ARENA, LANTERNS, RUSH, TICK } from '../src/game/config';
import { strikeEnemy } from '../src/game/combat';
import type { Enemy, World } from '../src/game/world';
import { Field, only } from './field';

const worldOf = ({ state }: Field) => ({ state, lastId: 9000, events: [], director: {} }) as unknown as World;

const blow = (stagger: number) => ({ damage: 10, dirX: 0, dirZ: 1, push: 3, stagger, poise: 0, crit: false, source: 'slash' as const });

/** An umbrella that has just begun to open, with the ronin in front of it. */
function opening(options: { x?: number; z?: number } = {}): { field: Field; kasa: Enemy } {
  const field = new Field();
  field.sheathe();
  const kasa = field.enemy('kasa', options.x ?? 0, options.z ?? 5);
  field.until(() => kasa.anim === 'windup');
  return { field, kasa };
}

describe('the rush of an umbrella', () => {
  it('goes down the painted strip, which vanishes under it, and strikes once', () => {
    const { field, kasa } = opening();
    const { telegraphs, player } = field.state;
    const [strip] = telegraphs;
    expect(strip).toMatchObject({ shape: 'line', width: RUSH.width, ownerId: kasa.id });
    field.until(() => kasa.anim === 'attack');
    expect(player.hp).toBe(player.maxHp);
    const end = { x: strip.x + Math.sin(strip.facing) * strip.radius, z: strip.z + Math.cos(strip.facing) * strip.radius };
    let length = strip.radius;
    const events = field.until(() => {
      if (kasa.anim === 'attack') {
        expect(strip.radius).toBeLessThanOrEqual(length);
        length = strip.radius;
        // However short it gets, it still ends in the same place.
        expect(strip.x + Math.sin(strip.facing) * strip.radius).toBeCloseTo(end.x, 6);
        expect(strip.z + Math.cos(strip.facing) * strip.radius).toBeCloseTo(end.z, 6);
      }
      return kasa.anim === 'recover';
    });
    expect(telegraphs).toHaveLength(0);
    expect(only(events, 'playerHit')).toHaveLength(1);
    expect(only(events, 'crash')).toHaveLength(0);
    expect(kasa.animDuration).toBe(RUSH.reel);
    expect(Math.hypot(kasa.x - end.x, kasa.z - end.z)).toBeCloseTo(RUSH.width / 2, 1);
  });

  it('spares whoever steps aside, and counts a dash through it as one dodge', () => {
    const aside = opening();
    aside.field.run(aside.kasa.animDuration * 0.62);
    const seen = aside.field.until(() => aside.kasa.anim === 'recover', 4, { moveX: 1 });
    expect(only(seen, 'enemyAttack')).toHaveLength(1);
    expect(only(seen, 'playerHit')).toHaveLength(0);

    const through = opening();
    const { player } = through.field.state;
    through.field.until(() => through.kasa.anim === 'attack' && Math.hypot(through.kasa.x - player.x, through.kasa.z - player.z) < 2.4);
    const events = [...through.field.tap({ dash: true, moveZ: 1 }), ...through.field.until(() => through.kasa.anim === 'recover')];
    expect(only(events, 'dodge')).toHaveLength(1);
    expect(only(events, 'playerHit')).toHaveLength(0);
  });

  it('ends at a stone lantern, which leaves it reeling for longer', () => {
    const [lantern] = LANTERNS;
    const away = Math.hypot(lantern.x, lantern.z);
    const [nx, nz] = [lantern.x / away, lantern.z / away];
    const field = new Field();
    field.sheathe();
    // It takes aim at him beside the lantern, and he steps behind it.
    Object.assign(field.state.player, { x: nx * (away + 2) + nz * 2.5, z: nz * (away + 2) - nx * 2.5 });
    const kasa = field.enemy('kasa', nx * (away - 4), nz * (away - 4));
    field.until(() => kasa.anim === 'windup');
    Object.assign(field.state.player, { x: nx * (away + 2), z: nz * (away + 2), vx: 0, vz: 0 });
    const events = field.until(() => kasa.anim === 'recover');
    expect(only(events, 'crash')).toMatchObject([{ enemyId: kasa.id }]);
    expect(only(events, 'playerHit')).toHaveLength(0);
    expect(kasa.animDuration).toBe(RUSH.crash);
    const [{ x, z }] = only(events, 'crash');
    expect(Math.hypot(x - lantern.x, z - lantern.z)).toBeCloseTo(lantern.radius, 1);
  });

  it('is not begun against a lantern, nor carried past the rim', () => {
    for (const lantern of LANTERNS) {
      const away = Math.hypot(lantern.x, lantern.z);
      const [nx, nz] = [lantern.x / away, lantern.z / away];
      const field = new Field();
      field.sheathe();
      Object.assign(field.state.player, { x: nx * (away - 2.5), z: nz * (away - 2.5) });
      const kasa = field.enemy('kasa', nx * (away + 2.5), nz * (away + 2.5));
      kasa.speed = 0;
      field.run(2);
      expect(kasa.anim).toBe('idle');
    }
    const field = new Field();
    field.sim.debug.setInvulnerable(true);
    field.sheathe();
    Object.assign(field.state.player, { x: 0, z: ARENA.radius - 1 });
    const kasa = field.enemy('kasa', 0, ARENA.radius - 6);
    let rushes = 0;
    for (let i = 0; i < 40 / TICK; i++) {
      rushes += only(field.tap(), 'enemyAttack').length;
      expect(Math.hypot(kasa.x, kasa.z)).toBeLessThanOrEqual(ARENA.radius - kasa.radius + 1e-6);
    }
    expect(rushes).toBeGreaterThan(5);
  });

  it('cannot be stopped by a light blow, only by a heavy one', () => {
    for (const [stagger, stopped] of [[0.2, false], [0.6, true]] as const) {
      const { field, kasa } = opening();
      field.until(() => kasa.anim === 'attack');
      strikeEnemy(worldOf(field), kasa, blow(stagger));
      expect(kasa.anim).toBe(stopped ? 'stagger' : 'attack');
      expect(field.state.telegraphs).toHaveLength(stopped ? 0 : 1);
    }
  });

  it('leaves it open to blows, and no blow brings it round', () => {
    const { field, kasa } = opening();
    const standing = kasa.hp;
    strikeEnemy(worldOf(field), Object.assign(field.enemy('kasa', 8, 0), { hp: standing }), blow(0));
    const plain = standing - field.state.enemies[1].hp;
    field.until(() => kasa.anim === 'recover');
    strikeEnemy(worldOf(field), kasa, blow(0.6));
    expect(standing - kasa.hp).toBeGreaterThan(plain * 1.2);
    expect(kasa.anim).toBe('recover');
  });

  it('comes from at most two at once', () => {
    const field = new Field();
    field.sheathe();
    field.sim.debug.setInvulnerable(true);
    for (let i = 0; i < 6; i++) field.enemy('kasa', Math.sin(i) * 5, Math.cos(i) * 5);
    let most = 0;
    for (let i = 0; i < 15 / TICK; i++) {
      field.tap();
      most = Math.max(most, field.state.telegraphs.length);
    }
    expect(most).toBe(2);
  });

  it('is followed by a second one from the eleventh wave on', () => {
    for (const [wave, times] of [[1, 1], [10, 1], [11, 2], [30, 2]] as const) {
      const field = new Field();
      field.sheathe();
      field.sim.debug.setInvulnerable(true);
      field.state.wave.number = wave;
      const kasa = field.enemy('kasa', 0, 5);
      const events = field.until(() => kasa.anim === 'recover');
      expect(only(events, 'enemyWindup')).toHaveLength(times);
      expect(only(events, 'enemyAttack')).toHaveLength(times);
    }
  });
});

describe('a shade', () => {
  it('does not slip away in the middle of an attack', () => {
    const field = new Field();
    field.sheathe();
    const shade = field.enemy('kasa', 0, 5, 'shade');
    shade.slipRest = 0.4;
    field.until(() => shade.anim === 'windup');
    expect(shade.slipRest).toBeGreaterThan(0);
    field.until(() => shade.slipRest === 0);
    expect(shade.anim).toBe('windup');
    field.until(() => shade.anim === 'recover');
    field.until(() => shade.anim === 'slip');
    expect(field.state.telegraphs).toHaveLength(0);
  });
});
