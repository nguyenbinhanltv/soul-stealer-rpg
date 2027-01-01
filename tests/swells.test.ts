import { describe, expect, it } from 'vitest';
import { swellOf, type Swell } from '../src/engine/swells';
import type { BiomeId, EnemyKind } from '../src/game/types';
import { Field } from './field';

/** How soon the ring has to be there once the sign of its blow has gone. */
const SOON = 3;
/** A brute slides on a little as it strikes. */
const near = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z) < 0.3;

/** Lets somebody fight for a while, and sets what the signs told of his rings beside the rings he sent. */
function watch(kind: EnemyKind, { wave, seconds = 60, biome = 'spring', souls = 0 }: { wave: number; seconds?: number; biome?: BiomeId; souls?: number }) {
  const field = new Field({ biome });
  const { state, sim } = field;
  state.wave.number = wave;
  sim.debug.setInvulnerable(true);
  const foe = field.enemy(kind, 0, 4);
  foe.hp = foe.maxHp = 1e9;
  let told = new Map<number, Swell>();
  let signs = new Map<number, { attack: string | null; radius: number }>();
  const due: { swell: Swell; left: number }[] = [];
  const seen = new Set<number>();
  const rings: { told: Swell | null; reach: number }[] = [];
  const silent: string[] = [];
  let broken = 0;
  for (let tick = 0; tick < seconds * 60; tick++) {
    if (souls) Object.assign(foe, { belly: Math.max(foe.belly, souls) });
    field.tap();
    const now = new Map<number, Swell>(), painted = new Map<number, { attack: string | null; radius: number }>();
    for (const sign of state.telegraphs) {
      const owner = state.enemies.find(({ id }) => id === sign.ownerId);
      painted.set(sign.id, { attack: owner?.attack ?? null, radius: sign.radius });
      const swell = swellOf(sign, owner, wave);
      if (swell) now.set(sign.id, swell);
    }
    for (const [id, swell] of told) if (!now.has(id)) due.push({ swell, left: SOON });
    for (const ring of state.shockwaves) {
      if (!ring.hostile || seen.has(ring.id)) continue;
      seen.add(ring.id);
      const at = due.findIndex(({ swell }) => near(swell, ring));
      rings.push({ told: at < 0 ? null : due.splice(at, 1)[0]!.swell, reach: ring.maxRadius });
    }
    for (let i = due.length; i--; ) if (--due[i]!.left <= 0) { due.splice(i, 1); broken++; }
    for (const [id, { attack, radius }] of signs) if (!painted.has(id) && !told.has(id)) silent.push(`${attack} ${radius.toFixed(1)}`);
    told = now;
    signs = painted;
  }
  return { rings, silent, broken };
}

describe('the sign of a blow that sends a ring', () => {
  it.each([
    ['brute', { wave: 6 }],
    ['toad', { wave: 6, souls: 3, seconds: 90 }],
    ['giant', { wave: 20, seconds: 150 }],
    ['dragon', { wave: 15 }],
  ] as const)('tells where the ring of a %s starts and how far it runs', (kind, how) => {
    const { rings, broken } = watch(kind, how);
    expect(rings.length).toBeGreaterThan(1);
    for (const { told, reach } of rings) expect(told?.reach).toBe(reach);
    expect(broken).toBe(0);
  });

  it.each(['summer', 'winter'] as const)('tells it of a warden in %s too, and not of a hop', (biome) => {
    const { rings, silent, broken } = watch('warden', { wave: 5, biome, seconds: 90 });
    const first = rings.filter(({ told }) => told);
    expect(first.length).toBeGreaterThan(1);
    for (const { told, reach } of rings) if (told) expect(told.reach).toBe(reach);
    expect(broken).toBe(0);
    expect(silent.some((sign) => sign.startsWith('leap'))).toBe(biome === 'winter');
  });

  it('says nothing as long as a brute sends none', () => {
    const { rings, silent, broken } = watch('brute', { wave: 5 });
    expect(rings).toEqual([]);
    expect(broken).toBe(0);
    expect(silent.length).toBeGreaterThan(3);
  });

  it('says nothing of the other blows of whoever sends one', () => {
    const sign = { ownerId: 7, shape: 'circle', x: 1, z: 2, facing: 0, radius: 2.6 } as const;
    expect(swellOf(sign, { id: 7, kind: 'giant', attack: 'palm' }, 20)).toEqual({ x: 1, z: 2, reach: 5.2, within: 2.6 });
    expect(swellOf(sign, { id: 7, kind: 'giant', attack: 'dig' }, 20)).toBeNull();
    expect(swellOf(sign, { id: 7, kind: 'husk', attack: 'claw' }, 20)).toBeNull();
    expect(swellOf(sign, undefined, 20)).toBeNull();
  });
});
