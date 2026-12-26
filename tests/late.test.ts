/** Models that come after the title: who needs them, and what becomes of a system whose models are not there yet. */
import { Group, Scene } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { ENEMIES } from '../src/game/config';
import { Rng } from '../src/game/rng';
import type { EnemyKind, GameEvent, SimState } from '../src/game/types';
import { composeWave } from '../src/game/waves';
import type { FrameInfo, RenderContext, SceneSystem } from '../src/render/contracts';
import { asksForLate, LATE_MODELS, Latecomer, lazily } from '../src/render/late';

const KINDS = Object.keys(ENEMIES) as EnemyKind[];
const asks = (...kinds: EnemyKind[]) => asksForLate({ enemies: kinds.map((kind) => ({ kind })), crane: { phase: 'away' }, ferry: null, army: null } as unknown as SimState);

describe('who comes late', () => {
  it('is everybody with a model of his own that is not there from the start', () => {
    // The rival wears the body of the ronin.
    for (const kind of KINDS) expect(asks(kind), kind).toBe((LATE_MODELS as readonly string[]).includes(kind));
    expect(asks()).toBe(false);
    expect(asks('husk', 'rival', 'toad')).toBe(true);
    expect(asksForLate({ enemies: [], crane: { phase: 'circles' }, ferry: null, army: null } as unknown as SimState)).toBe(true);
    expect(asksForLate({ enemies: [], crane: { phase: 'away' }, ferry: {}, army: null } as unknown as SimState)).toBe(true);
    // The soldiers are on their way for some seconds before anybody sees them.
    expect(asksForLate({ enemies: [], crane: { phase: 'away' }, ferry: null, army: { waits: 2 } } as unknown as SimState)).toBe(false);
    expect(asksForLate({ enemies: [], crane: { phase: 'away' }, ferry: null, army: { waits: 0 } } as unknown as SimState)).toBe(true);
  });

  it('is nobody in the first waves, whatever the seed', () => {
    for (let seed = 1; seed <= 200; seed++) for (const wave of [1, 2]) for (const { kind } of composeWave(wave, new Rng(seed)).flat()) expect(asks(kind), `seed ${seed}, wave ${wave}: ${kind}`).toBe(false);
  });
});

describe('a system whose models are not there yet', () => {
  const event = { type: 'toll' } as unknown as GameEvent;
  const calm = { enemies: [], crane: { phase: 'away' }, ferry: null, army: null } as unknown as SimState;
  const asking = { enemies: [{ kind: 'toad' }], crane: { phase: 'away' }, ferry: null, army: null } as unknown as SimState;

  function late() {
    const scene = new Scene();
    const ctx = { scene, quality: 'old' } as unknown as RenderContext;
    const inner = { name: 'inner', onEvent: vi.fn(), update: vi.fn(), setQuality: vi.fn(), dispose: vi.fn() };
    let given: RenderContext | null = null;
    const system = new Latecomer(ctx, 'inner', (its) => {
      given = its;
      return inner as unknown as SceneSystem;
    });
    return { scene, ctx, inner, system, given: () => given! };
  }

  it('is built out of sight, and heard and drawn only once it is shown', () => {
    const { ctx, given, inner, scene, system } = late();
    system.update({} as FrameInfo, calm);
    system.prepare();
    system.prepare();
    system.update({} as FrameInfo, calm);
    expect(inner.update).not.toHaveBeenCalled();
    expect(scene.children).toHaveLength(1);
    expect(scene.children[0].visible).toBe(false);
    // What is replaced in the context later is replaced for it as well.
    expect(given().scene).toBe(scene.children[0]);
    (ctx as { quality: unknown }).quality = 'new';
    expect(given().quality).toBe('new');
    system.show(calm);
    system.update({} as FrameInfo, calm);
    expect(inner.update).toHaveBeenCalledOnce();
    system.dispose();
    expect(inner.dispose).toHaveBeenCalledOnce();
    expect(scene.children).toHaveLength(0);
  });

  it('learns afterwards what happened to those who had to wait for it, and nothing older', () => {
    const { inner, system } = late();
    system.onEvent(event, calm);
    system.onEvent(event, asking);
    system.prepare();
    system.show(asking);
    expect(inner.onEvent).toHaveBeenCalledExactlyOnceWith(event, asking);
    system.onEvent(event, asking);
    expect(inner.onEvent).toHaveBeenCalledTimes(2);
  });

  it('prepares inside the group compiled with the world lights and releases its stage', () => {
    const { system, scene, given } = late();
    const encounters = new Group();
    scene.add(encounters);
    system.prepare(encounters);
    expect(given().scene.parent).toBe(encounters);
    expect(given().scene.visible).toBe(false);
    system.show(asking);
    expect(given().scene.visible).toBe(true);
    system.dispose();
    expect(encounters.children).toHaveLength(0);
  });

  it('can go before it has come', () => {
    const { inner, system } = late();
    system.dispose();
    expect(inner.dispose).not.toHaveBeenCalled();
  });

  it('shares what several need', () => {
    const make = vi.fn(() => ({}));
    const shape = lazily(make);
    expect(make).not.toHaveBeenCalled();
    expect(shape()).toBe(shape());
    expect(make).toHaveBeenCalledOnce();
  });
});
