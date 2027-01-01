/** The record of the arena: the last matches, and whom to block or report over one of them. */
import { languageOf } from '../../i18n';
import { useT } from '../../i18n/useT';
import { Button } from '../parts/Button';
import { Confirm, useAsk } from '../parts/Confirm';
import type { AdventureProps } from '../WorldAdventure';
import { kept, useWords } from '../words';
import { RankLine } from './Ranked';

const when = (at: number) => new Date(at).toLocaleString(languageOf('world'), { day: 'numeric', month: 'numeric', hour: 'numeric', minute: '2-digit' });
type Props = Pick<AdventureProps, 'hero' | 'frame' | 'busy'> & { chat: (order: string) => void };
export function Matches({ hero, frame, chat, busy }: Props) {
  const t = useT('world'),
    words = useWords(hero),
    { last } = hero.journey!.record!,
    blocks = hero.journey!.friends?.blocks ?? [];
  const [asked, ask, sent] = useAsk(frame, undefined, busy);
  if (!last.length) return <p className="hub-soft">{t('arena.noMatches')}</p>;
  return (
    <ul className="hub-matches">
      {last.map((m) => (
        <li key={m.id}>
          <p>{words(kept(m.summary, m.said && [m.said]))}</p>
          {m.ranked && <RankLine verdict={m.ranked} />}
          <small>
            {m.callings && t('arena.asClasses', { mine: t(`glossary.${m.callings[0]}`), theirs: t(`glossary.${m.callings[1]}`) }) + ', '}
            {when(m.at)}, {t('arena.matchId', { id: m.id.slice(0, 8) })}
          </small>
          {[m.opponent, ...(m.others ?? [])].map((p) => (
            <div key={p.id}>
              <div className="world-row">
                <b>{p.name}</b>
                {blocks.some((b) => b.id === p.id) ? (
                  <span className="hub-soft">{t('arena.blocked')}</span>
                ) : (
                  <Button disabled={busy} onClick={() => chat('safe:block:' + p.id)}>
                    {t('arena.block')}
                  </Button>
                )}
                {asked !== m.id + p.id && <Button onClick={() => ask(m.id + p.id)}>{t('arena.report')}</Button>}
              </div>
              {asked === m.id + p.id && (
                <Confirm
                  label={t('arena.reportSure')}
                  busy={busy}
                  onConfirm={() => {
                    sent();
                    chat('safe:report:' + p.id + ':1:' + m.id.slice(0, 22));
                  }}
                  onCancel={() => ask('')}
                >
                  <p>{t('arena.reportAsk', { name: p.name })}</p>
                </Confirm>
              )}
            </div>
          ))}
        </li>
      ))}
    </ul>
  );
}
