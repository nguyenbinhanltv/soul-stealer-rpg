/** Runs nobody would play: random keys and shortcuts at random moments must never break a rule. */
import { describe, expect, it } from 'vitest';
import { BIOME_ORDER, BLESSING_ORDER } from '../src/game/config';
import { Rng } from '../src/game/rng';
import type { PlayerInput, Sim } from '../src/game/types';
import { findViolation, IDLE, playRun } from './bot';
import { Field } from './field';

const TAU = Math.PI * 2;

/** Mashes every key. */
function masher(seed: number): () => PlayerInput {
  const rng = new Rng(seed);
  let held: PlayerInput = { ...IDLE };
  return () => {
    if (rng.chance(0.04)) {
      const angle = rng.range(0, TAU);
      const speed = rng.chance(0.75) ? rng.range(0.2, 1) : 0;
      held = { ...IDLE, moveX: Math.sin(angle) * speed, moveZ: Math.cos(angle) * speed, slash: rng.chance(0.5), dashHeld: rng.chance(0.6) };
    }
    return { ...held, dash: rng.chance(0.04), volley: rng.chance(0.05), wheel: rng.chance(0.05), formation: rng.chance(0.02), cycleTarget: rng.chance(0.03), toggleAuto: rng.chance(0.004) };
  };
}

/** Presses the debug shortcuts and switches seasons whenever it feels like it. */
function meddler(seed: number): (sim: Sim) => void {
  const rng = new Rng(seed * 31);
  return ({ debug, setBiome, state }) => {
    if (rng.chance(0.0006)) debug.gotoWave(1 + rng.int(5));
    if (rng.chance(0.002)) debug.grantBlade(rng.pick(['slash', 'pierce', 'crush']), rng.pick([1, 1, 2, 3, 4, 5]));
    if (rng.chance(0.002) && state.enemies.length < 12) debug.spawn(rng.pick(['husk', 'wisp', 'brute']), rng.range(-15, 15), rng.range(-15, 15));
    if (rng.chance(0.002)) debug.hurtBoss(rng.range(0.1, 0.7));
    if (rng.chance(0.001)) setBiome(rng.pick(BIOME_ORDER));
    if (rng.chance(0.0006)) debug.offer();
    if (rng.chance(0.001)) debug.bless(rng.pick(BLESSING_ORDER));
    if (rng.chance(0.002)) debug.setInvulnerable(rng.chance(0.9));
  };
}

describe('the rules', () => {
  const spoilers: [string, (field: Field) => void][] = [
    ['a number gone bad', ({ state }) => (state.player.facing = NaN)],
    ['a position gone bad', ({ state }) => (state.enemies[0].x = NaN)],
    ['an enemy outside the pond', ({ state }) => (state.enemies[0].z = -20)],
    ['a survivor without health', ({ state }) => (state.enemies[0].hp = 0)],
    ['an attack without a warning', ({ state }) => Object.assign(state.enemies[0], { anim: 'windup', attack: 'claw' })],
    ['more health than there can be', ({ state }) => (state.player.hp = state.player.maxHp + 1)],
    ['a blade in the wrong slot', ({ state }) => (state.blades[1].slot = 0)],
    ['a direction that is not of unit length', ({ state }) => (state.blades[0].dy = 2)],
    ['an overfull gauge', ({ state }) => (state.soul.gauge = state.soul.need + 1)],
  ];

  it.each(spoilers)('notice %s', (_, spoil) => {
    const field = new Field();
    field.dummy('husk', 0, 6);
    while (field.state.tick % 6 !== 0) field.tap();
    expect(findViolation(field.state)).toBeNull();
    spoil(field);
    expect(findViolation(field.state)).not.toBeNull();
  });
});

const seeds = Array.from({ length: 10 }, (_, i) => i + 1);
const PATIENCE = 60_000;

describe('mashing the keys', () => {
  it.each(seeds)('breaks no rule (run %i)', (seed) => {
    expect(playRun({ seed, decide: masher(seed), maxSeconds: 160 }).violation).toBeNull();
  }, PATIENCE);

  it.each(seeds)('breaks no rule with the shortcuts thrown in (run %i)', (seed) => {
    expect(playRun({ seed, decide: masher(seed), onTick: meddler(seed), maxSeconds: 200 }).violation).toBeNull();
  }, PATIENCE);
});
