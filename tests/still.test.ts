import { describe, expect, it } from 'vitest';
import { PLAYER, STILL, TICK } from '../src/game/config';
import { fireBolt } from '../src/game/hazards';
import type { World } from '../src/game/world';
import { Field, only } from './field';

/** A husk about to claw at him, and he dashes into the claws this many seconds before they land. */
function dodge(early: number, arts=false) {
  const field = new Field();
  if (arts) field.sim.debug.arts();
  field.sheathe();
  const husk = field.enemy('husk', 0, 1.5);
  field.until(() => husk.warning !== null && husk.warning.duration - husk.warning.time < early + TICK * 0.5);
  // Dashing on the spot keeps him within reach however early he starts.
  const events = field.tap({ dash: true });
  for (let i = 0; i < 25 && !only(events, 'dodge').length; i++) {
    Object.assign(field.state.player, { x: 0, z: 0 });
    events.push(...field.tap());
  }
  return { field, husk, events, player: field.state.player, still: field.state.still };
}

/** Metres a walking husk covers in a time. */
function stroll(field: Field, seconds: number): number {
  const husk = field.enemy('husk', -10, -4);
  Object.assign(husk, { cooldown: 1e6 });
  const { x, z } = husk;
  field.run(seconds);
  return Math.hypot(husk.x - x, husk.z - z);
}

describe('still water', () => {
  it('only lures in Sword arts and clears after 72 ticks',()=>{
    expect(dodge(.05).field.state.decoy).toBeUndefined();
    const {field}=dodge(.05,true);
    expect(field.state.decoy?.until).toBe(field.state.tick+72);
    field.run(71*TICK);
    expect(field.state.decoy).toBeDefined();
    field.tap();
    expect(field.state.decoy).toBeUndefined();
  });
  it('follows a dodge at the last moment, and gives the dash back', () => {
    const { events, still, player } = dodge(0.05);
    expect(only(events, 'dodge')).toHaveLength(1);
    expect(only(events, 'still')).toMatchObject([{ duration: STILL.lasts }]);
    expect(still.left).toBeCloseTo(STILL.lasts);
    expect(player.dashCooldownLeft).toBe(0);
  });

  it('does not follow a dash that merely began in time', () => {
    const { events, still, player } = dodge(STILL.window + 0.06);
    expect(only(events, 'dodge')).toHaveLength(1);
    expect(only(events, 'still')).toHaveLength(0);
    expect(still.left).toBe(0);
    expect(player.dashCooldownLeft).toBeGreaterThan(0);
  });

  it('lasts as long as promised and comes again only after a rest', () => {
    const { field, still } = dodge(0.05);
    field.run(STILL.lasts - TICK * 2);
    expect(still.left).toBeGreaterThan(0);
    field.run(TICK * 3);
    expect(still.left).toBe(0);
    expect(still.restLeft).toBeCloseTo(STILL.rest - STILL.lasts, 1);
    field.run(STILL.rest - STILL.lasts);
    expect(still.restLeft).toBe(0);
  });

  it('slows enemies to a quarter, and leaves the ronin his speed', () => {
    const { field, still, player } = dodge(0.05);
    field.state.enemies.length = 0;
    const slowed = stroll(field, 1);
    field.until(() => still.left === 0);
    field.state.enemies.length = 0;
    expect(slowed / stroll(field, 1)).toBeLessThan(0.4);

    const again = dodge(0.05);
    again.field.run(0.4);
    again.field.run(0.2, { moveX: 1 });
    expect(again.still.left).toBeGreaterThan(0);
    expect(again.player.vx).toBeCloseTo(PLAYER.speed);
    expect(player).not.toBe(again.player);
  });

  it('slows bolts and warnings with them', () => {
    const { field } = dodge(0.05);
    const { state } = field;
    state.enemies.length = 0;
    fireBolt({ state, lastId: 9000 } as World, { id: 0 }, 'wisp', -10, 1, 0, 0, 6, 0.2, 5);
    const [bolt] = state.projectiles;
    field.run(1);
    expect(bolt.z).toBeCloseTo(6 / STILL.span, 0);
    const brute = field.enemy('brute', 0, 2);
    field.until(() => brute.warning !== null);
    // Whatever began in still water goes on at the usual pace afterwards.
    const { warning } = brute;
    field.until(() => state.still.left === 0);
    const before = warning!.time;
    field.run(0.1);
    expect(warning!.time - before).toBeCloseTo(0.1, 1);
  });

  it('never lets a view see a jump: what is drawn moves on evenly', () => {
    const { field, still } = dodge(0.05);
    field.state.enemies.length = 0;
    const husk = field.enemy('husk', -10, -4);
    husk.cooldown = 1e6;
    const drawn = () => husk.px + ((husk.x - husk.px) * (still.since + 0.999)) / still.span;
    let last = drawn();
    let farthest = 0;
    field.until(() => {
      const now = drawn();
      farthest = Math.max(farthest, Math.abs(now - last));
      last = now;
      return still.left === 0;
    });
    expect(farthest).toBeLessThan(husk.speed * TICK * 1.1);
    expect(farthest).toBeGreaterThan(0);
  });

  it('makes every slash of the katana a telling one', () => {
    const { field, husk, player } = dodge(0.05);
    field.run(PLAYER.dashDuration);
    Object.assign(husk, { hp: 1e6, maxHp: 1e6, x: player.x, z: player.z + 1.5 });
    field.tap({ toggleAuto: true });
    const hits = only(field.run(1.2), 'hit').filter((hit) => hit.source === 'katana');
    expect(hits.length).toBeGreaterThan(1);
    expect(hits.every((hit) => hit.crit)).toBe(true);
  });

  it('ends with his fall and with the run', () => {
    const { field, still, player } = dodge(0.05);
    const { state } = field;
    Object.assign(player, { hp: 1, invulnLeft: 0, dodgeLeft: 0 });
    fireBolt({ state, lastId: 9000 } as World, { id: 0 }, 'wisp', player.x, 1, player.z, 0, 1, 0.5, 50);
    field.until(() => state.phase === 'dead');
    expect(still.left).toBe(0);
    field.sim.startRun();
    expect(still).toEqual({ left: 0, restLeft: 0, span: 1, since: 0, clock: 0 });
  });
});
