import { languageOf, speakers, type Say } from '../i18n';
import { useT } from '../i18n/useT';
import type { Hero } from '../world/build';
import { callingOf } from '../world/callings';
import { enabled } from '../world/journey';
import { RuleError } from '../world/rules';
import { listed, readSaid, textOf, type Saying, type Word } from '../world/say';
import { voiceOf } from '../world/voice';

/** Reads out what the rules and the server have to say, in the language of the page and in the words of the class of whoever
 * reads it. A name that somebody was given goes in as it is, and React escapes the whole of it. */
export function reader(tell: Say, hero: Hero | undefined): (said: Word) => string {
  const own = hero && enabled(hero, 'classes') ? '_' + callingOf(hero) : '',
    // Whatever a server of another version names, one of these is there: the line of the class, the line or the sentence.
    find = tell as (key: string, filling: Record<string, string | number>) => string;
  const line = (said: Saying): string => {
    const filling = Object.fromEntries(
      Object.entries(said.params ?? {}).map(([name, p]) => [name, typeof p !== 'object' ? p : 'code' in p ? line(p) : p.name]),
    );
    return (own && find(said.code + own, filling)) || find(said.code, filling) || textOf(said);
  };
  const voice = voiceOf(hero);
  return (said) => (typeof said === 'string' ? voice(said) : listed(said).map(line).join(' · '));
}
/** What is kept or sent with its data and, for pages from before the codes, as a sentence. The data may come from a release
 * that knows more lines than this page. */
export const kept = (message: string, said: unknown): Word => readSaid(said) ?? message;
export const useWords = (hero: Hero | undefined) => reader(useT('world'), hero);
/** For plain code, which is asked anew each time. */
export const wordsNow = (hero: Hero | undefined) => reader(speakers[languageOf('world')], hero);
/** Why the rules refused something that the page tried out by itself. */
export const whyNot = (error: unknown): Word => (error instanceof RuleError && error.said) || (error as Error).message;
