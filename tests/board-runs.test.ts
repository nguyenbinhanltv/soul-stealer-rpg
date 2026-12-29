/** What the board server takes for possible, held against whole runs of the game. The rest of it is in board.test.ts. */
import { expect, it } from 'vitest';
import { isPossible } from '../server/limits.ts';
import { BIOME_ORDER } from '../src/game/config';
import { playRun, type Skill } from './bot';

const SKILLS: Skill[] = [{ reaction: 0.42, awareness: 0.45 }, { reaction: 0.26, awareness: 0.8 }, { reaction: 0.1, awareness: 1 }];

it.each([0, 1, 2, 3, 4, 5])('the result that a real run comes to is always believed, run %i', (i) => {
  let doubted = '';
  playRun({
    seed: 40 + i,
    biome: BIOME_ORDER[i % 3],
    skill: SKILLS[i % 3],
    inspect: false,
    maxSeconds: 5400,
    onTick: ({ state: { wave, rank, stats, tick } }) => {
      if (tick % 30 !== 0) return;
      const result = { wave: wave.number, points: rank.points, kills: stats.kills, time: stats.time };
      if (!isPossible(result, stats.time)) doubted ||= JSON.stringify(result);
    },
  });
  expect(doubted).toBe('');
}, 60_000);
