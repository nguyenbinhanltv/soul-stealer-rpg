import { useState } from 'react';
import { serverNow } from '../net/world';
import { budget, canHunt, nodeFor, type Gather } from '../world/expedition';
import { say, thing } from '../world/say';
import type { AdventureProps } from './WorldAdventure';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';
import { kept, number, opening, placeIn, useLines, useWords } from './words';

export function WorldHunt({ hero: h, frame, track, send, open, busy }: AdventureProps) {
  const log = h.journey!.hunt!,
    now = serverNow(),
    v = useWords(h),
    t = useLines(h),
    b = budget(log, now);
  const campName = (i: number) => opening(placeIn(v, 'shore', 'camp' + i));
  const [route, choose] = useState(() => log.known.slice(0, 1));
  const [options, set] = useState(['20', '40', '12', '1', '0', 'none', '0']);
  const material = options[5] as Gather | 'none';
  const error =
    frame.area !== 'shore'
      ? say('trips.onShore')
      : frame.combat
        ? say('trips.inFight')
        : canHunt(h, now);
  const minutes = (n: number) => t('plan.minutes', { n });
  const eligible = material === 'none' || (route.some((i) => nodeFor(material, i)) && b.materials > 0);
  const summary = [
    minutes(+options[0]),
    t('trips.sumRetreat', { left: options[1] }),
    t('trips.metres', { metres: options[2] }),
    t(options[3] === '1' ? 'craft.bladesTooSmall' : 'craft.onlyCutsSmall'),
    options[4] === '1' ? t('trips.sumGoOn') : t('trips.sumStop'),
    material !== 'none' &&
      (options[6] === '0'
        ? t('trips.sumGather', { good: v(thing(material)).toLowerCase() })
        : t('trips.sumGatherTo', { good: v(thing(material)).toLowerCase(), most: options[6] })),
  ].filter(Boolean);
  const row = (label: string, i: number, pairs: string[][]) => (
    <>
      <p className="settings__label">{label}</p>
      <Choice
        label={label}
        className="choice--words"
        options={pairs.map(([value, name]) => ({ value, name, content: name }))}
        value={options[i]}
        onChange={(v) => {
          const a = options.slice();
          a[i] = v;
          if (i === 5) a[6] = '0';
          set(a);
        }}
      />
    </>
  );
  const counts = (ns: number[], name: (n: string) => string) => ns.map((n) => [String(n), name(String(n))]);
  return (
    <>
      <p className="settings__label">
        {t('trips.budget', { xp: b.day, n: b.materials })}
      </p>
      {error ? (
        <>
          <p className="world-unmet">{v(error)}</p>
          {(frame.area !== 'shore' || !log.known.length) && <Button onClick={() => open('map')}>{t('field.openMap')}</Button>}
          {h.linked && !h.journey?.story.choices.length && <Button onClick={() => open('story')}>{t('trips.chapterOne')}</Button>}
        </>
      ) : (
        <>
          <p>{t('trips.routeRule')}</p>
          <div className="world-row">
            {log.known.map((i) => (
              <button
                className="choice__option"
                key={i}
                aria-pressed={route.includes(i)}
                disabled={route.length === 3 && !route.includes(i)}
                onClick={() => choose(route.includes(i) ? route.filter((n) => n !== i) : [...route, i])}
              >
                {route.includes(i) ? route.indexOf(i) + 1 + ' · ' : ''}
                {campName(i)}
              </button>
            ))}
          </div>
          <details className="world-options">
            <summary>
              {t('trips.how')} · {summary.join(' · ')}
            </summary>
            {row(t('trips.time'), 0, counts([10, 20, 40], (n) => minutes(+n)))}
            {row(t('trips.retreat'), 1, counts([25, 40, 60], (n) => n + '%'))}
            {row(t('trips.radius'), 2, counts([8, 12, 16], (n) => t('trips.metres', { metres: n })))}
            {row(t('trips.moves'), 3, [
              ['0', t('craft.onlyCuts')],
              ['1', t('craft.bladesToo')],
            ])}
            {row(t('trips.healed'), 4, [
              ['0', t('field.halt')],
              ['1', t('trips.goOn')],
            ])}
            {h.journey?.features.includes('jobs') &&
              row(t('trips.gather'), 5, [
                ['none', t('trips.nothing')],
                ['reed', v(thing('reed'))],
                ['ore', v(thing('ore'))],
              ])}
            {material !== 'none' &&
              row(t('trips.enough'), 6, [['0', t('trips.untilEnd')], ...counts([1, 2, 4, 8], (n) => n)])}
          </details>
          <p>
            {t('trips.rule')}
          </p>
          <p>
            {t('trips.endRule')}
          </p>
          {!route.length ? (
            <p className="world-unmet">{t('trips.chooseCamp')}</p>
          ) : !eligible ? (
            <p className="world-unmet">
              {!b.materials
                ? t('trips.enoughToday')
                : material === 'ore'
                  ? t('trips.oreCamps')
                  : t('trips.reedCamp')}
            </p>
          ) : (
            <Button
              primary
              disabled={busy}
              onClick={() => {
                track('camp' + route[0]);
                send('trip:' + options.join(':') + ':' + route.join(','));
              }}
            >
              {t('trips.start')}
            </Button>
          )}
        </>
      )}
      {log.reports.length > 0 && <p className="settings__label">{t('trips.latest')}</p>}
      {log.reports.map((r) => (
        <p key={r.run}>
          {r.reason ? v(kept(r.reason, r.why && [r.why])) : t('trips.broken')} ·{' '}
          {t('hunts.minutes', { m: Math.floor(r.seconds / 60), s: r.seconds % 60 })} ·{' '}
          {t('trips.kills', { n: r.kills })} · {t('trips.xp', { xp: number(r.xp) })} ·{' '}
          {t('loadout.ash', { amount: r.ash })}
          {r.gather && ' · ' + t('trips.gathered', { goods: v(say(`wares.${r.gather}`, { n: r.amount })).toLowerCase() })}
        </p>
      ))}
    </>
  );
}
