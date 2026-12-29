/** How a duel has ended. */
import { useEffect, useRef, useState } from 'react';
import { flags } from '../../flags';
import type { Say } from '../../i18n';
import { useT } from '../../i18n/useT';
import { glossOf, percent, pointed, stopwatch } from '../format';
import { useFocusWhen } from '../hooks';
import { ArmsAhead } from '../parts/ArmsChoice';
import { Button } from '../parts/Button';
import { Laurels } from '../parts/Laurels';
import { useHud, type GameCommands } from '../store';
import { Menu, type MenuScreenProps } from './Menu';
import { routes,seasons,gifts,type Rush } from '../../engine/rush';
import { nameOf, PAGES } from './pages';

/** The last blow often lands mid-mash, so the buttons wait until the result has been seen. */
const ARM_MS = 700;

/** The season an expedition has reached, or the rule that a rush goes by. */
export const rushOf = (t: Say, { route, gate, mode }: Rush) => (route || mode === 'expedition' ? t(`glossary.${seasons[gate]}`).toLowerCase() : t(`run.${mode}`));

export function Verdict({ game, open, touch }: MenuScreenProps<GameCommands>) {
  const hint = flags.hub && !touch ? 'Enter' : undefined;
  const out = flags.hub ? 'pages.toLobby' : 'run.toTitle';
  const root = useRef<HTMLElement>(null);
  const again = useRef<HTMLButtonElement>(null);
  const [armed, setArmed] = useState(false);
  const t = useT('tower');
  const rush = useHud(s=>s.rush);
  const verdict = useHud((s) => s.verdict);
  useEffect(() => {
    const timer = setTimeout(() => setArmed(true), ARM_MS);
    return () => clearTimeout(timer);
  }, []);
  useFocusWhen(open, root);
  useFocusWhen(open && armed, again);
  // It keeps its words while it fades out.
  const last = useRef(verdict);
  if (verdict) last.current = verdict;
  if (!last.current) return null;
  const { kind, time, marks, before, best } = last.current;
  const { name } = PAGES[kind];
  const took = (seconds: number) => pointed(t, stopwatch(seconds));
  if (rush) {
    const limit=rush.route?4:10;
    const more = marks.won && rush.gate+1 < limit;
    const choices=more && rush.route ? routes[rush.gate+1] : null;
    return <Menu ref={root} className="fallen verdict" labelledBy="verdict-title" open={open} modal>
      <h2 id="verdict-title" className="menu__title display">
        {t(!marks.won ? 'run.fallen' : more ? 'run.gateCleared' : rush.route ? 'run.expeditionDone' : 'run.rushDone')}
      </h2>
      <div className="fallen__result">
      <p>{t('run.gateAt', { mode: rushOf(t, rush), gate: rush.gate+1, gates: limit, foe: name, time: took(time) })} {marks.unscathed && t('run.clean')}</p>
      <p>{t('run.tally', { cleared: rush.splits.length, time: took(rush.total), clean: rush.splits.filter(s=>s.clean).length })}</p>
      {rush.best && <p>{t('run.bestClear', { time: took(rush.best.time) })} {rush.best.flawless && t('run.flawless')}</p>}
      {more && <p>{t('run.nextHealth', { share: percent(rush.hp) })}</p>}
      </div>
      <details className="fallen__figures"><summary>{t('run.gateTimes')}</summary>
        {rush.splits.map((s,i) => <p key={i}>{i+1} · {took(s.time)} {s.clean && '◆'}</p>)}
      </details>
      <div className="menu__actions" inert={!armed}>
        <Button ref={again} primary hint={hint} onClick={() => more ? game.nextGate() : game.startRush(rush.mode)}>
          {choices ? t('run.healPath', { foe: t(`short.${choices[0]}`) }) : t(more ? 'run.nextGate' : rush.route ? 'run.restartExpedition' : 'run.restartRush')}
        </Button>
        {choices && <Button onClick={()=>game.nextGate(1)}>{t('run.giftPath', { gift: t(`short.${gifts[rush.gate]}`), foe: t(`short.${choices[1]}`) })}</Button>}
        <Button onClick={() => game.toTitle()}>{t(out)}</Button>
      </div>
    </Menu>;
  }
  // What he has shown before stays his, whether he did it again or not.
  const earned = (['won', 'swift', 'unscathed'] as const).filter((each) => marks[each] && !before[each]).length;
  const faster = marks.won && best !== null && time < best;

  return (
    <Menu ref={root} className="fallen verdict" labelledBy="verdict-title" open={open} modal>
      <h2 id="verdict-title" className="menu__title display">
        {t(marks.won ? 'run.duelWon' : 'run.fallen')}
      </h2>
      <div className="fallen__result">
        <p className="fallen__wave display">{took(time)}</p>
        <p className="fallen__best">
          {!marks.won && t('run.duelLost')}
          {marks.won && (best === null ? t('run.firstTime') : faster ? t('run.faster', { time: took(best - time) }) : t('run.bestTime', { time: took(best) }))}
        </p>
        <p className="fallen__rank">
          <span className="display" lang="vi">
            {name}
          </span>{' '}
          <span className="display-italic">{glossOf(name, nameOf(t, kind))}</span>
        </p>
      </div>
      <Laurels kind={kind} marks={marks} before={before} />
      <ArmsAhead earned={earned} />
      <div className="menu__actions" inert={!armed}>
        <Button ref={again} primary hint={hint} onClick={() => game.duel(kind)}>
          {t('run.duelAgain')}
        </Button>
        <div className="fallen__others">
          <Button onClick={() => game.leaveDuel()}>{t('run.toBook')}</Button>
          <Button onClick={() => game.toTitle()}>{t(out)}</Button>
        </div>
      </div>
    </Menu>
  );
}
