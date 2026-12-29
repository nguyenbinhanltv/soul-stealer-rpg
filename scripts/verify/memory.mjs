/** What a page asks the graphics card to hold, in MB. Whatever is over the budget of its level is a warning, no failure. */
import { budgetFor, megabytes, memoryNote } from '../../src/render/gpuMemory.ts';

export function graphics(level, held) {
  const { textures, targets, geometry, total } = held,
    budget = budgetFor(level, held),
    over = total > budget;
  if (over) console.warn('GPU memory at ' + level + ' quality: ' + memoryNote(level, held));
  return {
    ...{ textures: megabytes(textures), targets: megabytes(targets), geometry: megabytes(geometry), total: megabytes(total) },
    budget: megabytes(budget),
    over,
  };
}
