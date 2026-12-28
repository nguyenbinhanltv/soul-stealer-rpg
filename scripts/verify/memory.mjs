/** What a page asks the graphics card to hold, in MB. Whatever is over the budget of its level is a warning, no failure. */
import { MEMORY_BUDGET, megabytes, memoryNote } from '../../src/render/gpuMemory.ts';

export function graphics(level, { textures, targets, geometry, total }) {
  const over = total > MEMORY_BUDGET[level];
  if (over) console.warn('GPU memory at ' + level + ' quality: ' + memoryNote(level, total));
  return {
    ...{ textures: megabytes(textures), targets: megabytes(targets), geometry: megabytes(geometry), total: megabytes(total) },
    budget: megabytes(MEMORY_BUDGET[level]),
    over,
  };
}
