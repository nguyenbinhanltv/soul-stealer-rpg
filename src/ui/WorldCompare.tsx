import { Fragment } from 'react';
import type { Family, Hero } from '../world/build';
import { changedChoices, changedRelics, compareGear, dropped, gearLabel, looksOnly, losses, paid, type Choice } from '../world/compare';
import { enabled } from '../world/journey';
import { relics } from '../world/relics';
import { say, thing, type Saying, type Thing } from '../world/say';
import { useLines, useWords, number } from './words';
import { Mark } from './parts/Mark';

const format = (n: number) => number(n, 4);

/** What the robe, the jade and the moves of the set change, and in one line everything else that is given up. */
function Given({ before, after }: { before: Hero; after: Hero }) {
  const t = useLines(before),
    read = useWords(before),
    next = <Mark of="next" says={t('loadout.becomes')} />,
    lost = losses(before, after),
    worn = changedRelics(before, after),
    choices = changedChoices(before, after);
  const named = (of: Choice['of'], value: Choice['old']): Saying => {
    if (of === 'art') return thing(value as Thing);
    if (of !== 'pair') return say(`relics.${of}-${value}` as 'relics.root-focus');
    const [a, b] = value as Family[];
    return say('relics.both', { a: thing(a), b: thing(b) });
  };
  const gone = choices.flatMap((c): Saying[] => {
    if (c.of === 'pair') return dropped(c.old, c.now).map(thing);
    if (c.of === 'alternate') return c.old ? [say('relics.alternate')] : [];
    return c.of === 'art' && c.old === 'none' ? [] : [named(c.of, c.old)];
  });
  const without = (rule: string) => <p data-loss="true">{t('relics.without', { rule })}</p>;
  return (
    <>
      {worn.map(({ place, old, now }) => (
        <Fragment key={place}>
          <p>
            {!old && t(`relics.${place}`) + ' · '}{t(`relics.${old ?? 'none'}`)} {next} {t(`relics.${now ?? 'none'}`)}
          </p>
          {now && <p>{t(`relics.${now}Rule`)}</p>}
          {now === 'calm' && without(t('relics.calmTakes'))}
          {old && without(t(`relics.${old}Rule`))}
        </Fragment>
      ))}
      {choices.map(({ of, old, now }) => (
        <p key={of}>
          <b>{read(say(`relics.${of}`))}</b> {read(named(of, old))} {next} {read(named(of, now))}
        </p>
      ))}
      {!!gone.length && without(gone.map(read).join(' · '))}
      {lost.length ? (
        <p className="world-alert">
          {t('relics.lost')} {lost.map(read).join(' · ')}
        </p>
      ) : (
        !worn.some(({ old, now }) => old || (now && 'takes' in relics[now])) &&
        !choices.length && <p>{t(paid(before, after) ? 'relics.lostPrice' : 'relics.lostNothing')}</p>
      )}
    </>
  );
}
export function WorldCompare({ before, after, workshop }: { before: Hero; after: Hero; workshop?: boolean }) {
  const { changes, effects, cost } = compareGear(before, after),
    t = useLines(before),
    read = useWords(before),
    // Another class has other names for the same gear.
    readAfter = useWords(after);
  return (
    <section className="world-compare" aria-label={t('loadout.compare')}>
      <div>
        <span><b>{t('loadout.worn')}</b>{read(gearLabel(before))}</span>
        <span><b>{t('loadout.after')}</b>{readAfter(gearLabel(after))}</span>
      </div>
      {changes.map(([label, a, b]) => (
        <p key={label} data-loss={b < a}>
          <b>{read(say(label))}</b> {format(a)} <Mark of="next" says={t('loadout.becomes')} /> {format(b)} ({b > a ? '+' : '−'}
          {format(Math.abs(b - a))})
        </p>
      ))}
      {!changes.length && !effects.includes(looksOnly) && <p>{t('loadout.sameFigures')}</p>}
      {effects.map(read).map((text) => (
        <p key={text}>{text}</p>
      ))}
      {enabled(after, 'relics') && <Given before={before} after={after} />}
      {!workshop && (
        <p>
          <b>{t('loadout.price')}</b> {cost.map(read).join(' · ') || t('loadout.free')}
        </p>
      )}
    </section>
  );
}
