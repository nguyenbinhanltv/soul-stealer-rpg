import { say, spoken, textOf, type PlainCode, type Said } from './say.ts';

/** How long a deleted fighter can still be kept. The owner's decision of 28/12/2026. */
export const eraseDays = 30;
/** The code alone, where a line has nothing to fill in. */
type Why = PlainCode | Said;
/** Something that the rules do not allow. `said` goes to the page of whoever asked for it, the message to pages and logs
 * that know nothing of codes. */
export class RuleError extends Error {
  readonly said: Said;
  constructor(why: Why) {
    const said = typeof why === 'string' ? say(why) : why;
    super(textOf(said));
    this.said = said;
  }
}
/** What the entry answers to an order that it does not carry out. */
export function refusal(why: Why) {
  const { message: error, said } = spoken(typeof why === 'string' ? say(why) : why);
  return { error, said };
}
/** `why` may come out of a function that finds nothing wrong, and then `ok` holds. */
export function requireRule(ok: unknown, why: Why | undefined): asserts ok {
  if (!ok) throw new RuleError(why ?? 'refusals.unknown');
}
