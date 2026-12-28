/**
 * The three ways to play. Switches, dictionaries and code go by these ids. What a player reads instead is in the
 * glossary (`src/i18n`). The tower's stage is still called the pond inside, and its saves and addresses keep their names.
 */
export const MODES = ['tower', 'world', 'arena'] as const;
export type ModeId = (typeof MODES)[number];
