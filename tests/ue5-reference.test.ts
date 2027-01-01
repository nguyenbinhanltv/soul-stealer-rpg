// A development fixture only. No instrumentation in the game or the scorer.
import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { it, vi } from 'vitest';
import { bundleRules } from '../scripts/rules';
import { outcomeOf, replay } from '../src/game/replay';
import { Rng } from '../src/game/rng';
import { createSim } from '../src/game/sim';
import { openTape, recorded } from '../src/game/tape';
import * as world from '../src/game/world';
import { Bot } from './bot';

const seed = 12345;
const ticks = 3600;
const start = { seed, biome: 'spring', arms: 'pair' } as const;
const sha256 = (bytes: string | Uint8Array) => createHash('sha256').update(bytes).digest('hex');

function record() {
  const sim = recorded(createSim());
  const bot = new Bot(seed);
  sim.state.player.autoSlash = true;
  sim.startRun(start);
  for (let tick = 1; tick <= ticks; tick++) {
    sim.step(bot.decide(sim.state));
    sim.drainEvents();
  }
  const tape = sim.takeTape();
  assert(tape);
  return { tape, outcome: outcomeOf(sim.state) };
}

/** What the state has got since: a skill that this run does not use, and the name of what he fights as. All the rest has to be the same
 * to the last digit. */
const SINCE = new Set(['thrust', 'moonLeft', 'thrustBuffer', 'hung', 'calling', 'vows']);
function serialize(key: string, value: unknown) {
  if (SINCE.has(key)) return undefined;
  if (value instanceof Map || value instanceof Set) return [...value];
  if (typeof value === 'number' && !Number.isFinite(value)) throw Error('Non-finite value at ' + key);
  return value;
}

function trace(tape: Uint8Array, collect: boolean) {
  const lines: string[] = [];
  const hash = createHash('sha256');
  const slash: number[] = [];
  const contacts: number[] = [];
  // Bind the counter to the actual run RNG, excluding the bot and independent scenery streams.
  const make = vi.spyOn(world, 'createWorld');
  const sim = createSim();
  const w = make.mock.results[0].value as world.World;
  make.mockRestore();
  const draws = new WeakMap<Rng, number>();
  const next = Rng.prototype.next;
  const spy = vi.spyOn(Rng.prototype, 'next').mockImplementation(function (this: Rng) {
    draws.set(this, (draws.get(this) ?? 0) + 1);
    return next.call(this);
  });
  try {
    const { state } = sim;
    const advance = openTape(sim, tape, seed, (input) => {
      const events = sim.drainEvents();
      for (const e of events) {
        if (e.type === 'slash') slash.push(state.tick);
        if (e.type === 'hit' && e.source === 'katana') contacts.push(state.tick);
      }
      const rng = { state: Reflect.get(w.rng, 'state'), draws: draws.get(w.rng) ?? 0 };
      assert(Number.isInteger(rng.state));
      const line = JSON.stringify({ input, events, rng, state }, serialize) + '\n';
      hash.update(line);
      if (collect) lines.push(line);
    });
    assert.equal(state.school, undefined);
    assert.equal(state.biome, start.biome);
    assert.equal(state.arms, start.arms);
    assert.equal(state.player.autoSlash, true);
    for (let tick = 1; tick <= ticks; tick++) {
      assert(advance(), 'Tape ended before tick ' + tick);
      assert.equal(state.tick, tick);
    }
    assert.equal(advance(), false);
    assert.equal(state.school, undefined);
    return {
      lines, traceSha256: hash.digest('hex'), outcome: outcomeOf(state),
      slashTicks: slash.slice(0, 3), katanaHitTicks: [...new Set(contacts)].slice(0, 3),
    };
  } finally {
    spy.mockRestore();
  }
}

it('reproduces the ordinary 09d97f4 tape at 60 Hz and checks the local Node scorer', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'hk-u01-'));
  try {
    const { code, name } = await bundleRules();
    const file = join(folder, 'rules.mjs');
    writeFileSync(file, code);
    const scorer = await import(/* @vite-ignore */ file);
    // Since then a tape also says, in front of everything else, what he fights as. The rest of it is byte for byte the same.
    const { tape: written, outcome } = record(), tape = new Uint8Array(readFileSync('docs/ue5/ordinary-12345.tape'));
    assert.deepEqual(written, Uint8Array.from([128, ...tape]));
    assert.equal(outcome.details.calling, 'sword');
    const save = process.env.HK_UE5_CAPTURE === '1';
    const { lines, ...first } = trace(tape, save);
    for (let i = 1; i < 3; i++) {
      const { lines: ignored, ...again } = trace(tape, false);
      assert.deepEqual(again, first, 'Replay ' + (i + 1));
    }
    assert.deepEqual(first.outcome, outcome);
    for (const one of [tape, written]) assert.deepEqual(scorer.replay(one, seed, ticks), outcome);
    assert.deepEqual(first.slashTicks, [247, 291, 315]);
    assert.deepEqual([outcome.wave, outcome.kills, outcome.points, outcome.time], [3, 77, 885, 60]);
    // The version that wrote the reference, and the one that plays it to the same end today. A new name here is a new version of the rules,
    // and the board needs the file of the old one until its last run is judged.
    const rules = '89316244f358ac4d', rulesSha256 = '89316244f358ac4d2075bbcb475ee6cf1c84197df76a07391b445863047bff09';
    const result = {
      revision: '09d97f40b903b91ea73883817802f3e9f656b5d9', rules, rulesSha256, rulesToday: name,
      ...start, autoSlash: true, hz: 60, ticks, tapeBytes: tape.length, tapeSha256: sha256(tape), ...first,
    };
    if (save) {
      const dir = 'artifacts/ue5/u01';
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, 'ordinary.tape'), tape);
      writeFileSync(join(dir, 'ticks.ndjson'), lines.join(''));
      writeFileSync(join(dir, 'ordinary.json'), JSON.stringify(result, serialize, 2) + '\n');
    }
    assert.deepEqual(JSON.parse(JSON.stringify(result, serialize)), JSON.parse(readFileSync('docs/ue5/ordinary-12345.json', 'utf8')));
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}, 60_000);

/** They are written by hand and compiled only where there is a C++ compiler. The web reader takes the same steps, so a tape that says
 * something else than its author meant shows up here as well. */
it('answers the short tapes of the native check as that expects its own reader to', () => {
  const source = readFileSync('scripts/ue5/native/tape.cpp', 'utf8');
  const [, broken] = /vector<Bytes>\{([\s\S]*?)\}\)\s*if \(Read\(Data\) != TapeResult::Invalid\)/.exec(source)!;
  const rows = [...broken.matchAll(/\{([\d, ]*)\}/g)].map(([, bytes]) => ({ bytes, budget: '3600', answer: 'Invalid' }));
  rows.push(...[...source.matchAll(/Read\(\{([\d, ]+)\}, (\d+)\) != TapeResult::(\w+)/g)].map(([, bytes, budget, answer]) => ({ bytes, budget, answer })));
  const answers: Record<string, string> = { 'not a tape': 'Invalid', 'the tape is too long': 'TooLong' };
  const counts: Record<string, number> = {};
  for (const { bytes, budget, answer } of rows) {
    const tape = Uint8Array.from(bytes.split(',').filter(Boolean), Number);
    // The desktop build knows only the swordsman, and turns down callings that the web may have.
    if (tape[0] > 128) continue;
    let said = 'End';
    try {
      replay(tape, seed, Number(budget));
    } catch (error) {
      said = answers[(error as Error).message];
    }
    assert.equal(said, answer, `{${bytes}}`);
    counts[answer] = (counts[answer] ?? 0) + 1;
  }
  assert.deepEqual(counts, { Invalid: 12, End: 2, TooLong: 1 });
});
