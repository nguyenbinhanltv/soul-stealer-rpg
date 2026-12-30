/** Playing for a place, on the page of the arena: where somebody stands, what a match will count for, and why there is none
 * at the moment. What it has changed afterwards stands on the page of the result. */
import type { ReactNode } from 'react';
import type { Say } from '../../i18n';
import { useT } from '../../i18n/useT';
import { serverNow } from '../../net/world';
import { DAILY_ASH } from '../../tower/rewards';
import type { Family, Hero } from '../../world/build';
import { callingOf } from '../../world/callings';
import { enabled } from '../../world/journey';
import { ahead, ashFor, cultivation, early, honour, perOpponent, placed, rating, running, titleAt, type Standing, type Verdict } from '../../world/ranks';
import type { ArenaView, Outcome } from '../../world/versus';
import { clock, count, Figures } from '../WorldBout';
import { Button } from '../parts/Button';
import { Choice } from '../parts/Choice';
import { Crest } from '../parts/Crest';

export const rankedOrder = (blade: Family, device: string) => `vs:open:${blade}:ranked${device}`;

const kinds = ['plain', 'ranked'] as const;
/** Whether the next match is for the place. Nothing at all while there is no such thing. */
export function KindChoice({ hero, ranked, choose }: { hero: Hero; ranked?: boolean; choose: (ranked: boolean) => void }) {
  const t = useT('world');
  if (!enabled(hero, 'ranked')) return null;
  return (
    <Choice<(typeof kinds)[number]>
      label={t('ranked.kind')}
      className="choice--words"
      options={kinds.map((value) => ({ value, name: t(`ranked.${value}`), content: t(`ranked.${value}`) }))}
      value={ranked ? 'ranked' : 'plain'}
      onChange={(kind) => choose(kind === 'ranked')}
    />
  );
}

/** Why no search can begin, in the words of the page. The server says the same if it is asked all the same. */
function hurdle(t: Say, hero: Hero, standing: Standing | undefined, now: number): string | undefined {
  if (hero.xp < cultivation) return t('ranked.needs', { xp: cultivation, n: hero.xp });
  if (!standing) return t('ranked.reading');
  if (!running(standing, now)) return t('ranked.closed');
  if (standing.until && standing.until > now) return t('ranked.rests', { time: clock(Math.ceil((standing.until - now) / 1000)) });
}
/** What the points belong to, and how long they last. */
function term(t: Say, { term: n, ends }: Standing, now: number) {
  if (n === 0) return t('ranked.trial', { first: rating.first });
  if (!n || !ends) return;
  return ends > now ? t('ranked.season', { n, date: new Date(ends) }) : t('ranked.over', { n });
}
function Place({ hero, standing }: { hero: Hero; standing: Standing }) {
  const t = useT('world'),
    calling = callingOf(hero),
    own = standing.own?.[calling],
    title = honour(standing),
    next = ahead(standing.rating),
    settled = placed(standing);
  const figures: [string, string][] = [[t('ranked.rating'), count(standing.rating)]];
  if (own) figures.push([t('ranked.ratingAs', { calling: t(`glossary.${calling}`) }), count(own.rating)]);
  figures.push([t('ranked.matches'), count(standing.played)]);
  const name = title && t(`ranked.${title}`);
  return (
    <div className="ranked__place">
      {title && <Crest title={title} large />}
      <div>
        <h3 className="display">{name ? (settled ? name : t('ranked.former', { title: name })) : t('ranked.untitled')}</h3>
        <p className="hub-soft">
          {!settled
            ? t('ranked.early', { n: early.matches - standing.played, all: early.matches })
            : next
              ? t('ranked.ahead', { n: next.points, title: t(`ranked.${next.id}`) })
              : t('ranked.top')}
        </p>
      </div>
      <Figures of={figures} />
    </div>
  );
}
type SeekProps = { hero: Hero; view: ArenaView; device: string; blade: Family; send: (s: string) => void; children: ReactNode };
/** Before the search. `children` is the choice of the blade. */
export function RankedSeek({ hero, view: { standing }, device, blade, send, children }: SeekProps) {
  const t = useT('world'),
    now = serverNow(),
    why = hurdle(t, hero, standing, now),
    runs = standing && term(t, standing, now);
  const { won, drawn, lost } = ashFor;
  return (
    <>
      {standing && <Place hero={hero} standing={standing} />}
      {why && <p className="world-unmet">{why}</p>}
      <Button primary disabled={!!why} onClick={() => send(rankedOrder(blade, device))}>
        {t('ranked.seek')}
      </Button>
      {children}
      <section className="ranked__rules">
        <h3 className="display">{t('ranked.rules')}</h3>
        <ul>
          <li>{t('ranked.ruleMight')}</li>
          <li>{t('ranked.ruleAsh', { won, drawn, lost, most: DAILY_ASH })}</li>
          <li>{t('ranked.ruleTwice', { n: perOpponent })}</li>
          {standing && <li>{t('ranked.ruleLeave', { n: standing.costs })}</li>}
          <li>{t('ranked.rulePublic')}</li>
          {runs && <li>{runs}</li>}
        </ul>
      </section>
    </>
  );
}

const whys = { often: 'ranked.whyOften', same: 'ranked.whySame', unlinked: 'ranked.whyUnlinked', closed: 'ranked.whyClosed' } as const;
const bares = { full: 'ranked.bareFull', short: 'ranked.bareShort', left: 'ranked.bareLeft' } as const;
/** The same in one line, for the list of the last matches. */
export function RankLine({ verdict: { why, from, to, ash } }: { verdict: Verdict }) {
  const t = useT('world');
  if (why)
    return (
      <p className="hub-soft">
        {t('ranked.unrated')} {t(whys[why], { n: perOpponent })}
      </p>
    );
  return <p className="hub-soft">{[t('ranked.rating') + ' ' + t('ranked.change', { from, to }), ash && t('ranked.ashWon', { n: ash })].filter(Boolean).join(', ')}</p>;
}
const signed = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '±') + count(Math.abs(n));
/** What the server has written down for the own side of this match. */
export const verdictOn = ({ journey }: Hero, { id }: Outcome) => journey?.record?.last.find((m) => m.id === id)?.ranked;
/** What a match for the place has changed, on the page of its result. The server writes it down a moment after the end. */
export function RankChange({ hero, last, standing }: { hero: Hero; last: Outcome; standing?: Standing }) {
  const t = useT('world');
  if (!last.ranked) return null;
  const verdict = verdictOn(hero, last);
  if (!verdict)
    return (
      <section className="result__rank" role="status">
        <p className="result__soft">{t('ranked.writing')}</p>
      </section>
    );
  const { why, from, to, own, ash, bare } = verdict;
  if (why)
    return (
      <section className="result__rank">
        <p>
          <b>{t('ranked.unrated')}</b> {t(whys[why], { n: perOpponent })}
        </p>
      </section>
    );
  const title = standing && placed(standing) ? titleAt(to) : undefined,
    before = verdict.early ? undefined : titleAt(from);
  const row = (name: string, a: number, b: number) => (
    <p className="result__points" key={name}>
      <span>{name}</span> <b className="display">{count(b)}</b>{' '}
      <span data-gain={a === b ? undefined : b > a} aria-label={t('ranked.change', { from: a, to: b })}>
        {signed(b - a)}
      </span>
    </p>
  );
  const notes = [
    title && title !== before && t('ranked.now', { title: t(`ranked.${title}`) }),
    ash ? t('ranked.ashWon', { n: ash }) + '.' : bare && t(bares[bare]),
    verdict.early && t('ranked.twice') + '.',
    t('ranked.again'),
  ];
  return (
    <section className="result__rank">
      {title && <Crest title={title} large />}
      {row(t('ranked.rating'), from, to)}
      {own && row(t('ranked.ratingAs', { calling: t(`glossary.${own.calling}`) }), own.from, own.to)}
      <small>{notes.filter(Boolean).join(' ')}</small>
    </section>
  );
}
