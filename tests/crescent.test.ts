import { describe, expect, it } from 'vitest';
import { ARENA, CRESCENT, SLASH } from '../src/game/config';
import { devour } from '../src/game/arsenal';
import { fireBolt } from '../src/game/hazards';
import type { GameEvent } from '../src/game/types';
import type { World } from '../src/game/world';
import { Field, only } from './field';

const worldOf = (field: Field) => ({ state: field.state, events: [] as GameEvent[], arsenal: { surplus: 0, manifestLeft: 0 }, lastId: 9000 }) as unknown as World;

/** A quiet pond, and a katana one finishing cut away from letting go of its souls. */
function prepare(souls: number = CRESCENT.souls): Field {
  const field = new Field();
  field.state.soul.edge = souls;
  return field;
}

/** Cuts with the hand until the crescent leaves him. */
const cut = (field: Field) => field.until(() => field.state.crescents.length > 0, 4, { slash: true });
const strikes = (events: readonly GameEvent[]) => only(events, 'hit').filter((hit) => hit.source === 'crescent');

describe('the edge of the katana', () => {
  it('fills with every soul devoured, says once that it is full, and takes no more', () => {
    const field = new Field();
    const w = worldOf(field);
    devour(w, 0, 1, 0, CRESCENT.souls - 1);
    expect(field.state.soul.edge).toBe(CRESCENT.souls - 1);
    expect(only(w.events, 'edgeFull')).toHaveLength(0);
    devour(w, 0, 1, 0, 3);
    devour(w, 0, 1, 0, 3);
    expect(field.state.soul.edge).toBe(CRESCENT.souls);
    expect(only(w.events, 'edgeFull')).toHaveLength(1);
  });

  it('keeps its souls through the first two cuts and gives them up with the third', () => {
    const field = prepare();
    field.dummy('brute', 0, 2);
    const events = field.until(() => field.state.crescents.length > 0, 4);
    expect(only(events, 'slash').map(({ combo }) => combo)).toEqual([0, 1, 2]);
    expect(only(events, 'crescent')).toHaveLength(1);
    expect(field.state.soul.edge).toBe(0);
  });

  it('gives up nothing while it is not full', () => {
    const field = prepare(CRESCENT.souls - 1);
    field.dummy('brute', 0, 2);
    expect(only(field.run(4), 'crescent')).toHaveLength(0);
    expect(field.state.soul.edge).toBe(CRESCENT.souls - 1);
  });

  it('is empty again at the start of a run', () => {
    const field = prepare();
    field.sheathe();
    cut(field);
    field.state.soul.edge = 5;
    field.sim.startRun({ seed: 2 });
    expect(field.state.soul.edge).toBe(0);
    expect(field.state.crescents).toHaveLength(0);
  });
});

describe('the crescent', () => {
  it('goes through everyone in its way, once each, and leaves the others alone', () => {
    const field = prepare();
    field.sheathe();
    const { facing } = field.state.player;
    const at = (ahead: number, aside: number) =>
      field.dummy('husk', Math.sin(facing) * ahead + Math.cos(facing) * aside, Math.cos(facing) * ahead - Math.sin(facing) * aside);
    const inWay = [at(5, 0), at(7, 1.8), at(9, -1.8), at(10.5, 0.4)];
    const beside = [at(7, 4), at(-5, 0)];
    cut(field);
    const events = field.until(() => field.state.crescents.length === 0, 2);
    const struck = strikes(events).map((hit) => hit.enemyId);
    expect([...struck].sort()).toEqual(inWay.map((enemy) => enemy.id).sort());
    for (const enemy of beside) expect(struck).not.toContain(enemy.id);
  });

  it('strikes harder than the cut it leaves with', () => {
    const field = prepare();
    const brute = field.dummy('brute', 0, 2);
    field.until(() => field.state.crescents.length > 0, 4);
    const [hit] = strikes(field.run(0.2));
    expect(hit.enemyId).toBe(brute.id);
    expect(hit.damage).toBeGreaterThan(SLASH.damage * SLASH.comboMul[2] * field.state.player.damageMul);
  });

  it('breaks the bolts it meets', () => {
    const field = prepare();
    field.sheathe();
    cut(field);
    const [{ x, z, dirX, dirZ }] = field.state.crescents;
    fireBolt(worldOf(field), { id: 0 }, 'wisp', x + dirX * 5, 1, z + dirZ * 5, Math.atan2(-dirX, -dirZ), 1, 0.2, 5);
    field.run(0.4);
    expect(field.state.projectiles).toHaveLength(0);
    expect(field.state.player.hp).toBe(field.state.player.maxHp);
  });

  it('ends just outside the arena, whichever way it flies', () => {
    for (const x of [0, 9, -14]) {
      const field = prepare();
      field.sheathe();
      field.state.player.x = x;
      cut(field);
      let furthest = 0;
      field.until(() => {
        for (const crescent of field.state.crescents) furthest = Math.max(furthest, Math.hypot(crescent.x, crescent.z));
        return field.state.crescents.length === 0;
      }, 2);
      expect(furthest).toBeLessThanOrEqual(ARENA.radius + 1.5);
    }
  });

  it('only fades once the ronin has fallen', () => {
    const field = prepare();
    field.sheathe();
    cut(field);
    const [{ x, z, dirX, dirZ }] = field.state.crescents;
    field.dummy('husk', x + dirX * 6, z + dirZ * 6);
    field.state.player.hp = 0;
    field.state.phase = 'dead';
    expect(strikes(field.run(1))).toHaveLength(0);
    expect(field.state.crescents).toHaveLength(0);
  });
});
