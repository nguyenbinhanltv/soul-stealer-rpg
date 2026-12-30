import { flags } from '../flags';
import type { Hero } from '../world/build';
import { enabled } from '../world/journey';

/** Whether the gate of the Tower stands open to this fighter. Without the lobby there is nobody to lead him back. */
export const gateIsOpen = (hero: Hero) => flags.hub && enabled(hero, 'tower_gate');
