/** A run can be written down and played again: on another simulation, by the bundle the board server uses. */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deflateRawSync } from 'node:zlib';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { bundleRules, type RulesBundle } from '../scripts/rules';
import { BIOME_ORDER, FORMATION_ORDER } from '../src/game/config';
import { outcomeOf, replay, type Outcome } from '../src/game/replay';
import { createSim } from '../src/game/sim';
import { recorded, type RecordedSim } from '../src/game/tape';
import type { PlayerInput } from '../src/game/types';
import { Bot, IDLE } from './bot';

const PATIENCE = 300_000;
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });
const FOREVER = 1e9;

/** Plays as the page does: some ticks a frame, and the end is noticed a little late. */
function play(sim: RecordedSim, seed: number, { seconds = 5400, seasons = false, decide }: { seconds?: number; seasons?: boolean; decide?: (tick: number) => PlayerInput } = {}): { outcome: Outcome; tape: Uint8Array } {
  sim.startRun({ seed, biome: BIOME_ORDER[seed % 3] });
  const bot = new Bot(seed, undefined, FORMATION_ORDER[seed % 3]);
  for (let tick = 0; tick < seconds * 60 && sim.state.phase === 'playing'; tick++) {
    if (seasons && tick % 1500 === 700) sim.setBiome(BIOME_ORDER[(tick / 100) % 3]);
    sim.step(decide ? decide(tick) : bot.decide(sim.state));
    if (tick % 3 === 0) sim.drainEvents();
  }
  for (let i = 0; i < 4; i++) sim.step(IDLE);
  const outcome = outcomeOf(sim.state);
  const tape = sim.takeTape();
  if (!tape) expect.fail('there is no tape');
  return { outcome, tape };
}

describe('a tape', () => {
  it('holds every key, the stick and the season', () => {
    const sim = recorded(createSim());
    const seen: string[] = [];
    const keys = Object.keys(IDLE).filter((key) => !key.startsWith('move')) as (keyof PlayerInput)[];
    // One key after the other, with a stick that never rests.
    const decide = (tick: number): PlayerInput => ({ ...IDLE, moveX: Math.sin(tick / 7), moveZ: Math.cos(tick / 5), [keys[tick % keys.length]]: true });
    const { outcome, tape } = play(sim, 5, { seconds: 30, seasons: true, decide });
    expect(replay(tape, 5, FOREVER)).toEqual(outcome);
    // Without any one of them it is another run.
    sim.state.player.autoSlash = true;
    for (const key of keys) {
      const { tape: other } = play(sim, 5, { seconds: 30, seasons: true, decide: (tick) => ({ ...decide(tick), [key]: false }) });
      if (Buffer.compare(tape, other) !== 0) seen.push(key);
    }
    expect(seen).toEqual(keys);
  });

  it('gives the simulation what it has written down, and loses nothing on the way across', () => {
    const sim = recorded(createSim());
    sim.startRun({ seed: 1 });
    const slanted = Math.SQRT1_2;
    for (let i = 0; i < 40; i++) sim.step({ ...IDLE, moveX: slanted, moveZ: slanted });
    const { x, z } = sim.state.player;
    const plain = createSim();
    plain.startRun({ seed: 1 });
    for (let i = 0; i < 40; i++) plain.step({ ...IDLE, moveX: slanted, moveZ: slanted });
    expect(Math.hypot(x, z) / Math.hypot(plain.state.player.x, plain.state.player.z)).toBeCloseTo(1, 3);
  });

  it('is not there for a run that was meddled with, nor without a run', () => {
    const sim = recorded(createSim());
    expect(sim.takeTape()).toBeNull();
    sim.startRun({ seed: 1 });
    sim.step(IDLE);
    sim.debug.gotoWave(4);
    expect(sim.takeTape()).toBeNull();
    sim.startRun({ seed: 1 });
    sim.toTitle();
    expect(sim.takeTape()).toBeNull();
    sim.startRun({ seed: 1 });
    sim.startDuel('husk', 1);
    expect(sim.takeTape()).toBeNull();
  });

  it('is turned down when it makes no sense', () => {
    const sim = recorded(createSim());
    const { tape } = play(sim, 2, { seconds: 20 });
    expect(() => replay(tape, 2, 600)).toThrow('too long');
    expect(() => replay(tape.slice(0, -1), 2, FOREVER)).toThrow('not a tape');
    for (const nonsense of [[], [9, 0, 0], [0, 2, 0], [0, 0, 9], [0, 0, 0, 1, 255, 255, 1], [0, 0, 0, 255, 255, 255, 255, 255]]) expect(() => replay(new Uint8Array(nonsense), 2, FOREVER), String(nonsense)).toThrow('not a tape');
    // Nothing happens after the end, so nobody may ask for the time it takes.
    expect(() => replay(new Uint8Array([0, 0, 0, 0, 128, 128, 4]), 2, FOREVER)).toThrow('after the end');
  });
});

describe('the rules in one file', () => {
  let bundle: RulesBundle;
  let rules: { replay: typeof replay };
  const folder = mkdtempSync(join(tmpdir(), 'rules-'));

  beforeAll(async () => {
    bundle = await bundleRules();
    const file = join(folder, 'rules.mjs');
    writeFileSync(file, bundle.code);
    rules = (await import(/* @vite-ignore */ file)) as typeof rules;
  });
  afterAll(() => rmSync(folder, { recursive: true }));

  it('have the same name every time', async () => {
    expect((await bundleRules()).name).toBe(bundle.name);
    expect(bundle.name).toMatch(/^[0-9a-f]{16}$/);
    expect(bundle.code).not.toMatch(/\bMath\.(sin|cos|tan|atan2?|asin|acos|exp|pow|log|hypot|random)\b|\*\*/);
  });

  /** One simulation plays them all, after the title, a page of the book and a duel, as in a browser. The server begins afresh each time. */
  it('come to the same end with whole runs, whatever was played before', () => {
    const sim = recorded(createSim());
    const notes: string[] = [];
    for (let i = 0; i < 6; i++) {
      if (i % 3 === 1) {
        sim.show({ sort: 'foe', kind: 'toad' }, true);
        for (let tick = 0; tick < 300; tick++) sim.step(IDLE);
      } else if (i % 3 === 2) {
        sim.startDuel(i === 2 ? 'dragon' : 'gate', i);
        const bot = new Bot(i);
        for (let tick = 0; tick < 900; tick++) sim.step(bot.decide(sim.state));
      }
      // Some runs are given up in the middle.
      const { outcome, tape } = play(sim, 300 + i, { seconds: i % 4 === 3 ? 200 : 5400, seasons: i % 2 === 0 });
      const start = performance.now();
      expect(rules.replay(tape, 300 + i, FOREVER)).toEqual(outcome);
      const spent = performance.now() - start;
      notes.push(`wave ${outcome.wave}, ${(outcome.time / 60).toFixed(1)} min: ${(spent / 1000).toFixed(2)} s to replay, tape ${tape.length} bytes, ${deflateRawSync(tape).length} deflated`);
    }
    console.log(notes.join('\n'));
  }, PATIENCE);
});
