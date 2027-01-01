import { useMemo } from 'react';
import { languageOf, speakers, type Say } from '../i18n';
import { localeOf, written } from '../i18n/phrase';
import { useT } from '../i18n/useT';
import type { Area, Hero } from '../world/build';
import { callingOf, callings, craftsmen, type Calling } from '../world/callings';
import { lords } from '../world/hunts';
import { enabled } from '../world/journey';
import { lordKinds } from '../world/lords';
import type { Frame, Pose } from '../world/protocol';
import { RuleError } from '../world/rules';
import { listed, numbered, readSaid, say, sign, spot, textOf, thing, type Said, type Saying, type Word } from '../world/say';
import { voice } from '../world/voice';

/** Whose words a page speaks. Before there were classes the book knew only the sword. `as` is whom they fight as at the moment,
 * which in a match with equal numbers need not be what they are. */
const readerOf = (hero: Hero | undefined, as?: Calling) => (hero && enabled(hero, 'classes') ? (as ?? callingOf(hero)) : undefined);
/** The dictionary for somebody of a class: a line that this class says in words of its own stands beside the plain one,
 * `cut_fist` beside `cut`, and is taken in its place. */
export function linesFor(tell: Say, calling: Calling | undefined): Say {
  if (!calling) return tell;
  const find = tell as (key: string, filling?: Readonly<Record<string, unknown>>) => string;
  return ((key: string, filling?: Readonly<Record<string, unknown>>) => find(key + '_' + calling, filling) || find(key, filling)) as Say;
}
type Read = (said: Word) => string;
/** Reads out what the rules and the server have to say, in the language of the page and in the words of a class. A name that
 * somebody was given goes in as it is, and React escapes the whole of it. */
function readerFor(tell: Say, calling: Calling | undefined): Read {
  // Whatever a server of another version names, one of these is there: the line of the class, the line or the sentence.
  const find = linesFor(tell, calling) as (key: string, filling: Record<string, string | number>) => string;
  const line = (said: Saying): string => {
    const filling = Object.fromEntries(
      Object.entries(said.params ?? {}).map(([name, p]) => [name, typeof p !== 'object' ? p : 'code' in p ? line(p) : p.name]),
    );
    return find(said.code, filling) || textOf(said);
  };
  const own = calling && voice(calling);
  return (said) => (typeof said !== 'string' ? listed(said).map(line).join(' · ') : own ? own(said) : said);
}
/** The same for a fighter, who reads the words of his class. */
export const reader = (tell: Say, hero: Hero | undefined, as?: Calling): Read => readerFor(tell, readerOf(hero, as));
/** What is kept or sent with its data and, for pages from before the codes, as a sentence. The data may come from a release
 * that knows more lines than this page. */
export const kept = (message: string, said: unknown): Word => readSaid(said) ?? message;
/** The page and the canvas both read the words of a frame, so they are put into the language of the page once, in place. */
export function wordFrame(f: Frame, read: (said: Word) => string): void {
  if (f.petHint && readSaid([f.found])) f.petHint = read(f.found!);
  if (f.fallen && readSaid([f.fell])) f.fallen = read(f.fell!);
  if (f.run && f.run.kind !== 'hunt') {
    const { run } = f;
    run.hint = read(kept(run.hint, run.said?.hint));
    run.marks = run.marks.map((m) => ({ ...m, label: read(kept(m.label, [m.said])) }));
  }
  const scene = f.practice?.scene;
  if (!scene) return;
  const { said } = scene;
  scene.title = read(kept(scene.title, said?.title));
  scene.hint = read(kept(scene.hint, said?.hint));
  scene.marks = scene.marks.map((m, i) => ({ ...m, label: read(kept(m.label, said && [said.marks[i]])) }));
  scene.acts = scene.acts.map(([id, name], i) => [id, read(kept(name, said && [said.acts[i]]))]);
}
/** It stays the same reader until the language or the class changes, so what is made with it can be kept. */
export function useWords(hero: Hero | undefined, as?: Calling): Read {
  const tell = useT('world'),
    calling = readerOf(hero, as);
  return useMemo(() => readerFor(tell, calling), [tell, calling]);
}
/** The lines that a page says by itself, in the words of the class of whoever opened it. */
export function useLines(hero: Hero | undefined, as?: Calling): Say {
  const tell = useT('world'),
    calling = readerOf(hero, as);
  return useMemo(() => linesFor(tell, calling), [tell, calling]);
}
/** For plain code, which is asked anew each time. */
export const wordsNow = (hero: Hero | undefined, as?: Calling) => reader(speakers[languageOf('world')], hero, as);
export const linesNow = (hero: Hero | undefined) => linesFor(speakers[languageOf('world')], readerOf(hero));
/** Numbers, days and hours, the way the language of the page writes them. */
export const number = (n: number, digits?: number) => written(languageOf('world'), n, digits);
const locale = () => localeOf(languageOf('world'));
export const day = (at: number | string) => new Date(at).toLocaleDateString(locale());
export const hour = (at: number | string) => new Date(at).toLocaleTimeString(locale());
export const dayAndHour = (at: number | string) => new Date(at).toLocaleString(locale());
/** Shorter, for a list: the hour and the day of the month. */
export const moments = (at: number | string) =>
  new Date(at).toLocaleString(locale(), { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
/** The name of a place stands in the middle of a sentence. At the head of a line it begins like one. */
export const opening = (text: string) => text.charAt(0).toLocaleUpperCase(locale()) + text.slice(1);
/** A place by the name that `marks` has for it, in the middle of a sentence. */
export const placeIn = (read: (said: Word) => string, area: Area, id: string) => read(spot(area, id));
/** The same on a map, where there is little room. The camps have only one name. */
export const signIn = (read: (said: Word) => string, area: Area, id: string) => read(id.startsWith('camp') ? spot(area, id) : sign(`${area}-${id}`));
/** The figures of the server, by the names it calls them. */
const figures = new Map(
  [
    ...(['husk', 'brute', 'wisp', 'gate', 'warden', 'dummy', 'bearer', 'ferryman'] as const).map(thing),
    ...lords.map((lord) => say(`hunts.${lord}`)),
    ...[0, 1, 2, 3, 4].map((n) => numbered('lord', n)),
    ...lordKinds.map((kind) => say(`lords.${kind}`)),
    say('dungeons.eastGuard'),
    say('dungeons.westGuard'),
  ].map((said) => [textOf(said), said]),
);
/** What a room calls somebody who has just gone, while the place is still kept. */
export const DEPARTED = 'Đã rời';
/** Whom the server plays in the arena: `Máy`, or a shadow, `Bóng` or `Bóng · An`, whichever its fighter allows. */
const shade = (name: string): Said => {
  if (name === 'Máy') return thing('machine');
  const [, whose] = name.split(' · ');
  return whose ? say('things.shadeOf', { name: whose }) : thing('shade');
};
/** What somebody on the ground is called. A fighter goes by the name he has given himself, letter by letter, also when it
 * happens to be a line of the book: `Minh Tâm` is a realm and a given name. */
export function nameOf({ id, kind, name }: Pick<Pose, 'id' | 'kind' | 'name'>, read: Read): string {
  const said = id === 'shade' ? shade(name) : kind !== 'ronin' || id === 'lantern' ? figures.get(name) : undefined;
  return said ? read(said) : name;
}
const ways = new Map<string, Saying>(callings.map((id) => [craftsmen[id].name, say(`glossary.${id}`)]));
/** The way and the step of a companion, which the server names in one sentence: `Võ phu · Cảnh II`. */
export function standingOf(text: string): Word {
  const [name, step] = text.split(' · Cảnh '),
    way = ways.get(name);
  return way && step ? [way, say('field.step', { step })] : text;
}
/** Why the rules refused something that the page tried out by itself. */
export const whyNot = (error: unknown): Word => (error instanceof RuleError && error.said) || (error as Error).message;
