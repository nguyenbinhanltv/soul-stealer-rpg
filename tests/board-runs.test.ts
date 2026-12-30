/** What the board server takes for possible, held against whole runs of the game. The rest of it is in board.test.ts. */
import { expect, it } from 'vitest';
import { isPossible } from '../server/limits.ts';
import { CALLINGS, isCalling, readSelf, selfOf, VOWS } from '../server/protocol.ts';
import { BIOME_ORDER, CALLING_ORDER, OATH_ORDER } from '../src/game/config';
import { vowsOf } from '../src/game/vows';
import { playRun, type Skill } from './bot';

const SKILLS: Skill[] = [{ reaction: 0.42, awareness: 0.45 }, { reaction: 0.26, awareness: 0.8 }, { reaction: 0.1, awareness: 1 }];

it('knows all the callings of the rules by their names, and the names do for a board', () => {
  expect(CALLINGS).toEqual(CALLING_ORDER);
  expect(['fist', 'seal', 'archer', '', null, ['sword']].map(isCalling)).toEqual([true, true, false, false, false, false]);
  // They stand before a colon in store.ts, and a server from before there were any must not take them for a week or a day.
  for (const name of CALLINGS) expect(name).toMatch(/^(?!day)[a-z]+$/);
});

it('knows the rules of Tầng Kiếp by their names as well, in the order of the rules', () => {
  expect(VOWS).toEqual(OATH_ORDER);
  expect(selfOf('fist', ['soulless', 'hunted'])).toBe('fist-soulless-hunted');
  for (const calling of CALLINGS) for (let mark = 0; mark < 8; mark++) expect(readSelf(selfOf(calling, vowsOf(mark)))).toEqual({ calling, vows: vowsOf(mark) });
  expect(['sword-hunted-frail', 'sword-', 'sword-swift', '', null, 7].map(readSelf)).toEqual(Array(6).fill(null));
});

it.each(CALLINGS.flatMap((calling) => [1, 3, 5, 7].map((mark) => [calling, mark] as const)))('believes the result of the %s who has sworn as well, rules %i', (calling, mark) => {
  let doubted = '';
  playRun({
    seed: 60 + mark,
    calling,
    vows: vowsOf(mark),
    skill: SKILLS[2],
    inspect: false,
    maxSeconds: 5400,
    onTick: ({ state: { wave, rank, stats, tick } }) => {
      if (tick % 30 !== 0) return;
      const result = { wave: wave.number, points: rank.points, kills: stats.kills, time: stats.time };
      if (!isPossible(result, stats.time, calling, true)) doubted ||= JSON.stringify(result);
    },
  });
  expect(doubted).toBe('');
}, 60_000);

it.each(CALLINGS.flatMap((calling) => [0, 1, 2, 3, 4, 5].map((i) => [calling, i] as const)))('the result that a real run of the %s comes to is always believed, run %i', (calling, i) => {
  let doubted = '';
  playRun({
    seed: 40 + i,
    calling,
    biome: BIOME_ORDER[i % 3],
    skill: SKILLS[i % 3],
    inspect: false,
    maxSeconds: 5400,
    onTick: ({ state: { wave, rank, stats, tick } }) => {
      if (tick % 30 !== 0) return;
      const result = { wave: wave.number, points: rank.points, kills: stats.kills, time: stats.time };
      if (!isPossible(result, stats.time, calling)) doubted ||= JSON.stringify(result);
    },
  });
  expect(doubted).toBe('');
}, 60_000);
