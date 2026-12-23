import { useEffect, useRef, useState } from 'react';
import { RANKS } from '../../game/config';
import { clock, count } from '../format';
import { useFocusWhen } from '../hooks';
import { Button } from '../parts/Button';
import { Gifts } from '../parts/Gifts';
import { useHud, type GameCommands } from '../store';
import { Menu, type MenuScreenProps } from './Menu';

/** The last blow often lands mid-mash, so the buttons wait until the result has been seen. */
const ARM_MS = 1100;

function RankReached() {
  const { name, meaning } = RANKS[useHud((s) => s.rank)];
  const points = useHud((s) => s.rankPoints);
  const best = useHud((s) => s.best);
  return (
    <div className="fallen__rank">
      <p className="menu__label">Rank reached</p>
      <p className="fallen__rank-name display">
        <span lang="vi">{name}</span> <span className="fallen__rank-meaning display-italic">{meaning}</span>
      </p>
      <p className="fallen__points">
        {count(points)} points
        <span className="fallen__best">{points > 0 && points >= best ? 'New best' : `Best ${count(best)}`}</span>
      </p>
      <Gifts named />
    </div>
  );
}

function RunFigures() {
  const time = useHud((s) => clock(s.time));
  const kills = useHud((s) => s.kills);
  const souls = useHud((s) => s.devoured);
  const merges = useHud((s) => s.merges);
  const bosses = useHud((s) => s.bossKills);
  const figures = [
    ['Time', time],
    ['Enemies defeated', count(kills)],
    ['Souls devoured', count(souls)],
    ['Blades merged', count(merges)],
    ['Bosses defeated', count(bosses)],
  ];
  return (
    <dl className="fallen__figures">
      {figures.map(([label, value]) => (
        <div key={label} className="fallen__figure">
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Fallen({ game, open }: MenuScreenProps<GameCommands>) {
  const root = useRef<HTMLElement>(null);
  const again = useRef<HTMLButtonElement>(null);
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setArmed(true), ARM_MS);
    return () => clearTimeout(timer);
  }, []);
  useFocusWhen(open, root);
  useFocusWhen(open && armed, again);

  return (
    <Menu ref={root} className="fallen" labelledBy="fallen-title" open={open} modal>
      <h2 id="fallen-title" className="menu__title display">
        You have fallen
      </h2>
      <RankReached />
      <RunFigures />
      <div className="menu__actions" inert={!armed}>
        <Button ref={again} primary onClick={() => game.start()}>
          Rise again
        </Button>
        <Button onClick={() => game.toTitle()}>Back to title</Button>
      </div>
    </Menu>
  );
}
