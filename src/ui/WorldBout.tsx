/** What a match of the arena shows besides the fight itself: the rounds, the pause between two of them, and how it ended. */
import { languageOf, type Say } from '../i18n';
import { written } from '../i18n/phrase';
import { useT } from '../i18n/useT';
import { numbersOf } from '../world/bouts';
import { current, familyName, presetCount, type Hero } from '../world/build';
import { wearing, type DuelView, type Outcome, type Pairing, type Rival, type Round, type Side } from '../world/versus';
import { charmName, weaponName } from '../world/compare';
import { voiceOf } from '../world/voice';
import { Key } from './parts/Button';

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
/** A shadow is called what it is, and only then after whoever lends it their name. */
export const nameIn = (t: Say, { shade }: Pick<Pairing, 'shade'>, { name }: Pick<Rival, 'name'>) =>
  !shade ? name : name ? t('arena.shadowOf', { name }) : t('arena.shadow');
/** The share of health that each has taken from the other. */
export const tally = ({ score, side }: { score: [number, number]; side: Side }) => ({ mine: score[side], theirs: score[1 - side] });
export const standing = ({ round = 1, wins = [0, 0], side }: DuelView) => ({ n: round, mine: wins[side], theirs: wins[1 - side] });

function roundText(t: Say, { winner }: Round, n: number, side: Side, name: string) {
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

/** The own sets, for the round after this pause. */
export function Sets({ hero, even, set, round, send }: { hero: Hero; even?: boolean; set: number; round: number; send: (s: string) => void }) {
  const t = useT('world'),
    say = voiceOf(hero),
    own = hero.presets.slice(0, presetCount(hero)).map((_, i) => wearing(hero, i)),
    kinds = own.map((worn) => say(familyName[current(worn).pair[0]])),
    // Said only where it tells two of them apart.
    differ = new Set(kinds).size > 1;
  return (
    <div className="hub-sets" role="group" aria-label={t('arena.setFor', { n: round })}>
      {own.map((worn, i) => {
        const { health, power } = numbersOf(worn, even);
        return (
          <button key={i} type="button" className="hub-set" aria-pressed={i === set} onClick={() => send('vs:set:' + i)}>
            <b>
              {t('arena.set', { n: i + 1 })} <Key>{i + 1}</Key>
            </b>
            <span>{[differ && kinds[i], say(weaponName(worn)), charmName(worn)].filter(Boolean).join(' · ')}</span>
            <small>{t('arena.setWith', { health: count(health), blow: count(Math.round(power * 10) / 10) })}</small>
          </button>
        );
      })}
    </div>
  );
}

/** Lies over the scene between two rounds: how the last one went, and what to wear in the next. */
export function Pause({ match, duel, hero, me, send }: Bout & { hero: Hero; send: (s: string) => void }) {
  const t = useT('world'),
    { rounds } = match,
    last = rounds.at(-1);
  if (!last) return null;
  const side = sideOf(match, me),
    name = nameIn(t, match, match.sides[1 - side]),
    round = duel.round!;
  return (
    <section className="hub-pause">
      <div role="status">
        <h2 className="display">{roundText(t, last, rounds.length, side, name)}</h2>
        <p>{t('arena.remains', { name, n: 100 - last.score[side] })}</p>
      </div>
      <p className="hub-pause__next">{t('arena.next', { n: round, seconds: duel.count })}</p>
      {/* Nobody who has only one set has anything to choose. */}
      {presetCount(hero) > 1 && (
        <>
          <p>{t('arena.setFor', { n: round })}</p>
          <Sets {...{ hero, round, send }} even={match.even} set={match.set} />
        </>
      )}
    </section>
  );
}
type Bout = { match: Pairing & { rounds: Round[]; set: number }; duel: DuelView; me: string };

/** The last match, for as long as nobody begins another one. */
export function Ended({ last, me }: { last: Outcome; me: string }) {
  const t = useT('world'),
    side = sideOf(last, me),
    name = nameIn(t, last, last.sides[1 - side]),
    wins = tally({ score: last.score, side });
  const text = last.forfeited
    ? last.forfeited === me
      ? t('arena.youLeft')
      : t('arena.theyLeft', { name })
    : t(last.winner === null ? 'arena.drawn' : last.winner === side ? 'arena.won' : 'arena.lost', wins);
  return (
    <section className="hub-ended" role="status">
      <h3 className="display">{text}</h3>
      <Rounds rounds={last.rounds} side={side} name={name} />
    </section>
  );
}
