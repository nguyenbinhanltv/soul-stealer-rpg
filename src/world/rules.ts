import { textOf, type Said, type Word } from './say.ts';

/** How long a deleted fighter can still be kept. The owner's decision of 28/12/2026. */
export const eraseDays = 30;
type Why = Word | undefined;
/** Something that the rules do not allow. `said` goes to the page of whoever asked for it, the message to pages and logs
 * that know nothing of codes. */
export class RuleError extends Error {
  readonly said?: Said;
  constructor(why: Why) {
    super(typeof why === 'string' ? why : why && textOf(why));
    if (typeof why === 'object') this.said = why;
  }
}
/** `why` may come out of a function that finds nothing wrong, and then there is nothing to say. */
export function requireRule(ok: unknown, why: Why): asserts ok {
  if (!ok) throw new RuleError(why);
}
