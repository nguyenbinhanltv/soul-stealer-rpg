/** What the region does with the skills of each calling besides the one that everybody has had from the start. zone.ts asks here, and
 * only for somebody who has them all (`Fighter.craft`). */
import type { Calling } from '../callings';
import type { Fighter, Hit } from '../hits';
import type { Stroke } from '../lords';
import type { Mob, Ring, Zone } from '../zone';
import type { Skill } from '../skills';
import type { Own, Seen } from './craft';
import { fist } from './fistRules';
import { seal } from './sealRules';
import { sword } from './swordRules';

/** Somebody with all skills of his calling. */
export type Adept = Fighter & { craft: Own };
/** A skill whose wind-up he still holds in a match, and the tick in which it goes on as its table has it. */
export type Held = { skill: string; began: number };
/** All of it is optional: what is left out changes nothing. Ticks are those of the zone, `z.t`. */
export type Rules = {
  /** A press that needs nobody's turn, for one that may come in the middle of a cut. True if that was all there is to do. */
  press?(z: Zone, p: Adept, skill: Skill): boolean;
  /** Uses a skill. He is free, and it has rested. */
  use?(z: Zone, p: Adept, skill: Skill): void;
  /** On every tick, before he does anything. */
  step?(z: Zone, p: Adept): void;
  /** Whether it is the move that takes him along on this tick, and not his feet. */
  carry?(z: Zone, p: Adept): boolean;
  /** Whether his arms are too busy to cut or to guard. */
  busy?(z: Zone, p: Adept): boolean;
  /** Whether he stops this blow, which he has neither dodged nor guarded. */
  wards?(z: Zone, p: Adept, m: Mob): boolean;
  /** What is left of a blow that hits him. */
  taken?(z: Zone, p: Adept, damage: number): number;
  /** Whether he goes on with what he does under a blow that would stop anybody else, even a heavy one. */
  firm?(z: Zone, p: Adept): boolean;
  /** He dashes, guards or is struck, and whatever had no effect yet comes to nothing. `skill` is what he had begun. */
  broken?(z: Zone, p: Adept, skill: string): void;
  /** He falls, staggers or dies. */
  down?(z: Zone, p: Adept): void;
  /** He is taken out of the world, for good or for a lesson, a dungeon or a match. Nothing of what he was at goes on without him, or
   * once he is back. */
  left?(z: Zone, p: Adept): void;
  /** A blow of his has done some damage. */
  landed?(z: Zone, p: Adept, m: Mob, hit: Hit): void;
  /** He has guarded or dodged a blow in the last moment. */
  answered?(z: Zone, p: Adept, how: 'guard' | 'dodge'): void;
  /** An enemy he has struck is gone. */
  felled?(z: Zone, p: Adept, lord: boolean): void;
  /** Whom a beat of this circle strikes besides those who stand in it. */
  beats?(z: Zone, p: Adept, r: Ring, inside: readonly Mob[]): Mob[];
  /** What his page has to know. */
  seen?(z: Zone, p: Adept): Seen;
  /** What the others in a match see coming from his skills, exactly where it will strike. `held` is the one he winds up. */
  signs?(z: Zone, p: Adept, held?: Held): Stroke[];
  /** The pose in which the others see him, if it is not the one he is in. */
  pose?(z: Zone, p: Adept): { anim: string; until: number } | undefined;
};

const rules: Record<Calling, Rules> = { sword, fist, seal };
export const isAdept = (p: Fighter): p is Adept => !!p.craft;
type Hook = keyof Rules;
type Rest<K extends Hook> = Required<Rules>[K] extends (z: Zone, p: Adept, ...rest: infer R) => unknown ? R : never;
type Answer<K extends Hook> = ReturnType<Required<Rules>[K]>;
/** Asks the rules of his calling. No answer from them, or for somebody who has only the first skill. */
export function ask<K extends Hook>(hook: K, z: Zone, p: Fighter, ...rest: Rest<K>): Answer<K> | undefined {
  if (!isAdept(p)) return;
  const rule = rules[p.calling][hook] as ((z: Zone, p: Adept, ...rest: Rest<K>) => Answer<K>) | undefined;
  return rule?.(z, p, ...rest);
}
