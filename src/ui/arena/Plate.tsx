/** Who fights whom, at the top of the screen for all of a match: both bars, the clock between them, and the rounds won. */
import { useT } from '../../i18n/useT';
import type { Pose } from '../../world/protocol';
import { rounds, type Corner, type DuelView, type Pairing } from '../../world/versus';
import { Meter } from '../parts/Meter';
import { count, facing, nameIn, standing } from '../WorldBout';

type Seat = { who: Corner; name: string; pose?: Pose; won: number; even?: boolean };
/** Health is told as a share, because that is what decides when the time is up, and both have a health of their own. */
function Half({ who, name, pose, won, even, foe }: Seat & { foe?: boolean }) {
  const t = useT('world'),
    hp = pose ? pose.hp / pose.max : 0,
    // Multiplied first: the other way round 110 of 200 come to a little more than 55, and are rounded up.
    share = count(pose ? Math.ceil((100 * pose.hp) / pose.max) : 0) + '%';
  return (
    <div className="bout__side" data-foe={foe}>
      <p className="bout__name">
        <b className="display">{name}</b>
        <span>{share}</span>
      </p>
      <Meter label={name} className="bout__bar" value={hp} text={share} trail />
      <p className="bout__line">
        <span>
          {t(`glossary.${who.calling}`)}
          {!even && (
            <>
              , <i>{t('glossary.power').toLowerCase()} </i>
              {count(who.might)}
            </>
          )}
        </span>
        <span className="bout__won">
          <span className="sr-only">{t('arena.ahead', { n: won })}</span>
          {Array.from({ length: rounds.wins }, (_, i) => (
            <i key={i} className="lozenge" data-on={i < won} />
          ))}
        </span>
      </p>
    </div>
  );
}
export function Plate({ match, duel, self, foe }: { match: Pairing; duel: DuelView; self: Pose; foe?: Pose }) {
  const t = useT('world'),
    [own, other] = facing(match, self.id),
    { n, mine, theirs } = standing(duel);
  return (
    <section className="bout" aria-label={t('glossary.arena')}>
      <Half who={own} name={self.name} pose={self} won={mine} even={match.even} />
      <p className="bout__clock">
        <time className="display" role="timer" aria-label={t('arena.clock')}>
          {duel.left}
        </time>
        <span>{t('arena.round', { n })}</span>
      </p>
      <Half who={other} name={nameIn(t, match, other)} pose={foe} won={theirs} even={match.even} foe />
    </section>
  );
}
