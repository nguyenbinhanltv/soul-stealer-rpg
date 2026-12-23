import { describe, expect, it } from 'vitest';
import { AEGIS, ELITE, ENEMIES, SHADE, STILL, VOLATILE } from '../src/game/config';
import type { GameEvent } from '../src/game/types';
import type { Enemy } from '../src/game/world';
import { Field, only } from './field';

const distance = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

function quiet(): Field {
  const field = new Field();
  field.sheathe();
  return field;
}

/** Lets the ronin cut whoever stands in front of him once, and returns what that did. */
function cut(field: Field): GameEvent[] {
  return [...field.tap({ slash: true }), ...field.run(0.5)];
}

/** Brings an enemy down at once. */
function fell(field: Field, enemy: Enemy): GameEvent[] {
  enemy.hp = 0.5;
  field.sim.debug.setInvulnerable(true);
  const events = field.until(() => enemy.anim === 'death', 4, { slash: true });
  field.sim.debug.setInvulnerable(false);
  return events;
}

describe('aegis', () => {
  it('shields the lesser enemies around it, but neither itself nor other elites', () => {
    const field = quiet();
    const aegis = field.dummy('brute', 0, 5);
    aegis.trait = 'aegis';
    const near = field.dummy('husk', 0, 1.6);
    const far = field.dummy('husk', 0, 5 + AEGIS.reach + 1.5);
    const shade = field.dummy('husk', 3, 5);
    shade.trait = 'shade';
    shade.slipRest = 1e6;
    field.run(0.1);
    expect([near, far, shade, aegis].map((enemy) => enemy.wardedBy)).toEqual([aegis.id, 0, 0, 0]);

    const [warded] = only(cut(field), 'hit');
    expect(warded).toMatchObject({ enemyId: near.id, warded: true });
    aegis.trait = null;
    field.run(0.1);
    const [open] = only(cut(field), 'hit');
    expect(open.warded).toBe(false);
    expect(warded.damage / open.damage).toBeCloseTo(AEGIS.through, 1);
  });

  it('leaves whoever stood behind it reeling when it falls', () => {
    const field = quiet();
    const aegis = field.enemy('husk', 0, 1.5, 'aegis');
    const guarded = field.dummy('husk', 2.5, 3.5);
    const stranger = field.dummy('husk', 0, -9);
    field.run(0.05);
    expect(guarded.wardedBy).toBe(aegis.id);
    const events = [...fell(field, aegis), ...field.run(0.1)];
    expect(only(events, 'wardBreak')).toHaveLength(1);
    expect(guarded).toMatchObject({ wardedBy: 0, anim: 'stagger' });
    expect(stranger.anim).not.toBe('stagger');
    expect(only(field.run(2), 'wardBreak')).toHaveLength(0);
  });
});

describe('volatile', () => {
  /** A core two metres in front of the ronin. */
  function withCore(): Field {
    const field = quiet();
    fell(field, field.enemy('husk', 0, 1.8, 'volatile'));
    field.until(() => field.state.cores.length === 1, 0.1);
    return field;
  }

  it('leaves a core inside a painted warning, and it bursts when the warning runs out', () => {
    const field = withCore();
    const [core] = field.state.cores;
    expect(field.state.telegraphs).toMatchObject([{ ownerId: core.id, shape: 'circle', x: core.x, z: core.z, radius: VOLATILE.radius, duration: VOLATILE.fuse }]);
    const early = field.run(VOLATILE.fuse - 0.1);
    expect(only(early, 'coreBurst')).toHaveLength(0);
    expect(only(early, 'playerHit')).toHaveLength(0);
    const events = field.run(0.2);
    expect(only(events, 'coreBurst')).toHaveLength(1);
    expect(only(events, 'playerHit')).toMatchObject([{ damage: VOLATILE.harm }]);
    expect(field.state.cores).toHaveLength(0);
    expect(field.state.telegraphs).toHaveLength(0);
  });

  it('spares nobody inside it, and nobody outside it is touched', () => {
    const field = withCore();
    const { state } = field;
    const [core] = state.cores;
    const near = field.dummy('husk', core.x + 1.5, core.z + 1.5);
    const far = field.dummy('husk', core.x, core.z + VOLATILE.radius + 1.5);
    Object.assign(state.player, { x: core.x - VOLATILE.radius - 1, z: core.z });
    const events = field.run(VOLATILE.fuse + 0.1);
    expect(only(events, 'hit')).toMatchObject([{ enemyId: near.id, damage: VOLATILE.damage, source: 'core' }]);
    expect(far.hp).toBe(far.maxHp);
    expect(only(events, 'playerHit')).toHaveLength(0);
  });

  it('sets off a second one', () => {
    const field = withCore();
    const [core] = field.state.cores;
    const other = field.enemy('husk', core.x + 1, core.z + 2, 'volatile');
    other.hp = 1;
    other.cooldown = 1e6;
    field.sim.debug.setInvulnerable(true);
    const events = field.run(2 * VOLATILE.fuse + 0.4);
    expect(only(events, 'coreBurst')).toHaveLength(2);
  });

  it('burns more slowly while the pond is still', () => {
    const field = withCore();
    field.state.still.left = STILL.lasts;
    field.run(VOLATILE.fuse);
    expect(field.state.cores[0].time).toBeLessThan(VOLATILE.fuse * 0.6);
  });
});

describe('shade', () => {
  it('goes up in smoke and stands behind the ronin a moment later', () => {
    const field = quiet();
    const { player } = field.state;
    const shade = field.enemy('husk', 0, 8, 'shade');
    shade.slipRest = 0;
    const [slip] = only(field.tap(), 'slip');
    expect(slip).toMatchObject({ enemyId: shade.id, fromX: shade.x, duration: SHADE.duration });
    // Behind his back, within arm's reach of it, and exactly where the sign was.
    expect((slip.x - player.x) * Math.sin(player.facing) + (slip.z - player.z) * Math.cos(player.facing)).toBeLessThan(0);
    expect(distance(slip, player)).toBeCloseTo(SHADE.behind + ENEMIES.husk.radius * ELITE.size, 1);
    field.run(SHADE.duration * 0.3);
    expect(shade.z).toBeCloseTo(8, 0);
    field.run(SHADE.duration * 0.6);
    expect(shade).toMatchObject({ anim: 'slip', x: slip.x, z: slip.z });
    field.run(SHADE.duration * 0.2);
    expect(shade.anim).not.toBe('slip');
  });

  it('cannot be touched as smoke, and warns before it strikes like any other', () => {
    const field = quiet();
    const shade = field.enemy('husk', 0, 5, 'shade');
    shade.slipRest = 0;
    field.tap();
    expect(shade.anim).toBe('slip');
    expect(only(field.run(SHADE.duration - 0.05, { slash: true }), 'hit')).toHaveLength(0);
    const events = field.until(() => shade.anim === 'attack');
    expect(only(events, 'enemyWindup')).toMatchObject([{ enemyId: shade.id, attack: 'claw' }]);
  });

  it('rests before it slips away again', () => {
    const field = quiet();
    const shade = field.dummy('husk', 0, 6);
    shade.trait = 'shade';
    shade.slipRest = 0;
    field.sim.debug.setInvulnerable(true);
    // Out of its reach again each time, so that nothing but the rest holds it back.
    let slips = 0;
    for (let i = 0; i < 100; i++) {
      slips += only(field.run(0.2), 'slip').length;
      if (shade.anim !== 'slip') Object.assign(shade, { x: 0, z: 6 });
    }
    expect(slips).toBeGreaterThanOrEqual(3);
    expect(slips).toBeLessThanOrEqual(Math.ceil(20 / (SHADE.duration + SHADE.restMin)));
  });
});
