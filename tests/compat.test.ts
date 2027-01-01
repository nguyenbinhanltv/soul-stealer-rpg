/** What he has saved goes on working after a release that changes the rules of the Tower. */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { bundleRules } from '../scripts/rules';
import { checkpoint, isOutgrown, saveCheckpoint } from '../src/engine/checkpoint';
import { journal } from '../src/engine/history';
import { CALLING_ORDER } from '../src/game/config';
import { outcomeOf, replay, type Outcome } from '../src/game/replay';
import { createSim } from '../src/game/sim';
import { openTape, recorded } from '../src/game/tape';
import type { SimState } from '../src/game/types';
import { BEFORE_STILLS as STILLS, compatible, playsOn, pondRoute, TODAY } from '../src/storage/compat';
import { slots } from '../src/storage/database';
import { importProfile, portable } from '../src/storage/portable';
import { Bot, IDLE } from './bot';

/** The version that the players had until Xuyên Vân came, the one after it, whose runs did not say what somebody fights as, and the
 * last one that knew nobody but the swordsman, the one that knew the fist fighter but not the master of seals, and the one before
 * the three were brought to the same height, and the last one without the rules of Tầng Kiếp. */
const BEFORE = '89316244f358ac4d';
const UNCALLED = '9c36874c0c1a41bb';
const ALONE = '84c39c1f8b024c87';
const TWO = '35b9a53319686d38';
const UNEVEN = 'd5badad1fdf97854';
const UNVOWED = 'f3ea2280a1eac9da';

beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  });
});
afterEach(() => vi.unstubAllGlobals());

it('knows the name of the rules, so that nobody gives them a new one without a thought for what is saved', async () => {
  const { name } = await bundleRules();
  expect(name, 'src/game has changed. See src/storage/compat.ts for what to do about runs that are saved.').toBe(TODAY);
}, 60_000);

it('takes what the versions before have saved, and nothing it does not know', () => {
  const before = [UNVOWED, UNEVEN, TWO, ALONE, UNCALLED, BEFORE, '94cc84aa8d26f7fe', 'dde75c490a95143d'];
  for (const name of [TODAY, ...before]) expect(compatible(name, TODAY)).toBe(true);
  // The two others grow as they do since this version, so what they have saved goes no further back.
  for (const calling of ['fist', 'seal']) for (const name of [TODAY, ...before]) expect(compatible(name, TODAY, calling)).toBe(name === TODAY);
  // Tầng Kiếp is weighed anew from version to version, whoever swears.
  for (const calling of CALLING_ORDER) for (const name of [TODAY, ...before]) expect(compatible(name, TODAY, calling, ['frail'])).toBe(name === TODAY);
  expect(compatible('0123456789abcdef', TODAY)).toBe(false);
  expect(pondRoute(TODAY)).toBeUndefined();
  for (const old of [...before, '8e16d7ad11f40890', '7a7915834d36fda6', '8759124fc18bcfa1']) expect(pondRoute(old)).toBe('pond');
  // A page from before does not know the skill or the callings, and must not play a tape that has them.
  for (const name of before) expect(compatible(TODAY, name)).toBe(false);
});

it('keeps the swordsman on the preceding pond rules, including sworn runs on this release, and nobody else', () => {
  for (const calling of CALLING_ORDER) {
    const his = calling === 'sword';
    for (const vows of [[], ['frail']]) expect(compatible(STILLS, TODAY, calling, vows)).toBe(his);
    expect(compatible('8759124fc18bcfa1', TODAY, calling)).toBe(his);
    expect(compatible('8759124fc18bcfa1', TODAY, calling, ['frail'])).toBe(his);
    expect(compatible(TODAY, '8759124fc18bcfa1', calling)).toBe(false);
    expect(compatible('7a7915834d36fda6', TODAY, calling)).toBe(his);
    expect(compatible('7a7915834d36fda6', TODAY, calling, ['soulless', 'frail', 'hunted'])).toBe(his);
    expect(compatible('7a7915834d36fda6', '0123456789abcdef', calling, ['frail'])).toBe(false);
    expect(compatible('7a7915834d36fda6', '8e16d7ad11f40890', calling)).toBe(false);
    expect(compatible(TODAY, '7a7915834d36fda6', calling)).toBe(false);
    expect(compatible('8e16d7ad11f40890', TODAY, calling)).toBe(his);
    expect(compatible('8e16d7ad11f40890', TODAY, calling, ['frail'])).toBe(his);
    expect(compatible('8e16d7ad11f40890', '0123456789abcdef', calling, ['frail'])).toBe(false);
    expect(compatible(TODAY, '8e16d7ad11f40890', calling)).toBe(false);
  }
});

it('goes on with a run that the version before has left unfinished', () => {
  const sim = recorded(createSim());
  sim.startRun({ seed: 31, biome: 'summer', arms: 'pair' });
  const bot = new Bot(31);
  for (let i = 0; i < 1200; i++) {
    sim.step(bot.decide(sim.state));
    sim.drainEvents();
  }
  expect(saveCheckpoint(BEFORE, sim.state, sim.snapshotTape())).toBe(true);
  const saved = checkpoint(TODAY);
  expect(saved).toMatchObject({ seed: 31, ticks: 1200 });

  const again = recorded(createSim());
  const next = again.resumeTape(Uint8Array.from(atob(saved!.tape), (c) => c.charCodeAt(0)), saved!.seed);
  while (next()) again.drainEvents();
  expect(JSON.stringify(again.state)).toBe(JSON.stringify(sim.state));
});

/** What the state has got since those versions. All the rest has to be the same to the last digit. */
const SINCE = new Set(['calling', 'thrust', 'thrustLeft', 'thrustBuffer', 'moonLeft', 'hung', 'aftershock', 'twinforce', 'gather', 'eye', 'vows']);
const print = (state: SimState) =>
  createHash('sha256')
    .update(
      JSON.stringify(state, (key, value) => {
        if (SINCE.has(key)) return undefined;
        if (value instanceof Map || value instanceof Set) return [...value];
        return typeof value === 'number' && !Number.isFinite(value) ? String(value) : value;
      }),
    )
    .digest('hex');
const bytesOf = (tape: string) => Uint8Array.from(atob(tape), (c) => c.charCodeAt(0));

/**
 * The file with his saves as each of these versions has really written it, by its own code: a run left on its second floor, and in
 * the journal the same run played to its end. Beside it stands what that version had come to at both moments.
 */
type Kept = { rules: string; saved: { ticks: number; state: string }; end: { ticks: number; state: string; outcome: Outcome }; file: string };

const keptBy = (name: string) => JSON.parse(readFileSync(new URL(`./fixtures/kept/${name}.json`, import.meta.url), 'utf8')) as Kept;

it('opens a file with a run of the fist fighter from before, and leaves that run alone', async () => {
  await importProfile(keptBy(TWO).file, TODAY);
  expect(checkpoint(TODAY)).toBeNull();
  const [run] = journal().entries;
  expect(run).toMatchObject({ rules: TWO, details: { calling: 'fist' } });
  expect(compatible(run.rules, TODAY, 'fist')).toBe(false);
});

it('tells him of a run in which he has pressed Q before it became another skill, and leaves it alone', async () => {
  const kept = keptBy(UNCALLED);
  await importProfile(kept.file, TODAY);
  expect([checkpoint(TODAY), isOutgrown(TODAY)]).toEqual([null, false]);
  // In a browser it has been lying there all the time.
  const { extra } = JSON.parse(kept.file) as { extra: Record<string, string> };
  localStorage.setItem(slots[0], extra[slots[0]]);
  expect([checkpoint(TODAY), isOutgrown(TODAY), isOutgrown(TODAY, 1)]).toEqual([null, true, false]);
  const [run] = journal().entries;
  expect([compatible(run.rules, TODAY), playsOn(run, TODAY)]).toEqual([true, false]);
});

it('goes on with one of the swordsman in which nobody had pressed it, whatever he presses from then on', () => {
  for (const calling of CALLING_ORDER) {
    const sim = recorded(createSim());
    sim.startRun({ seed: 8, calling });
    const play = (from: number, input = {}) => {
      for (let i = from; i < from + 600; i++) {
        sim.step({ ...IDLE, moveX: i % 200 < 100 ? 1 : -1, ...input });
        sim.drainEvents();
      }
      const { tape } = (saveCheckpoint(STILLS, sim.state, sim.snapshotTape()), JSON.parse(localStorage.getItem(slots[0])!) as { tape: string });
      return tape;
    };
    const first = play(0);
    if (calling !== 'sword') {
      // They are stronger or weaker than they were, whatever has been pressed.
      expect([playsOn({ rules: STILLS, tape: first }, TODAY, calling), checkpoint(TODAY), isOutgrown(TODAY)]).toEqual([false, null, true]);
      continue;
    }
    expect([playsOn({ rules: STILLS, tape: first }, TODAY, calling, ['frail']), checkpoint(TODAY)?.since]).toEqual([true, TODAY]);
    const then = play(600, { thrust: true });
    expect([playsOn({ rules: STILLS, tape: then }, TODAY, calling), playsOn({ rules: STILLS, since: TODAY, tape: then }, TODAY, calling)]).toEqual([false, true]);
    expect(checkpoint(TODAY)).toMatchObject({ ticks: 1200, calling });
  }
  expect(playsOn({ rules: STILLS, tape: 'no tape' }, TODAY)).toBe(false);
  expect(playsOn({ rules: STILLS }, TODAY)).toBe(false);
});

it.each([BEFORE, ALONE, UNEVEN, UNVOWED])('opens a file that %s has written of the swordsman, and goes on from there to the same end', async (name) => {
  const kept = keptBy(name);
  await importProfile(kept.file, TODAY);
  const saved = checkpoint(TODAY)!;
  expect(saved).toMatchObject({ rules: name, ticks: kept.saved.ticks, calling: 'sword' });

  const sim = recorded(createSim());
  const next = sim.resumeTape(bytesOf(saved.tape), saved.seed);
  while (next()) sim.drainEvents();
  expect([sim.state.tick, print(sim.state)]).toEqual([kept.saved.ticks, kept.saved.state]);

  const [run] = journal().entries;
  expect(run).toMatchObject({ rules: name, wave: kept.end.outcome.wave, details: { calling: 'sword' } });
  expect(replay(bytesOf(run.tape!), run.seed, run.ticks)).toMatchObject(kept.end.outcome);
  // The rest of it, by the same hand. The recorder rounds the stick towards the middle, so it has to be pushed a hair further.
  const hair = 1 + 1e-9;
  const other = createSim();
  const play = openTape(other, bytesOf(run.tape!), run.seed, (input) => {
    if (other.state.tick > saved.ticks) sim.step({ ...input, moveX: input.moveX * hair, moveZ: input.moveZ * hair });
    sim.drainEvents();
  });
  while (play()) other.drainEvents();
  expect([sim.state.tick, print(sim.state)]).toEqual([kept.end.ticks, kept.end.state]);
  expect(outcomeOf(sim.state)).toMatchObject(kept.end.outcome);

  // What is written down from here on says whose it is, and is a run of today.
  const tape = sim.takeTape()!;
  expect(replay(tape, run.seed, run.ticks)).toEqual(outcomeOf(sim.state));
  expect(() => replay(Uint8Array.from([128 + CALLING_ORDER.length, ...tape.slice(1)]), run.seed, run.ticks)).toThrow('not a tape');
});

it('keeps what he fights as with an unfinished run, and opens none of somebody it does not know', async () => {
  const sim = recorded(createSim());
  sim.startRun({ seed: 31, biome: 'summer', calling: 'sword' });
  for (let i = 0; i < 60; i++) sim.step(new Bot(31).decide(sim.state));
  expect(saveCheckpoint(TODAY, sim.state, sim.snapshotTape())).toBe(true);
  expect(checkpoint(TODAY)).toMatchObject({ calling: 'sword', ticks: 60 });
  const raw = localStorage.getItem(slots[0])!;
  localStorage.setItem(slots[0], raw.replace('"sword"', '"nobody"'));
  expect(checkpoint(TODAY)).toBeNull();
  // A file that has one is no worse for the rest that is in it.
  await expect(importProfile(portable(), TODAY)).resolves.toBeUndefined();
});
