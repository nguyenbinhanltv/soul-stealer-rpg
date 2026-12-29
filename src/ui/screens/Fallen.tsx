import { useEffect, useRef, useState } from 'react';
import { surpasses } from '../../engine/record';
import { DAILY } from '../../game/config';
import { clock, count, percent, rankAt, rankIn, times } from '../format';
import { useT } from '../../i18n/useT';
import { useFocusWhen } from '../hooks';
import { Button } from '../parts/Button';
import { Gifts } from '../parts/Gifts';
import { Lords } from '../parts/Lords';
import { Signature } from '../parts/Signature';
import { useHud, type GameCommands } from '../store';
import { PracticeResult } from './Sandbox';
import { Menu, type MenuScreenProps } from './Menu';
import { nameOf } from './pages';

/** The last blow often lands mid-mash, so the buttons wait until the result has been seen. */
const ARM_MS = 1100;

function WaveReached() {
  const t = useT('tower');
  const wave = useHud((s) => s.wave);
  const points = useHud((s) => s.rankPoints);
  const time = useHud((s) => s.time);
  const best = useHud((s) => s.best);
  const rank = useHud((s) => s.rank);
  const drill = useHud(s => s.drill);
  const offline = useHud(s => s.offline);
  const practice = useHud((s) => s.practice);
  const onTrial = useHud((s) => s.onTrial);
  // The record already includes this run.
  const farthest = !surpasses(best ?? { wave: 0, points: 0, time: 0 }, { wave, points, time });
  return (
    <div className="fallen__result">
      <p className="fallen__wave display">Floor {wave}</p>
      <p className="fallen__best">{drill ? 'Rehearsal · Unranked' : offline ? 'Offline' : practice?.school ? 'Sword School · Unranked' : practice ? 'Sandbox' : onTrial ? DAILY.meaning : farthest || !best ? 'Your farthest run' : `Your farthest run: floor ${best.wave}, ${count(best.points)} points`}</p>
      <p className="fallen__rank">
        <span className="display" lang="vi">
          {rankAt(rank).name}
        </span>{' '}
        <span className="display-italic">{rankIn(t, rank)}</span>
      </p>
      <Gifts named />
      <Lords named />
    </div>
  );
}

function RunFigures() {
  const points = useHud((s) => s.rankPoints);
  const time = useHud((s) => clock(s.time));
  const power = useHud((s) => times(s.power));
  const kills = useHud((s) => s.kills);
  const bosses = useHud((s) => s.bossKills);
  const downfall = useHud((s) => s.downfall);
  const figures = [
    ['Points', count(points)],
    ['Time', time],
    ['Enemies defeated', count(kills)],
    ['Bosses defeated', count(bosses)],
    ['Power', power],
  ];
  if (downfall) {
    const { by, worst, share } = downfall;
    figures.push(['Felled by', nameOf(by)]);
    // Nobody needs to be told twice.
    if (share < 1) figures.push(['Hurt most by', `${nameOf(worst)}, ${percent(share)}`]);
  }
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
  const t = useT('tower');
  const root = useRef<HTMLElement>(null);
  const again = useRef<HTMLButtonElement>(null);
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setArmed(true), ARM_MS);
    return () => clearTimeout(timer);
  }, []);
  const ready = useHud(s => s.rewindReady);
  const covered = useHud((s) => s.ladderOpen);
  const drill = useHud(s => s.drill);
  const offline = useHud(s => s.offline);
  const practice = useHud((s) => s.practice);
  const onTrial = useHud((s) => s.onTrial);
  useFocusWhen(open, root);
  useFocusWhen(open && armed && !covered, again);

  return (
    <Menu ref={root} className="fallen" labelledBy="fallen-title" open={open && !covered} modal>
      <h2 id="fallen-title" className="menu__title display">
        You have fallen
      </h2>
      <WaveReached />
      <RunFigures />
      <div className="fallen__entry" inert={!armed}>
        {drill ? 'Rehearsal · no score' : offline ? 'Offline run ended' : practice ? <PracticeResult game={game} /> : <Signature game={game} />}
      </div>
      <div className="menu__actions" inert={!armed}>
        {ready && <div className="fallen__others" aria-label="Unranked rehearsal">
          {[3,5,10].map(sec => <Button key={sec} onClick={() => game.rewind(sec)}>Rewind {sec}s</Button>)}
        </div>}
        <Button ref={again} primary onClick={() => game.again()}>
          {drill ? 'Repeat rehearsal' : 'Rise again'}
        </Button>
        <div className="fallen__others">
          {!drill && !offline && !practice && <Button onClick={() => game.openLadder(onTrial ? 'day' : 'all')}>{t('glossary.leaderboard')}</Button>}
          <Button onClick={() => game.toTitle()}>Back to title</Button>
        </div>
      </div>
    </Menu>
  );
}
