/**
 * Độ Kiếp, the ordeal. Whoever rises to a new rank is tried by heaven for it. Once the last foe of the wave has fallen the clouds close
 * over the pond, and lightning comes down on him, one bolt after another and a great one at the end, one more for every rank. The circle
 * that shows where goes with him until shortly before, so walking alone will not save him from the great one: he can dash out from under
 * it, or hold up his sword to it, see bolts.ts. Heaven wants to see him stronger, not dead, so it leaves him his last breath, and gives
 * back most of what it has taken. Whoever has not been touched once is tempered as if he had survived another wave.
 */
import { comeDown } from './bolts';
import { ARENA, ORDEAL, STORM, TICK } from './config';
import { Math } from './exact';
import { erase, isDue, paint, wipe } from './hazards';
import { clamp, length, lerp, TAU } from './math';
import { temper } from './progression';
import type { TelegraphState } from './types';
import { healPlayer } from './vitals';
import { emit, nextId, type Ordeal, type World } from './world';

/** 0 for the first rank, 1 from the one on that brings the most bolts. */
const severity = (rank: number) => clamp((rank - 1) / (ORDEAL.bolts.most - ORDEAL.bolts.first), 0, 1);

const between = ([first, last]: readonly [number, number], rank: number) => lerp(first, last, severity(rank));

/** The wave is over. If he has risen meanwhile, the next one waits until heaven is done with him. */
export function beginOrdeal(w: World): boolean {
  const { director, state } = w;
  const rank = director.trial;
  if (rank === 0) return false;
  director.trial = 0;
  const bolts = Math.min(ORDEAL.bolts.most, ORDEAL.bolts.first + rank - 1);
  state.ordeal = { rank, phase: 'gathers', time: 0, bolts, fates: [], ownerId: nextId(w), sent: 0, left: 0, marks: [], touched: false, wounds: 0 };
  emit(w, { type: 'ordeal', rank, bolts });
  return true;
}

function enter(ordeal: Ordeal, phase: Ordeal['phase']): void {
  ordeal.phase = phase;
  ordeal.time = 0;
}

// --- Bolts ------------------------------------------------------------------------

function mark(w: World, ordeal: Ordeal, x: number, z: number, radius: number, notice: number): TelegraphState {
  const most = ARENA.radius - 0.5;
  const inside = Math.min(1, most / Math.max(1e-6, length(x, z)));
  return paint(w, { id: ordeal.ownerId }, 'circle', x * inside, z * inside, 0, radius, notice);
}

/** The next bolt sets out for him, and later on others beside it, so that he has to look where he goes. */
function send(w: World, ordeal: Ordeal): void {
  const { player } = w.state;
  const { great, notice, radius, strays, every } = ORDEAL;
  const last = ordeal.sent === ordeal.bolts - 1;
  const { rank } = ordeal;
  ordeal.sent++;
  ordeal.marks.push(mark(w, ordeal, player.x, player.z, last ? great.radius : radius, last ? great.notice : between(notice, rank)));
  // The great one comes alone, and after a breath.
  ordeal.left = ordeal.sent === ordeal.bolts - 1 ? between(notice, rank) + great.waits : between(every, rank);
  if (last) return;
  const count = Math.round(between(strays.count, rank));
  const start = w.rng.range(0, TAU);
  for (let i = 0; i < count; i++) {
    const angle = start + (i / count) * TAU + w.rng.range(-0.4, 0.4);
    const away = w.rng.range(strays.away[0], strays.away[1]);
    mark(w, ordeal, player.x + Math.sin(angle) * away, player.z + Math.cos(angle) * away, radius, between(notice, rank) + strays.after);
  }
}

/** Until shortly before it falls, the circle goes where he goes. */
function follow(w: World, { marks }: Ordeal): void {
  const { player } = w.state;
  const step = ORDEAL.follows * TICK;
  for (const warning of marks) {
    if (warning.duration - warning.time <= ORDEAL.locks) continue;
    const dx = player.x - warning.x;
    const dz = player.z - warning.z;
    const share = Math.min(1, step / Math.max(1e-6, length(dx, dz)));
    warning.x += dx * share;
    warning.z += dz * share;
  }
}

function strike(w: World, ordeal: Ordeal): void {
  // Whatever falls may wipe other warnings, so the list is not walked meanwhile.
  const isReady = (warning: TelegraphState) => warning.ownerId === ordeal.ownerId && isDue(warning);
  for (let warning = w.state.telegraphs.find(isReady); warning; warning = w.state.telegraphs.find(isReady)) {
    const place = ordeal.marks.indexOf(warning);
    const great = place >= 0 && ordeal.fates.length === ordeal.bolts - 1;
    const { hp } = w.state.player;
    const fate = comeDown(w, warning, great ? ORDEAL.great.harm : STORM.harm, great, true);
    if (fate === 'struck') ordeal.touched = true;
    ordeal.wounds += Math.max(0, hp - w.state.player.hp);
    if (place < 0) continue;
    ordeal.marks.splice(place, 1);
    ordeal.fates.push(fate);
  }
}

// --- Its course -------------------------------------------------------------------

function finish(w: World, ordeal: Ordeal): void {
  wipe(w, ordeal.ownerId);
  enter(ordeal, 'passes');
  const caught = ordeal.fates.filter((fate) => fate === 'caught').length;
  const flawless = !ordeal.touched;
  if (flawless) temper(w);
  healPlayer(w, ordeal.wounds * ORDEAL.mends);
  emit(w, { type: 'ordealPassed', rank: ordeal.rank, caught, bolts: ordeal.bolts, flawless });
}

/** Runs at the pace of the enemies, so still water holds it back as well. */
export function advanceOrdeal(w: World): void {
  const { state } = w;
  const { ordeal, phase } = state;
  if (!ordeal) return;
  if (phase !== 'playing') {
    for (const warning of ordeal.marks) erase(w, warning);
    ordeal.marks.length = 0;
    return;
  }
  ordeal.time += TICK;
  switch (ordeal.phase) {
    case 'gathers':
      if (ordeal.time >= ORDEAL.gathers) enter(ordeal, 'falls');
      return;
    case 'falls':
      follow(w, ordeal);
      strike(w, ordeal);
      if (ordeal.fates.length === ordeal.bolts) {
        finish(w, ordeal);
        return;
      }
      ordeal.left -= TICK;
      if (ordeal.left <= 0 && ordeal.sent < ordeal.bolts) send(w, ordeal);
      return;
    case 'passes':
      if (ordeal.time >= ORDEAL.passes) state.ordeal = null;
  }
}
