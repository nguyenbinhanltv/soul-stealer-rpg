import type { CallingId } from '../game/types';

/** Whoever strikes with a blade leaves cuts in the air, on the ground and in those he meets. */
export const cuts = ({ calling }: { readonly calling: CallingId }): boolean => calling === 'sword';
