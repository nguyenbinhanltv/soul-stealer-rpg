import type { BladeArchetype, DamageSource } from './types';

/** What a blow of a skill does, for whoever has no sword that would do it. `power` is times the damage of a first blow, and `push` is for something as light as a husk. */
export interface Force {
  readonly power: number;
  readonly push: number;
  readonly stagger: number;
  readonly poise: number;
  readonly source: DamageSource;
  /** What it undoes: see counters.ts. */
  readonly family?: BladeArchetype;
  readonly lifts?: true;
  /** Nothing could follow it, not even for a lord on his knees. */
  readonly last?: true;
}
export const force = (source: DamageSource, power: number, push: number, stagger: number, poise: number, more: Pick<Force, 'family' | 'lifts' | 'last'> = {}): Force => ({ source, power, push, stagger, poise, ...more });
