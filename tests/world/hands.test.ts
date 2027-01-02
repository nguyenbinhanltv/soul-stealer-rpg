import { Color, type InterleavedBufferAttribute, type Mesh, type Scene } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BUNDLES, HAND, RINGS } from '../../src/render/vfx/hands';
import { whose } from '../../src/render/vfx/pool';
import { INK } from '../../src/render/vfx/shading';
import { WorldEffects } from '../../src/render/worldEffects';
import type { Calling } from '../../src/world/callings';
import { withCuts } from '../../src/world/feel';
import type { Effect } from '../../src/world/protocol';
import { pt } from '../../src/world/shore';
import { stage } from './backdrop';

vi.mock('../../src/render/actors/greatSword', () => ({ GreatSword: class { raise() { return false; } show() {} hide() {} dispose() {} } }));
afterEach(() => {
  vi.restoreAllMocks();
  whose.own = true;
});

const HOME = pt(0, 0),
  FOE = pt(0, 1.5);
const seal = { ring: 7, radius: 3, family: 'slash' } as const;
/** Every skill, and in how many stages it is told. */
const skills: Record<Calling, Record<string, number>> = {
  sword: { thrust: 4, wheel: 3, myriad: 5, issen: 4 },
  fist: { ward_out: 2, quake: 7, chain_thrust: 4, chain_push: 4, chain_whirl: 4 },
  seal: { shift: 3, grand: 6, unseal: 3 },
};
const blows = (by: Calling): Effect[] => [1, 2, 3].map((amount) => ({ type: 'swing', amount, ...(by !== 'sword' && { by }), ...HOME, to: FOE }));
/** All that a calling does, one thing after the other, and everything that is drawn of it. */
function all(by: Calling, more: Partial<Effect> = {}, layers = true) {
  const { ctx, scene } = stage(),
    fx = new WorldEffects(ctx, { flash: 1 }, { track() {} } as unknown as ConstructorParameters<typeof WorldEffects>[2]),
    told: Record<number, Effect[]> = {},
    found = { arcs: new Set<number>(), glints: new Set<number>(), walls: new Set<number>(), rings: 0, lit: new Set<number>() };
  let at = 1;
  for (const e of blows(by)) (told[at] = [e, { type: 'hit', amount: 12, ...FOE }]), (at += 30);
  if (by === 'seal') (told[at] = [{ type: 'cast', by, skill: 'inscribe', amount: 1, ...HOME, to: FOE, ...seal }]), (at += 40);
  for (const [skill, stages] of Object.entries(skills[by])) {
    for (let amount = 0; amount < stages; amount++) told[at + amount * 8] = [{ type: 'act', skill, amount, began: at, actor: 'me', ...(by !== 'sword' && { by }), ...(by === 'fist' && { family: 'crush' as const }), ...HOME, to: pt(0, 3), ...(by === 'seal' && seal) }];
    at += 150;
  }
  fx.layered = layers;
  for (let i = 0; i < at; i++) {
    if (told[i]) fx.receive(withCuts(told[i].map((e) => ({ ...e, ...more }))), HOME);
    fx.draw(1 / 60, HOME, [], false, false, false);
    if (i) look(scene, found);
  }
  return found;
}
function look(scene: Scene, found: { arcs: Set<number>; glints: Set<number>; walls: Set<number>; rings: number; lit: Set<number> }) {
  const rows = (name: string, key: string, pick: 'getX' | 'getW', then: (n: number, geometry: Mesh['geometry'], i: number) => void) => {
    const { geometry, visible } = scene.children.find((o) => o.name === 'vfx.' + name) as Mesh,
      values = geometry.getAttribute(key) as InterleavedBufferAttribute;
    for (let i = 0, many = visible ? (geometry as unknown as { instanceCount: number }).instanceCount : 0; i < many; i++) then(values[pick](i), geometry, i);
  };
  rows('arcs', 'aHand', 'getX', (n, geometry, i) => {
    found.arcs.add(n);
    // Whatever is as dark as ink gives no light, in whichever hand it is drawn.
    if (new Color().fromBufferAttribute(geometry.getAttribute('aTint') as InterleavedBufferAttribute, i).r > INK.r + 1e-4) found.lit.add(n);
  });
  rows('glints', 'aTo', 'getW', (n) => found.glints.add(n));
  rows('walls', 'aShape', 'getW', (n) => found.walls.add(n));
  // Closed rings of light on the ground: thin, and with power. A stroke of ink is neither.
  rows('marks', 'aPlace', 'getW', (n, geometry, i) => (found.rings += n === 0 && (geometry.getAttribute('aPhase') as InterleavedBufferAttribute).getY(i) > 0 ? 1 : 0));
}

const RING_OF_LIGHT = 2,
  NEW = Object.values(BUNDLES);
const has = (all: Set<number>, ...any: number[]) => any.some((kind) => all.has(kind));

describe('what each calling draws with', () => {
  it('is threads for a sword, over strokes of a dry brush that are ink and give no light, and never a ring in the air', () => {
    const { arcs, glints, lit, walls } = all('sword');
    expect(lit).toContain(HAND.threads);
    expect(arcs).toContain(HAND.dry);
    expect(lit).not.toContain(HAND.dry);
    expect(has(glints, BUNDLES.sheaf)).toBe(true);
    expect(has(glints, BUNDLES.burst)).toBe(true);
    expect(has(glints, BUNDLES.dry, BUNDLES.bloom)).toBe(false);
    expect(has(walls, RINGS.dial, RINGS.curtain, RINGS.dust)).toBe(false);
  });
  it('is a dry brush and dust for a fist, and never a ring', () => {
    const { arcs, glints, lit, rings, walls } = all('fist');
    expect(lit).toContain(HAND.dry);
    expect(arcs).not.toContain(HAND.threads);
    expect(has(glints, BUNDLES.dry)).toBe(true);
    expect(has(glints, BUNDLES.bloom)).toBe(true);
    expect(has(glints, BUNDLES.sheaf, BUNDLES.burst, RING_OF_LIGHT)).toBe(false);
    expect(walls).toContain(RINGS.dust);
    expect(has(walls, RINGS.dial, RINGS.curtain)).toBe(false);
    expect(rings).toBe(0);
  });
  it('is rings at more than one height for an array master, who alone has them', () => {
    const { arcs, glints, walls } = all('seal');
    expect(has(walls, RINGS.dial)).toBe(true);
    expect(has(walls, RINGS.curtain)).toBe(true);
    expect(has(walls, RINGS.dust)).toBe(false);
    expect(has(glints, ...NEW)).toBe(false);
    expect(has(arcs, HAND.threads, HAND.dry)).toBe(false);
  });
  it.each<Calling>(['sword', 'fist', 'seal'])('is nothing of that with a %s if a rival does it, or without the flag', (by) => {
    for (const { arcs, glints, walls } of [all(by, { remote: true, hostile: true, actor: 'rival' }), all(by, {}, false)]) {
      expect(has(arcs, HAND.threads, HAND.dry)).toBe(false);
      expect(has(glints, ...NEW)).toBe(false);
      expect(has(walls, ...Object.values(RINGS))).toBe(false);
    }
  });
});
