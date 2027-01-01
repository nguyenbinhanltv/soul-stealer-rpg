/** Playing for a place, on the page of the arena: where somebody stands, what a match will count for, and why there is none
 * at the moment. What it has changed afterwards stands on the page of the result. */
import type { Say } from '../../i18n';
import { useT } from '../../i18n/useT';
import { serverNow } from '../../net/world';
import { DAILY_ASH } from '../../tower/rewards';
import type { Hero } from '../../world/build';
import { callingOf } from '../../world/callings';
import { enabled, picksClass } from '../../world/journey';
import { ashFor, cultivation, early, ladderFlag, ladderOf, perOpponent, placed, running, titleAt, type Ladder, type Standing, type Verdict } from '../../world/ranks';
import type { ArenaView, Outcome } from '../../world/versus';
import { clock, count, Figures } from '../WorldBout';
import { Button } from '../parts/Button';
import { Choice } from '../parts/Choice';
import { Crest } from '../parts/Crest';
import { Asked, Blade, ClassChoice, classIn, type Arms } from '../WorldRivals';
import { standingIn, termIn } from './standing';
import { standingOn, streams } from './streams';

/** The ladders that somebody can play for a place on. */
export const placesFor = (hero: Hero) => streams.filter((of) => enabled(hero, ladderFlag[of]));
const opensBoth = (hero: Hero) => placesFor(hero).length > 1;
/** What a search for a place says: the blade, on which ladder, as whom where the numbers are equal, and whether the other ladder
 * would do as well. */
export function rankedOrder(hero: Hero, { blade, even, calling, both }: Pick<Arms, 'blade' | 'even' | 'calling' | 'both'>, device: string) {
  const open = both && opensBoth(hero),
    as = (even || open) && picksClass(hero) && classIn(hero, { even: true, calling });
  return ['vs:open', blade, even ? 'fair' : 'ranked', ...(as ? [as] : []), ...(open ? ['both'] : [])].join(':') + device;
}

const kinds = ['plain', 'ranked'] as const;
/** Whether the next match is for a place. Nothing at all while there is no such thing on this ladder. */
export function KindChoice({ hero, of, ranked, choose }: { hero: Hero; of: Ladder; ranked?: boolean; choose: (ranked: boolean) => void }) {
  const t = useT('world');
  if (!enabled(hero, ladderFlag[of])) return null;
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
function hurdle(t: Say, hero: Hero, of: Ladder, standing: Standing | undefined, now: number): string | undefined {
  if (of === 'own' && hero.xp < cultivation)
    return t('ranked.needs', { xp: cultivation, n: hero.xp }) + (enabled(hero, 'ranked_even') ? ' ' + t('ranked.untilThen') : '');
  if (!standing) return t('ranked.reading');
  if (!running(standing, now)) return t('ranked.closed');
  if (standing.until && standing.until > now) return t('ranked.rests', { time: clock(Math.ceil((standing.until - now) / 1000)) });
}
function Place({ hero, of, arms, standing }: { hero: Hero; of: Ladder; arms: Arms; standing: Standing }) {
  const t = useT('world'),
    calling = of === 'even' ? classIn(hero, arms) : callingOf(hero),
    own = standing.own?.[calling],
    { title, name, next } = standingIn(t, standing, of);
  const figures: [string, string][] = [[t('ranked.rating'), count(standing.rating)]];
  if (own) figures.push([t('ranked.ratingAs', { calling: t(`glossary.${calling}`) }), count(own.rating)]);
  figures.push([t('ranked.matches'), count(standing.played)]);
  return (
    <div className="ranked__place">
      {title && <Crest title={title} large />}
      <div>
        <h3 className="display">{name}</h3>
        <p className="hub-soft">{next}</p>
      </div>
      <Figures of={figures} />
    </div>
  );
}
type SeekProps = { hero: Hero; of: Ladder; view: ArenaView; device: string; arms: Arms; bring: (arms: Arms) => void; send: (s: string) => void };
/** Before the search. */
export function RankedSeek({ hero, of, view, device, arms, bring, send }: SeekProps) {
  const t = useT('world'),
    now = serverNow(),
    even = of === 'even',
    standing = standingOn(view, of),
    why = hurdle(t, hero, of, standing, now),
    runs = standing && termIn(t, 'world', standing, now),
    shared = opensBoth(hero);
  // Whoever could not look on the other ladder alone cannot take both either.
  const other = even ? 'own' : 'even',
    either = shared && !why && !hurdle(t, hero, other, standingOn(view, other), now),
    both = either && !!arms.both;
  const { won, drawn, lost } = ashFor;
  return (
    <>
      {standing && <Place {...{ hero, of, arms, standing }} />}
      {why && <p className="world-unmet">{why}</p>}
      <Button primary disabled={!!why} onClick={() => send(rankedOrder(hero, { ...arms, even, both }, device))}>
        {t('ranked.seek')}
      </Button>
      <ClassChoice {...{ hero, arms, bring }} even={even || both} />
      <Blade {...{ hero, arms, bring }} even={even} />
      {either && (
        <Asked about={t('ranked.meets')}>
          <Choice
            label={t('ranked.meets')}
            className="choice--words"
            options={(['one', 'both'] as const).map((value) => ({ value, name: t(`ranked.${value}`), content: t(`ranked.${value}`) }))}
            value={both ? 'both' : 'one'}
            onChange={(value) => bring({ ...arms, both: value === 'both' })}
          />
        </Asked>
      )}
      {both && (
        <p className="hub-soft">
          {t('ranked.bothText')} {picksClass(hero) && t('ranked.asIfEven', { calling: t(`glossary.${classIn(hero, { ...arms, even: true })}`) })}
        </p>
      )}
      <section className="ranked__rules">
        <h3 className="display">{t('ranked.rules')}</h3>
        <ul>
          <li>{t(even ? 'ranked.ruleEqual' : 'ranked.ruleMight')}</li>
          {even && <li>{t('ranked.ruleHalf', { n: early.matches })}</li>}
          <li>{t('ranked.ruleAsh', { won, drawn, lost, most: DAILY_ASH })}</li>
          <li>{t('ranked.ruleTwice', { n: perOpponent })}</li>
          <li>{t('ranked.ruleBrowser')}</li>
          {standing && <li>{t('ranked.ruleLeave', { n: standing.costs })}</li>}
          {shared && <li>{t('ranked.ruleShared')}</li>}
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
  const on = ladderOf(last),
    title = standing && placed(standing) ? titleAt(to, on) : undefined,
    before = verdict.early ? undefined : titleAt(from, on);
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
