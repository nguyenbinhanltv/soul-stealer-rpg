import { camps, offset, pt, winterCamps } from '../../world/shore';
import type { Land } from './land';

/** The camps of the hunting trail, among trees. */
export function pitch(land: Land) {
  const { rand, lake } = land;
  for (const [i, c] of (lake ? winterCamps : camps).entries()) {
    const others = land.fights.filter((p) => p !== c);
    if (!lake && (i === 6 || i === 7)) {
      // Each successful watch lights one of the lanterns on the player's own trail.
      land.dais(c, 0.57, -0.025);
      for (let j = 0; j < 4; j++)
        land.lamp(offset(c, Math.PI * (0.75 + j / 2), 4.65), 'watch-' + (i === 6 ? 'east' : 'north') + j);
      for (const side of [-1, 1]) {
        land.tree(pt(c.x + side * 5.6, c.z - 5.1), 1.04);
        for (let j = 0; j < 4; j++)
          land.rock(pt(c.x + side * (4 + rand() * 2), c.z - 5.8 + rand() * 1.5), 1 + rand(), 0.52 + rand() * 0.6);
      }
    } else land.lamp(offset(c, 1.7, 7));
    for (let i = 0; i < 7; i++) land.tree(offset(c, 2.1 + rand() * 2.4, 8 + rand() * 4), 0.8 + rand() * 0.45, others);
  }
}
