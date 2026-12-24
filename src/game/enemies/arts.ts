/**
 * Once his lantern burns red, the warden plants his sword and asks the season
 * for its own weapon: a figure drawn on the pond, three times over. Every
 * figure leaves room to stand in, and he is wide open while it lasts.
 */
import { ARENA, TICK } from '../config';
import { Math } from '../exact';
import { covers, isDue, paint } from '../hazards';
import { length, TAU } from '../math';
import type { BiomeId, TelegraphState } from '../types';
import { emit, type Enemy, type World } from '../world';
import { hurtPlayer } from './common';

/** Seconds from the start of the attack to the first figure, which is when the sword goes in, and between figures. */
const FIRST = 0.18;
const EVERY = 0.82;
const ROUNDS = 3;
/** How long a figure can be seen before it strikes. Hardly longer than the time between two, so only one has to be read at once. */
const NOTICE = 0.86;

/** Petals in a ring round the ronin, then one over his heart with a wider ring, then the first again. */
const BLOSSOM = { radius: 1.75, near: { petals: 5, at: 2.95 }, far: { petals: 6, at: 5 }, heart: 2.2 };
/** Rows of bamboo across the whole pond. Every figure lies another way, like the three ways of a woven basket. */
const BAMBOO = { rows: 2, apart: 3.7, width: 1.6, shortest: 2 };
/** Cuts that all cross where he stands. */
const CUTS = { counts: [2, 3, 4], width: 1.5, reach: 10 };
/** The arms of a snow crystal that turns by half a step between figures. */
const CRYSTAL = { arms: 6, halfAngle: 0.25, radius: 13 };

/** The attack ends this long after the last figure has struck. */
export const ART_TIME = FIRST + EVERY * (ROUNDS - 1) + NOTICE + 0.52;

type Draw = (w: World, warden: Enemy, round: number, angle: number) => void;

function petals(w: World, warden: Enemy, count: number, at: number, start: number): void {
  const { player } = w.state;
  for (let i = 0; i < count; i++) {
    const angle = start + (i / count) * TAU;
    const x = player.x + Math.sin(angle) * at;
    const z = player.z + Math.cos(angle) * at;
    if (length(x, z) < ARENA.radius) paint(w, warden, 'circle', x, z, angle, BLOSSOM.radius, NOTICE);
  }
}

/** From rim to rim along a line through (x, z), but no further than `reach` each way. Returns null where the line only grazes the pond. */
function chord(x: number, z: number, facing: number, reach: number): { x: number; z: number; length: number } | null {
  const dx = Math.sin(facing);
  const dz = Math.cos(facing);
  const along = x * dx + z * dz;
  const square = along * along - x * x - z * z + ARENA.radius * ARENA.radius;
  if (square <= 0) return null;
  const half = Math.sqrt(square);
  const back = Math.min(reach, half + along);
  const ahead = Math.min(reach, half - along);
  return { x: x - dx * back, z: z - dz * back, length: back + ahead };
}

const DRAWS: Record<BiomeId, Draw> = {
  spring(w, warden, round, angle) {
    const { player } = w.state;
    const wide = round % 2 === 1;
    if (wide) paint(w, warden, 'circle', player.x, player.z, angle, BLOSSOM.heart, NOTICE);
    const { petals: count, at } = wide ? BLOSSOM.far : BLOSSOM.near;
    petals(w, warden, count, at, angle);
  },
  summer(w, warden, round) {
    const { player } = w.state;
    const { rows, apart, width, shortest } = BAMBOO;
    // The first figure runs away from the warden, so he sees it coming down the rows. He stands still, so the ways keep their angles.
    const facing = warden.facing + (round * Math.PI) / ROUNDS;
    // The middle row always runs through him.
    for (let i = -rows; i <= rows; i++) {
      const row = chord(player.x + Math.cos(facing) * i * apart, player.z - Math.sin(facing) * i * apart, facing, Infinity);
      if (row && row.length > shortest) paint(w, warden, 'line', row.x, row.z, facing, row.length, NOTICE, Math.PI, width);
    }
  },
  autumn(w, warden, round, angle) {
    const { player } = w.state;
    const count = CUTS.counts[round];
    for (let i = 0; i < count; i++) {
      const facing = angle + (i / count) * Math.PI;
      const cut = chord(player.x, player.z, facing, CUTS.reach);
      if (cut) paint(w, warden, 'line', cut.x, cut.z, facing, cut.length, NOTICE, Math.PI, CUTS.width);
    }
  },
  winter(w, warden, round) {
    const { arms, halfAngle, radius } = CRYSTAL;
    // The first figure points an arm at him, so nobody is safe by luck.
    const start = warden.facing + (round % 2 ? Math.PI / arms : 0);
    for (let i = 0; i < arms; i++) paint(w, warden, 'sector', warden.x, warden.z, start + (i / arms) * TAU, radius, NOTICE, halfAngle);
  },
};

/** Strikes with every figure whose time has come. However many parts of it cover him, it hits or is dodged once. */
function strikeDue(w: World, warden: Enemy, season: BiomeId): void {
  let struck: TelegraphState[] | null = null;
  let caught = false;
  for (const figure of w.state.telegraphs) {
    if (figure.ownerId !== warden.id || !isDue(figure)) continue;
    (struck ??= []).push(figure);
    caught ||= covers(w, figure);
  }
  if (!struck) return;
  const { telegraphs } = w.state;
  let kept = 0;
  for (const figure of telegraphs) if (!struck.includes(figure)) telegraphs[kept++] = figure;
  telegraphs.length = kept;
  emit(w, { type: 'artStrike', season, x: warden.x, z: warden.z, figures: struck });
  if (caught) hurtPlayer(w, warden);
}

/** Runs while the attack lasts. Returns how many figures have been drawn so far. */
export function performArt(w: World, warden: Enemy, season: BiomeId, drawn: number): number {
  strikeDue(w, warden, season);
  if (drawn >= ROUNDS || warden.animTime + TICK / 2 < FIRST + drawn * EVERY) return drawn;
  DRAWS[season](w, warden, drawn, w.rng.range(0, TAU));
  emit(w, { type: 'artDraw', season, round: drawn, enemyId: warden.id, x: warden.x, z: warden.z });
  return drawn + 1;
}
