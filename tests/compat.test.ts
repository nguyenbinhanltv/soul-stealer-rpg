/** What he has saved goes on working after a release that changes the rules of the Tower. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { bundleRules } from '../scripts/rules';
import { checkpoint, saveCheckpoint } from '../src/engine/checkpoint';
import { recorded } from '../src/game/tape';
import { createSim } from '../src/game/sim';
import { compatible, TODAY } from '../src/storage/compat';
import { Bot } from './bot';

/** The version that the players had until Xuyên Vân came. */
const BEFORE = '89316244f358ac4d';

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
  for (const name of [TODAY, BEFORE, '94cc84aa8d26f7fe', 'dde75c490a95143d']) expect(compatible(name, TODAY)).toBe(true);
  expect(compatible('0123456789abcdef', TODAY)).toBe(false);
  // A page from before does not know the skill, and must not play a tape that has it.
  expect(compatible(TODAY, BEFORE)).toBe(false);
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
