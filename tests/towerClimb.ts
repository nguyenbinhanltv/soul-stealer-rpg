/** Ordinary client controls only. The board chooses the route from the ticket. */
import { outcomeOf } from '../src/game/replay';
import { createSim } from '../src/game/sim';
import { recorded } from '../src/game/tape';
import type { BiomeId, CallingId } from '../src/game/types';
import type { Site } from '../src/game/workshops/types';
import { botFor } from './bot';

export const journeys = [
  { seed: 321, calling: 'sword', site: 'drum' },
  { seed: 322, calling: 'fist', site: 'puppet' },
  { seed: 324, calling: 'seal', site: 'kiln' },
  { seed: 327, calling: 'seal', site: 'paper' },
] as const;

interface Settings {
  seed: number;
  calling: CallingId;
  biome?: BiomeId;
}

export function climb({ seed, calling, biome = 'summer' }: Settings, until = 11) {
  const client = recorded(createSim());
  const bot = botFor(calling, seed, { reaction: 0.1, awareness: 1 });
  client.startRun({ seed, calling, biome, arms: 'pair' });
  const { state } = client;
  const entered: number[] = [];
  const sites: Site[] = [];
  let checkpoint = null;
  let at = 0;
  let resumed = false;
  while (state.phase === 'playing' && state.wave.number < until && state.tick < 60 * 3600) {
    client.step(bot.decide(state));
    client.drainEvents();
    if (entered[state.wave.number] === undefined) {
      entered[state.wave.number] = state.tick;
      if (state.wave.number % 5 === 1 && state.workshop?.site) sites.push(state.workshop.site);
    }
    if (state.wave.number === 8 && !checkpoint && state.workshop?.casts.length) {
      checkpoint = client.snapshotTape();
      at = state.tick;
      if (!checkpoint) throw Error('missing tower snapshot');
      const next = client.resumeTape(checkpoint, seed);
      while (next()) client.drainEvents();
      if (state.tick !== at || state.workshop?.site !== sites[0]) throw Error('different tower after restoring');
      resumed = true;
    }
  }
  const tape = client.takeTape();
  if (!tape) throw Error('ordinary Tower did not produce a tape');
  return {
    tape,
    site: sites[0],
    sites,
    ended: state.phase === 'dead',
    entered,
    at,
    resumed,
    tick: state.tick,
    outcome: outcomeOf(state),
  };
}
