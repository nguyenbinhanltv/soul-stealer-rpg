/** The four places for a skill, in every mode. Which skill stands in one is up to the calling. */
export const SLOTS = ['q', 'e', 'r', 'f'] as const;
export type Slot = (typeof SLOTS)[number];
