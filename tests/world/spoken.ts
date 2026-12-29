import { wordsOf, type Word } from '../../src/world/say';

/** The sentence of a note, as a page from before the codes shows it. */
export const spoken = (said: Word | undefined) => said && wordsOf(said);
