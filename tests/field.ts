/** A controlled fight for the rule tests: a run in which nothing happens unless the test arranges it. */
import { expect, vi } from 'vitest';
import { TICK } from '../src/game/config';
import { createSim } from '../src/game/sim';
import type { BiomeId, BladeArchetype, BladeTier, EliteTrait, EnemyKind, GameEvent, PlayerInput } from '../src/game/types';
import type { Enemy, State } from '../src/game/world';
import { IDLE } from './bot';

// Many of these tests play minutes of game time, which can take a busy machine more than the usual five seconds.
vi.setConfig({ testTimeout: 60_000 });

type EventOf<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

export const only = <T extends GameEvent['type']>(events: readonly GameEvent[], type: T) =>
  events.filter((event): event is EventOf<T> => event.type === type);

export const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

export class Field {
  readonly sim = createSim();
  readonly state = this.sim.state as State;

  constructor(options: { seed?: number; biome?: BiomeId; waves?: boolean; pondOnly?: boolean } = {}) {
    const { seed = 1, biome = 'spring', waves = false } = options;
    this.sim.startRun({ seed, biome, pondOnly: options.pondOnly });
    if (!waves) this.state.wave.timer = Number.MAX_SAFE_INTEGER;
    this.sim.drainEvents();
  }

  /** Lets time pass and returns what happened. */
  run(seconds: number, input: Partial<PlayerInput> = {}): GameEvent[] {
    const events: GameEvent[] = [];
    for (let i = 0; i < Math.round(seconds / TICK); i++) events.push(...this.tap(input));
    return events;
  }

  /** One tick with some keys down. */
  tap(input: Partial<PlayerInput> = {}): GameEvent[] {
    this.sim.step({ ...IDLE, ...input });
    return this.sim.drainEvents();
  }

  /** Lets time pass until something is true. The test fails if that never happens. */
  until(condition: () => boolean, limit = 12, input: Partial<PlayerInput> = {}): GameEvent[] {
    const events: GameEvent[] = [];
    for (let i = 0; i < limit / TICK; i++) {
      if (condition()) return events;
      events.push(...this.tap(input));
    }
    expect.fail(`still waiting after ${limit} s: ${condition}`);
  }

  /** An enemy that has already risen. */
  enemy(kind: EnemyKind, x: number, z: number, trait?: EliteTrait): Enemy {
    const id = this.sim.debug.spawn(kind, x, z, trait);
    const enemy = this.state.enemies.find((other) => other.id === id);
    if (!enemy) expect.fail('the enemy did not rise');
    Object.assign(enemy, { anim: 'idle', animTime: 0, animDuration: 0, cooldown: 0, y: 0, py: 0 });
    return enemy;
  }

  /** Stands him in one of the open lotuses. */
  enter(index = 0): void {
    const lotus = this.state.offer?.lotuses[index];
    if (!lotus) expect.fail('no lotus is open');
    Object.assign(this.state.player, { x: lotus.x, z: lotus.z, vx: 0, vz: 0 });
  }

  /** An enemy that only stands there and survives a lot. */
  dummy(kind: EnemyKind, x: number, z: number, hp = 1e6): Enemy {
    return Object.assign(this.enemy(kind, x, z), { hp, maxHp: hp, speed: 0, cooldown: 1e6 });
  }

  /** Replaces the blades of the run and waits until they float in the fan. Equal ones merge while it waits. */
  arm(...blades: readonly (readonly [BladeArchetype, BladeTier])[]): void {
    this.state.blades.length = 0;
    for (const [archetype, tier] of blades) this.sim.debug.grantBlade(archetype, tier);
    this.run(1.5);
    this.sim.drainEvents();
  }

  /** Switches auto-slash off, so that only flying blades hurt anything. */
  sheathe(): void {
    if (this.state.player.autoSlash) this.tap({ toggleAuto: true });
  }
}
