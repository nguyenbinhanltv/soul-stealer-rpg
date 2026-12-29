/** An endless run has to tell a beginner from an expert. */
import { expect, it } from 'vitest';
import { BIOME_ORDER } from '../src/game/config';
import { playRun, type Skill } from './bot';

const RUNS = 12;
/** It measures how hard the game is, not how busy the machine is. */
const PATIENCE = 300_000;
/** Slow and inattentive, and the opposite. */
const BEGINNER: Skill = { reaction: 0.42, awareness: 0.45 };
const EXPERT: Skill = { reaction: 0.16, awareness: 0.97 };

const play = (skill: Skill, i: number, waves?: number) => playRun({ seed: 900 + i, biome: BIOME_ORDER[i % 3], skill, waves, maxSeconds: 5400, inspect: false }).wave;
/** The wave in which half of the runs have ended. */
function reach(skill: Skill): number {
  const waves = Array.from({ length: RUNS }, (_, i) => play(skill, i));
  return waves.sort((a, b) => a - b)[RUNS / 2];
}
/** Whether `reach` is further than this wave. It is as soon as half of the runs are past it, wherever they end and whatever the others do. */
function passes(skill: Skill, wave: number): boolean {
  let past = 0;
  for (let i = 0; i < RUNS && past < RUNS / 2; i++) if (play(skill, i, wave) > wave) past++;
  return past === RUNS / 2;
}

it('takes a beginner past the first wardens, and an expert much further', () => {
  const beginner = reach(BEGINNER);
  console.log(`in the middle of ${RUNS} runs a beginner falls in wave ${beginner}`);
  expect(beginner).toBeGreaterThan(8);
  expect(passes(EXPERT, beginner + 5), `an expert past wave ${beginner + 5}`).toBe(true);
}, PATIENCE);
