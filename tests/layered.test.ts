/** Blows in layers in the Tower: whoever draws them is told of every blow once, ahead of it and where it lands, and of whom it has struck. */
import { Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { CALLING_ORDER, TICK } from '../src/game/config';
import type { CallingId, GameEvent } from '../src/game/types';
import type { Kit } from '../src/render/vfx/kit';
import { Layered } from '../src/render/vfx/layered';
import type { Effect } from '../src/world/protocol';
import { distance } from '../src/world/shore';
import { Field } from './field';

/** Takes everything that is done with it. */
const anything: any = new Proxy(() => {}, { get: (_, key) => (key === Symbol.toPrimitive ? () => 0 : anything), set: () => true, apply: () => anything });

/** A fight in which somebody stands before him who neither falls nor strikes, drawn once in so many ticks. */
function fight(calling: CallingId, attackSpeed: number, perFrame: number, seconds: number, count = 1) {
  const field = new Field();
  field.sim.startRun({ seed: 3, biome: 'spring', calling });
  const { state } = field;
  state.wave.timer = Number.MAX_SAFE_INTEGER;
  state.player.autoSlash = false;
  Object.assign(state.player, { x: 0, z: 0, px: 0, pz: 0, facing: 0 });
  field.sim.debug.setInvulnerable(true);
  for (let i = 0; i < count; i++) field.sim.debug.spawn('brute', (i % 5) * 0.2 - 0.4, 2);
  const root = new Vector3();
  const layered = new Layered({ ctx: { anchors: { root }, env: { glareScale: 1 }, camera: { position: new Vector3(0, 9, 9) } }, deep: {} } as unknown as Kit, anything, { flash: 1 }, anything);
  const struck = vi.spyOn(layered.blows, 'lands').mockImplementation(() => {});
  const told: (Effect & { frame: number })[] = [];
  const landed: { frame: number; x: number; z: number; tick: number }[] = [];
  const hits: GameEvent[] = [];
  let contact = state.contact.tick;
  for (let frame = 0; frame * perFrame * TICK < seconds; frame++) {
    for (let i = 0; i < perFrame; i++) {
      state.player.attackSpeed = attackSpeed;
      for (const enemy of state.enemies) Object.assign(enemy, { hp: 1e6, maxHp: 1e6, stun: 1 });
      const events = field.tap({ slash: true });
      hits.push(...events.filter((e) => e.type === 'hit' && e.source === 'katana'));
      root.set(state.player.x, 0, state.player.z);
      for (const e of events) layered.hear(e, state);
      if (state.contact.tick === contact) continue;
      contact = state.contact.tick;
      landed.push({ frame, x: state.contact.x, z: state.contact.z, tick: contact });
    }
    const due = layered.due(state);
    if (due) told.push({ ...due, frame });
    layered.land();
  }
  return { hits, landed, told, struck };
}

describe.each(CALLING_ORDER)('the blows of the %s', (calling) => {
  it.each([[1, 1], [2.4, 1], [1, 3], [2.4, 4]])('are told of once, at a pace of %d with %d ticks in a frame', (attackSpeed, perFrame) => {
    const { landed, told } = fight(calling, attackSpeed, perFrame, 6);
    expect(landed.length).toBeGreaterThan(6);
    // The last one may still be on its way.
    expect([0, 1]).toContain(told.length - landed.length);
    landed.forEach(({ frame, ...at }, i) => {
      const { lands, ...e } = told[i]!;
      expect(e.frame).toBeLessThanOrEqual(frame);
      expect(frame - e.frame).toBeLessThanOrEqual(5);
      expect(lands).toBeLessThanOrEqual(5 * TICK);
      expect(distance(e, at)).toBeLessThan(0.35);
      expect(e.by).toBe(calling === 'sword' ? undefined : calling);
    });
    expect(told.slice(1, 6).map((e) => e.amount)).toEqual(told.slice(1, 6).map((_, i) => (told[0]!.amount! + i) % 3 + 1));
  });

  it('are drawn on those they strike, the nearest first and never on a whole floor', () => {
    const { hits, struck } = fight(calling, 1, 1, 3, 14);
    expect(hits.length).toBeGreaterThan(0);
    const order = new Map<unknown, number[]>();
    for (const [, cut, nth] of struck.mock.calls) order.set(cut, [...(order.get(cut) ?? []), nth]);
    for (const nths of order.values()) {
      expect(nths).toEqual(nths.map((_, i) => i));
      expect(nths.length).toBeLessThanOrEqual(5);
    }
    for (const [hit, cut] of struck.mock.calls) expect(distance(hit, cut)).toBeLessThan(5);
  });
});
