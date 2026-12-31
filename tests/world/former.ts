import { features } from '../../src/world/journey';

/** Every feature but the Q that keeps his feet where they are. The former Q is still that of the Arena, and of everybody as soon as
 * `skills_still` is switched off, so what it does is held to as before. */
export const former = features.filter((f) => f !== 'skills_still');
