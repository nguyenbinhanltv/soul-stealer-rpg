/** What the pages and the hub of the arena say in the same words: who is on which side, how the rounds went, and the sets. */
import { languageOf, type Say } from '../i18n';
import { written } from '../i18n/phrase';
import { useT } from '../i18n/useT';
import { hasArts, hasStill, numbersOf } from '../world/bouts';
import { current, type Family, type Hero } from '../world/build';
import { setsIn } from '../world/journey';
import { wearing, type ArenaView, type DuelView, type Pairing, type Rival, type Round, type Side } from '../world/versus';
import { charmName, weaponName } from '../world/compare';
import { thing } from '../world/say';
import { Key } from './parts/Button';
import { useWords } from './words';

export const count = (n: number) => written(languageOf('world'), n);
export const clock = (seconds: number) => Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
/** Keeps the words together where the line is too short for all of it. */
export const whole = (text: string) => text.replaceAll(' ', '\u00a0');
/** Which of the two sides this one is on. */
export const sideOf = ({ sides }: Pairing, me: string): Side => (sides[1].id === me ? 1 : 0);
/** Own side first. */
export const facing = (match: Pairing, me: string) => {
  const side = sideOf(match, me);
  return [match.sides[side], match.sides[1 - side]] as const;
};
/** As whom somebody fights at the moment, which with equal numbers need not be what they are. */
export const classOn = (view: ArenaView | undefined, me: string | undefined) =>
  view?.match && me !== undefined ? facing(view.match, me)[0].calling : undefined;
/** A machine and a shadow are called what they are, and a shadow only then after whoever lends it their name. */
export const nameIn = (t: Say, { shade, machine }: Pick<Pairing, 'shade' | 'machine'>, { name }: Pick<Rival, 'name'>) =>
  machine ? t('arena.machine') : !shade ? name : name ? t('arena.shadowOf', { name }) : t('arena.shadow');
/** The share of health that each has taken from the other. */
export const tally = ({ score, side }: { score: [number, number]; side: Side }) => ({ mine: score[side], theirs: score[1 - side] });
export const standing = ({ round = 1, wins = [0, 0], side }: DuelView) => ({ n: round, mine: wins[side], theirs: wins[1 - side] });

export function roundText(t: Say, { winner }: Round, n: number, side: Side, name: string) {
  if (winner === null) return t('arena.roundEven', { n });
  return winner === side ? t('arena.roundYours', { n }) : t('arena.roundTheirs', { n, name });
}
export function Rounds({ rounds, side, name }: { rounds: Round[]; side: Side; name: string }) {
  const t = useT('world');
  return (
    <ol className="hub-rounds">
      {rounds.map((r, i) => (
        <li key={i}>
          <span>{roundText(t, r, i + 1, side, name)}</span>
          <small>{t('arena.tally', tally({ score: r.score, side }))}</small>
        </li>
      ))}
    </ol>
  );
}

/** A few numbers beside each other, each under what it is. */
export const Figures = ({ of }: { of: [name: string, value: string][] }) => (
  <dl className="hub-figures">
    {of.map(([name, value]) => (
      <div key={name}>
        <dt>{name}</dt>
        <dd className="display">{value}</dd>
      </div>
    ))}
  </dl>
);

/** What a set changes in a match, which is all that is said of it. With equal strength only the blade is left of it. */
export function setsOf(hero: Hero, even?: boolean, chosen?: Family) {
  const sets = hero.presets.slice(0, setsIn(hero, even)).map((_, i) => {
    const worn = wearing(hero, i),
      // The set he came with goes by the blade he has chosen for the match, and any other by its own first one.
      blade = thing(i === hero.active && chosen ? chosen : current(worn).pair[0]),
      { health, power } = numbersOf(worn, even, hasArts(worn), hasStill(worn));
    return { gear: even ? [blade] : [blade, weaponName(worn), charmName(worn)], health, power: Math.round(power * 10) / 10 };
  });
  const same = sets.map((a) => sets.findIndex((b) => JSON.stringify(a) === JSON.stringify(b)));
  // What all of them share tells none of them from the others.
  const telling = sets[0].gear.map((part, k) => sets.some(({ gear }) => gear[k].code !== part.code));
  return {
    alike: same.every((i) => !i),
    sets: sets.map((set, i) => ({ ...set, gear: set.gear.filter((_, k) => telling[k]), like: same[i] < i ? same[i] : undefined })),
  };
}
type Choosing = { hero: Hero; even?: boolean; chosen?: Family; set: number; round: number; send: (s: string) => void };
/** The own sets, for the round after this pause. */
export function Sets({ hero, even, chosen, set, round, send }: Choosing) {
  const t = useT('world'),
    say = useWords(hero),
    { sets, alike } = setsOf(hero, even, chosen);
  // Nobody who has only one set has anything to choose.
  if (sets.length < 2) return null;
  if (alike) return <p className="bout-sets__alike">{t('arena.setsAlike')}</p>;
  return (
    <section className="bout-sets">
      <p>{t('arena.setFor', { n: round })}</p>
      <div className="bout-sets__all" role="group" aria-label={t('arena.setFor', { n: round })}>
        {sets.map(({ gear, health, power, like }, i) => (
          <button key={i} type="button" className="bout-set" aria-pressed={i === set} onClick={() => send('vs:set:' + i)}>
            <b className="display">
              {t('arena.set', { n: i + 1 })} <Key>{i + 1}</Key>
            </b>
            <span>{like === undefined ? gear.map(say).join(', ') : t('arena.setLike', { n: like + 1 })}</span>
            <small>{t('arena.setWith', { health: count(health), blow: count(power) })}</small>
          </button>
        ))}
      </div>
    </section>
  );
}
