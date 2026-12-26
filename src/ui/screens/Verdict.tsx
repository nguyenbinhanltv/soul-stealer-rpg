/** How a duel has ended. */
import { useEffect, useRef, useState } from 'react';
import { stopwatch } from '../format';
import { useFocusWhen } from '../hooks';
import { ArmsAhead } from '../parts/ArmsChoice';
import { Button } from '../parts/Button';
import { Laurels } from '../parts/Laurels';
import { useHud, type GameCommands } from '../store';
import { Menu, type MenuScreenProps } from './Menu';
import { routes,seasons,gifts } from '../../engine/rush';
import { PAGES } from './pages';

/** The last blow often lands mid-mash, so the buttons wait until the result has been seen. */
const ARM_MS = 700;

export function Verdict({ game, open }: MenuScreenProps<GameCommands>) {
  const root = useRef<HTMLElement>(null);
  const again = useRef<HTMLButtonElement>(null);
  const [armed, setArmed] = useState(false);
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
  const { name, meaning } = PAGES[kind];
  if (rush) {
    const limit=rush.route?4:10;
    const more = marks.won && rush.gate+1 < limit;
    const choices=more && rush.route ? routes[rush.gate+1] : null;
    return <Menu ref={root} className="fallen verdict" labelledBy="verdict-title" open={open} modal>
      <h2 id="verdict-title" className="menu__title display">
        {!marks.won ? 'You have fallen' : more ? 'Gate cleared' : rush.route ? 'Tứ Quý complete' : 'Thập Quan complete'}
      </h2>
      <div className="fallen__result">
      <p>{rush.route?seasons[rush.gate]:rush.mode} · Gate {rush.gate+1}/{limit} · {name} · {stopwatch(time)} {marks.unscathed && '◆ Clean'}</p>
      <p>{rush.splits.length} cleared · {stopwatch(rush.total)} · {rush.splits.filter(s=>s.clean).length} clean</p>
      {rush.best && <p>Best clear · {stopwatch(rush.best.time)} {rush.best.flawless && '◆ Flawless seal'}</p>}
      {more && <p>Next gate · {Math.round(rush.hp*100)}% health</p>}
      </div>
      <details className="fallen__figures"><summary>Gate times</summary>
        {rush.splits.map((s,i) => <p key={i}>{i+1} · {stopwatch(s.time)} {s.clean && '◆'}</p>)}
      </details>
      <div className="menu__actions" inert={!armed}>
        <Button ref={again} primary onClick={() => more ? game.nextGate() : game.startRush(rush.mode)}>
          {choices ? 'Heal 35% · '+choices[0] : more ? 'Next gate' : rush.route ? 'Restart expedition' : 'Restart Boss Rush'}
        </Button>
        {choices && <Button onClick={()=>game.nextGate(1)}>Gain {gifts[rush.gate]} · {choices[1]}</Button>}
        <Button onClick={() => game.toTitle()}>Back to title</Button>
      </div>
    </Menu>;
  }
  // What he has shown before stays his, whether he did it again or not.
  const earned = (['won', 'swift', 'unscathed'] as const).filter((each) => marks[each] && !before[each]).length;
  const faster = marks.won && best !== null && time < best;

  return (
    <Menu ref={root} className="fallen verdict" labelledBy="verdict-title" open={open} modal>
      <h2 id="verdict-title" className="menu__title display">
        {marks.won ? 'The duel is yours' : 'You have fallen'}
      </h2>
      <div className="fallen__result">
        <p className="fallen__wave display">{stopwatch(time)}</p>
        <p className="fallen__best">
          {!marks.won ? 'Nothing is lost but the duel' : best === null ? 'Your first time' : faster ? `Faster than ever, by ${stopwatch(best - time)}` : `Your best time: ${stopwatch(best)}`}
        </p>
        <p className="fallen__rank">
          <span className="display" lang="vi">
            {name}
          </span>{' '}
          <span className="display-italic">{meaning}</span>
        </p>
      </div>
      <Laurels kind={kind} marks={marks} before={before} />
      <ArmsAhead earned={earned} />
      <div className="menu__actions" inert={!armed}>
        <Button ref={again} primary onClick={() => game.duel(kind)}>
          Again
        </Button>
        <div className="fallen__others">
          <Button onClick={() => game.leaveDuel()}>Back to the book</Button>
          <Button onClick={() => game.toTitle()}>Back to title</Button>
        </div>
      </div>
    </Menu>
  );
}
