/** While nobody can strike: who stands there, or how the last round went, when the next one begins, and what to wear in it.
 * All of it keeps to the edges, because in the middle of the screen both already stand where they will begin. */
import type { ReactNode } from 'react';
import { useT } from '../../i18n/useT';
import type { Hero } from '../../world/build';
import { HZ } from '../../world/protocol';
import { leftIn, share, timedOut } from '../../world/verdict';
import type { Corner, DuelView, Pairing, Round, Side } from '../../world/versus';
import { count, facing, nameIn, roundText, Sets, sideOf } from '../WorldBout';

type Match = Pairing & { rounds: Round[]; set: number };
type Props = { match: Match; duel: DuelView; me: string };

function Banner({ title, line, duel }: { title: string; line: ReactNode; duel: DuelView }) {
  const t = useT('world');
  return (
    <section className="bout-banner">
      <div role="status">
        <h2 className="display">{title}</h2>
        <p>{line}</p>
      </div>
      <p className="bout-banner__next">{t('arena.next', { n: duel.round ?? 1, seconds: duel.count })}</p>
    </section>
  );
}
/** Before the first round: what both fight with. */
function Gear({ match, me }: Pick<Props, 'match' | 'me'>) {
  const t = useT('world'),
    [mine, theirs] = facing(match, me);
  const row = (who: Corner, name: string, foe?: boolean) => {
    const { health, blow, heavy, recovery } = who.numbers;
    return (
      <tr data-foe={foe}>
        <th scope="row">
          {name} {who.title && <small>{t(`ranked.${who.title}`)}</small>}
        </th>
        <td>{count(health)}</td>
        <td>{count(blow)}</td>
        <td>{count(heavy)}</td>
        <td>{t('arena.seconds', { n: Math.round((100 * recovery) / HZ) / 100 })}</td>
      </tr>
    );
  };
  const second = [...new Set([mine, theirs].map((who) => t(`arena.${who.calling}Second`)))].join(' · ');
  return (
    <table className="bout-gear">
      <thead>
        <tr>
          <td />
          {[t('glossary.health'), t('arena.blow'), second, t('arena.recovery')].map((name) => (
            <th key={name} scope="col">
              {name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {row(mine, t('arena.you'))}
        {row(theirs, nameIn(t, match, theirs), true)}
      </tbody>
    </table>
  );
}
export function Found({ match, duel, me }: Props) {
  const t = useT('world');
  return (
    <>
      <Banner
        title={t(match.machine ? 'arena.machineFound' : 'arena.found')}
        line={t(match.machine ? 'arena.machineText' : match.ranked ? (match.even ? 'ranked.foundEven' : 'ranked.found') : 'arena.byItself')}
        duel={duel}
      />
      <Gear match={match} me={me} />
    </>
  );
}

export function Pause({ match, duel, hero, me, send }: Props & { hero: Hero; send: (s: string) => void }) {
  const t = useT('world'),
    { rounds, even, set } = match,
    last = rounds.at(-1);
  if (!last) return null;
  const side = sideOf(match, me),
    name = nameIn(t, match, match.sides[1 - side]);
  /** What the one who took it had left, or by how much when the time was up. */
  const how = (r: Round, own: Side) => {
    const [mine, theirs] = leftIn(r, own),
      by = share(Math.abs(mine - theirs));
    if (r.winner === null) return t(timedOut(r) ? 'arena.timeEven' : 'arena.bothFell');
    if (r.winner === own) return timedOut(r) ? t('arena.timeYours', { n: by }) : t('arena.remained', { n: share(mine) });
    return timedOut(r) ? t('arena.timeTheirs', { n: by, name }) : t('arena.remains', { n: share(theirs), name });
  };
  return (
    <>
      <Banner title={roundText(t, last, rounds.length, side, name)} line={how(last, side)} duel={duel} />
      <Sets {...{ hero, even, set, send }} chosen={rounds[0].blades[side]} round={duel.round!} />
    </>
  );
}
