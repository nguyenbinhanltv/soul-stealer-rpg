/** Kiếm Trận: taking up a formation, and what each of them does for the ronin while his blades are home. */
import { BELL, FORMATION_ORDER, GEESE, TICK } from './config';
import { Math } from './exact';
import { countDown } from './math';
import type { FormationId, FormationState, SimState } from './types';
import { emit, type World } from './world';

export function changeFormation(w: World): void {
  const { formation } = w.state;
  w.fan.before = formation.id;
  formation.id = FORMATION_ORDER[(FORMATION_ORDER.indexOf(formation.id) + 1) % FORMATION_ORDER.length];
  formation.time = 0;
  emit(w, { type: 'formation', formation: formation.id });
}

/** Enough blades are home, and form the ring. */
function ringed({ formation, blades }: Readonly<Pick<SimState, 'formation' | 'blades'>>): boolean {
  if (formation.id !== 'bell') return false;
  let home = 0;
  for (const { phase } of blades) if (phase === 'orbit') home++;
  return home >= BELL.needs;
}

/** After a blow the bell rests whatever the blades do, so changing back and forth gains nothing. But it closes only around a ring that is together. */
export function advanceFormation(w: World): void {
  const { formation } = w.state;
  formation.time += TICK;
  formation.turn += BELL.turn * TICK;
  formation.restLeft = Math.max(countDown(formation.restLeft), ringed(w.state) ? 0 : BELL.close);
  if (formation.restLeft > 0 || !formation.spent) return;
  formation.spent = false;
  emit(w, { type: 'bellReady' });
}

/** How fast he runs in each, as a multiple of his usual speed. */
const HASTE: Record<FormationId, number> = { peacock: 1, bell: 1, geese: GEESE.haste };
export const swiftness = (w: World) => HASTE[w.state.formation.id];

/** 0..1: how far the bell has recovered from the last blow. */
export const bellRested = ({ restLeft }: Readonly<FormationState>) => 1 - restLeft / BELL.rest;

/** 0..1: how far it has closed around him. A closed one takes the next blow. */
export const bellClosed = (state: Readonly<Pick<SimState, 'formation' | 'blades'>>) => (ringed(state) ? Math.max(0, 1 - state.formation.restLeft / BELL.close) : 0);

/** Kim Chung: the bell takes the blow that comes along this unit vector, if it can. It answers when the blades have their turn: see `ringOut`. */
export function takeBlow(w: World, dirX: number, dirZ: number): boolean {
  if (bellClosed(w.state) < 1) return false;
  const { formation, player } = w.state;
  formation.restLeft = BELL.rest;
  formation.spent = true;
  player.invulnLeft = Math.max(player.invulnLeft, BELL.cover);
  w.bell = { dirX, dirZ };
  return true;
}
