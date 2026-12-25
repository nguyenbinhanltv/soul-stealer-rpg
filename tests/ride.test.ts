import { describe, expect, it } from 'vitest';
import { ARENA, PLAYER, RIDE, SLASH, TICK, VOLLEY } from '../src/game/config';
import { fireBolt, sendShockwave } from '../src/game/hazards';
import { seizePlayer, strikePlayer } from '../src/game/vitals';
import type { PlayerInput } from '../src/game/types';
import type { World } from '../src/game/world';
import { Field, only } from './field';

const HOLD: Partial<PlayerInput> = { dashHeld: true, moveZ: 1 };
const world = (field: Field) => ({ state: field.state, events: [] }) as unknown as World;

/** He dashes ahead from (0, z) and does not let go. */
function mounted(z = -10, armed = true) {
  const field = new Field();
  field.sheathe();
  if (armed) field.arm(['slash', 3], ['crush', 1]);
  const { player } = field.state;
  Object.assign(player, { x: 0, z, vx: 0, vz: 0, facing: 0 });
  field.run(0.6);
  const events = field.tap({ ...HOLD, dash: true });
  events.push(...field.run(PLAYER.dashDuration + TICK * 2, HOLD));
  return { field, player, events };
}

describe('riding a blade', () => {
  it('begins when he holds on to a dash, on the best blade at his side', () => {
    const { field, player, events } = mounted();
    const best = field.state.blades.find(({ tier }) => tier === 3)!;
    expect(only(events, 'rideStart')).toMatchObject([{ bladeId: best.id, archetype: 'slash', dirX: 0, dirZ: 1 }]);
    expect(player.action).toBe('ride');
    expect(best.phase).toBe('ride');
    field.run(0.3, HOLD);
    // Flat beneath him, point ahead.
    expect(best.y).toBeCloseTo(RIDE.height, 1);
    expect(best.dz).toBeGreaterThan(0.98);
    expect(player.z - best.z).toBeCloseTo(RIDE.length * RIDE.stands, 1);
    expect(player.x - best.x).toBeCloseTo(0, 1);
  });

  it('is nothing that happens to somebody who only dashes, or who has no blade at his side', () => {
    const { field, player } = mounted(-10, false);
    expect(player.action).toBe('ride');
    field.state.blades.length = 0;
    field.run(3);
    expect(only(field.run(1, { dash: true, dashHeld: true, moveZ: 1 }), 'rideStart')).toHaveLength(0);

    const other = new Field();
    other.tap({ dash: true, moveZ: 1 });
    expect(only(other.run(1, { moveZ: 1 }), 'rideStart')).toHaveLength(0);
  });

  it('is faster than running, and ends when the blade is spent', () => {
    const { field, player } = mounted(-13);
    field.run(RIDE.gathers, HOLD);
    const { z } = player;
    field.run(0.5, HOLD);
    expect((player.z - z) / 0.5).toBeCloseTo(RIDE.speed, 0);
    const events = field.until(() => player.action !== 'ride', RIDE.lasts, HOLD);
    expect(only(events, 'rideEnd')).toMatchObject([{ shoots: true }]);
    expect(player.dashCooldownLeft).toBeGreaterThan(0);
    // Holding on does not lift him up again.
    expect(only(field.run(2, HOLD), 'rideStart')).toHaveLength(0);
  });

  it('takes some room to turn', () => {
    const { field, player } = mounted();
    const turn = { dashHeld: true, moveX: 1 };
    field.run(TICK * 6, turn);
    expect(player.vz).toBeGreaterThan(Math.abs(player.vx));
    field.run(Math.PI / 2 / RIDE.turn, turn);
    expect(player.vx).toBeGreaterThan(RIDE.speed * 0.9);
    expect(field.state.ride.lean).toBeGreaterThan(0.3);
    field.run(1.5);
    expect(field.state.ride.lean).toBe(0);
  });

  it('follows the shore instead of running against it', () => {
    for (const x of [-4, 0.01, 6]) {
      const { field, player } = mounted(6);
      player.x = x;
      let slowest = Infinity;
      while (player.action === 'ride') {
        const from = { x: player.x, z: player.z };
        field.tap({ dashHeld: true });
        if (player.action === 'ride' && player.actionTime > 0.5) slowest = Math.min(slowest, Math.hypot(player.x - from.x, player.z - from.z) / TICK);
        expect(Math.hypot(player.x, player.z)).toBeLessThanOrEqual(ARENA.radius);
      }
      expect(slowest).toBeGreaterThan(RIDE.speed * 0.6);
    }
  });

  it('throws aside whoever is in the way, each of them once', () => {
    const { field } = mounted();
    const { player } = field.state;
    const prey = field.dummy('husk', 0.3, player.z + 4);
    const hits = only(field.run(0.7, HOLD), 'hit').filter(({ enemyId }) => enemyId === prey.id);
    expect(hits).toMatchObject([{ source: 'ride' }]);
    expect(prey.x).toBeGreaterThan(0.8);
  });

  it('lets rings of water and the hands of ghosts pass beneath him, but nothing else', () => {
    const { field, player } = mounted();
    field.run(0.3, HOLD);
    const { hp } = player;
    const w = Object.assign(world(field), { lastId: 1e6 });
    expect(player.invulnLeft).toBe(0);
    expect(seizePlayer(w, 1, 0, 1)).toBe(false);
    sendShockwave(w, player.x, player.z + 3, 6, 12, { by: 'brute', damage: 20 });
    field.run(0.5, HOLD);
    expect(player.hp).toBe(hp);
    expect(player.action).toBe('ride');
    strikePlayer(Object.assign(w, { bell: null }), 'husk', 10, 0, -1);
    expect(player.hp).toBeLessThan(hp);
    field.run(TICK * 2, HOLD);
    expect(player.action).toBe('hurt');
    expect(field.state.blades.every(({ phase }) => phase === 'orbit')).toBe(true);
  });
});

describe('leaping off', () => {
  it('sends the blade on ahead, through everybody, and it comes home by itself', () => {
    const { field, player } = mounted();
    field.run(0.4, HOLD);
    const blade = field.state.blades.find(({ phase }) => phase === 'ride')!;
    const near = field.dummy('husk', 0, player.z + 5);
    const far = field.dummy('husk', 0.4, player.z + 8);
    const events = field.tap();
    expect(only(events, 'rideEnd')).toMatchObject([{ bladeId: blade.id, shoots: true }]);
    expect(blade.phase).toBe('dart');
    const after = field.run(1.5);
    const struck = only(after, 'hit').filter(({ source }) => source === 'ride');
    expect(struck.map(({ enemyId }) => enemyId)).toEqual([near.id, far.id]);
    expect(only(after, 'bladeReturn')).toMatchObject([{ bladeId: blade.id }]);
    expect(blade.phase).toBe('orbit');
  });

  it('happens at once for a volley, which takes the blade along', () => {
    const { field, player } = mounted();
    field.run(0.4, HOLD);
    field.dummy('husk', 0, player.z + 6);
    const events = field.tap({ ...HOLD, volley: true });
    expect(only(events, 'rideEnd')).toMatchObject([{ shoots: false }]);
    expect(only(events, 'volleyLaunch')).toMatchObject([{ count: 2 }]);
    expect(field.state.blades.map(({ phase }) => phase)).toEqual(['aim', 'aim']);
    field.until(() => field.state.volley.phase === 'ready', VOLLEY.autoRecall + VOLLEY.cooldown + 3);
    expect(field.state.blades.every(({ phase }) => phase === 'orbit')).toBe(true);
  });

  it('leaves a volley to the others while the blade is still out', () => {
    const { field, player } = mounted();
    field.run(0.4, HOLD);
    field.dummy('husk', 3, player.z + 6);
    field.tap();
    const out = field.state.blades.find(({ phase }) => phase === 'dart')!;
    expect(only(field.tap({ volley: true }), 'volleyLaunch')).toMatchObject([{ count: 1 }]);
    expect(out.phase).toBe('dart');
    const events = field.until(() => field.state.volley.phase === 'ready', VOLLEY.autoRecall + VOLLEY.cooldown + 3);
    expect(only(events, 'bladeReturn')).toHaveLength(2);
  });

  it('gives him back his sword', () => {
    const { field, player } = mounted();
    field.tap({ toggleAuto: true, ...HOLD });
    field.dummy('husk', 0, player.z + 2);
    expect(only(field.run(0.3, HOLD), 'slash')).toHaveLength(0);
    field.dummy('husk', 0, player.z + SLASH.triggerRange + 1);
    expect(only(field.run(0.5), 'slash').length).toBeGreaterThan(0);
  });

  it('leaves no blade behind when a run ends or he goes elsewhere', () => {
    const { field, player } = mounted();
    field.sim.debug.gotoWave(3);
    expect(player.action).toBe('idle');
    expect(field.state.blades.every(({ phase }) => phase === 'orbit')).toBe(true);
    const fallen = mounted();
    fallen.field.run(0.3, HOLD);
    fallen.player.hp = 1;
    fireBolt(Object.assign(world(fallen.field), { lastId: 1e6 }), { id: 0 }, 'wisp', 0, 1, fallen.player.z + 3, Math.PI, 6, 0.4, 50);
    fallen.field.run(0.5, HOLD);
    expect(fallen.field.state.phase).toBe('dead');
    expect(fallen.field.state.blades.every(({ phase }) => phase === 'hold')).toBe(true);
  });
});
