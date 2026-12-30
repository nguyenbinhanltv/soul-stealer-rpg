import { speakers } from '../../src/i18n';
import { reader } from '../../src/ui/words';
import type { Hero } from '../../src/world/build';
import { wordsOf, type Said, type Word } from '../../src/world/say';

/** The sentence of a note, as a page from before the codes shows it. */
export const spoken = (said: Word | undefined) => said && wordsOf(said);
/** What a Vietnamese page makes of it, for somebody of the class of `hero` if there is one. Plans and signs are said to
 * pages alone, so nothing else knows their lines. */
export const shown = (said: Word | undefined, hero?: Hero) => (said ? reader(speakers.vi, hero)(said) : '');
/** The steps of a plan, read out. */
export const readOut = <S extends { title: Said; detail: Said }>(steps: S[]) =>
  steps.map((step) => ({ ...step, title: shown(step.title), detail: shown(step.detail) }));
