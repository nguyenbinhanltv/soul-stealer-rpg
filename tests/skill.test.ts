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

/** The wave in which half of the runs have ended. */
function reach(skill: Skill): number {
  const waves = Array.from({ length: RUNS }, (_, i) => playRun({ seed: 900 + i, biome: BIOME_ORDER[i % 3], skill, maxSeconds: 5400, inspect: false }).wave);
  return waves.sort((a, b) => a - b)[RUNS / 2];
}

it('takes a beginner past the first wardens, and an expert much further', () => {
  const beginner = reach(BEGINNER);
  const expert = reach(EXPERT);
  console.log(`in the middle of ${RUNS} runs a beginner falls in wave ${beginner}, an expert in wave ${expert}`);
  expect(beginner).toBeGreaterThan(8);
  expect(expert).toBeGreaterThan(beginner + 5);
}, PATIENCE);
