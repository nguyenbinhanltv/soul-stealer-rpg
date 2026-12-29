import { Fragment } from 'react';
import { titles } from '../world/arts';
import { familyName, type Family, type Hero } from '../world/build';
import { changedChoices, changedRelics, compareGear, dropped, gearLabel, losses, paid, type Choice } from '../world/compare';
import { enabled } from '../world/journey';
import { relics } from '../world/relics';
import { voiceOf } from '../world/voice';
import { useT } from '../i18n/useT';
import { Mark } from './parts/Mark';

const next = <Mark of="next" says="thành" />;
const format = (n: number) => n.toLocaleString('vi-VN', { maximumFractionDigits: 4 });
const delta = (a: number, b: number) => (
  <>
    {format(a)} {next} {format(b)} ({b > a ? '+' : '−'}{format(Math.abs(b - a))})
  </>
);

/** What the robe, the jade and the moves of the set change, and in one line everything else that is given up. */
function Given({ before, after }: { before: Hero; after: Hero }) {
  const t = useT('world'),
    v = voiceOf(before),
    lost = losses(before, after),
    worn = changedRelics(before, after),
    choices = changedChoices(before, after);
  const named = (of: Choice['of'], value: Choice['old']) => {
    if (of === 'art') return titles[value as keyof typeof titles];
    if (of !== 'pair') return t(`relics.${of}-${value}` as 'relics.root-focus');
    const [a, b] = value as Family[];
    return t('relics.both', { a: familyName[a], b: familyName[b] });
  };
  const gone = choices.flatMap((c) => {
    if (c.of === 'pair') return dropped(c.old, c.now).map((f) => familyName[f]);
    if (c.of === 'alternate') return c.old ? [t('relics.alternate')] : [];
    return c.of === 'art' && c.old === 'none' ? [] : [named(c.of, c.old)];
  });
  const without = (rule: string) => <p data-loss="true">{t('relics.without', { rule: v(rule) })}</p>;
  return (
    <>
      {worn.map(({ place, old, now }) => (
        <Fragment key={place}>
          <p>
            {!old && t(`relics.${place}`) + ' · '}{t(`relics.${old ?? 'none'}`)} {next} {t(`relics.${now ?? 'none'}`)}
          </p>
          {now && <p>{v(t(`relics.${now}Rule`))}</p>}
          {now === 'calm' && without(t('relics.calmTakes'))}
          {old && without(t(`relics.${old}Rule`))}
        </Fragment>
      ))}
      {choices.map(({ of, old, now }) => (
        <p key={of}>
          <b>{v(t(`relics.${of}`))}</b> {v(named(of, old))} {next} {v(named(of, now))}
        </p>
      ))}
      {!!gone.length && without(gone.join(' · '))}
      {lost.length ? (
        <p className="world-alert">
          {t('relics.lost')} {v(lost.join(' · '))}
        </p>
      ) : (
        !worn.some(({ old, now }) => old || (now && 'takes' in relics[now])) &&
        !choices.length && <p>{t(paid(before, after) ? 'relics.lostPrice' : 'relics.lostNothing')}</p>
      )}
    </>
  );
}
export function WorldCompare({ before, after, workshop }: { before: Hero; after: Hero; workshop?: boolean }) {
  const { changes, effects, cost } = compareGear(before, after);
  const v = voiceOf(before);
  return (
    <section className="world-compare" aria-label="So trang bị">
      <div>
        <span><b>Đang đeo</b>{v(gearLabel(before))}</span>
        <span><b>Dự tính</b>{voiceOf(after)(gearLabel(after))}</span>
      </div>
      {changes.map(([label, a, b]) => (
        <p key={label} data-loss={b < a}><b>{label}</b> {delta(a, b)}</p>
      ))}
      {!changes.length && !effects.includes('Chỉ đổi hình') && <p>Chỉ số đang dùng không đổi</p>}
      {effects.map(text => <p key={text}>{v(text)}</p>)}
      {enabled(after, 'relics') && <Given before={before} after={after} />}
      {!workshop && <p><b>Chi phí</b> {cost.join(' · ') || 'Miễn phí'}</p>}
    </section>
  );
}
