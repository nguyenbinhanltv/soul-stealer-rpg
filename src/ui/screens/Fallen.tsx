import { useEffect, useRef, useState } from 'react';
import { surpasses } from '../../engine/record';
import { flags } from '../../flags';
import type { EnemyKind } from '../../game/types';
import { useT } from '../../i18n/useT';
import { clock, countIn, percent, pointed, rankAt, rankIn, times } from '../format';
import { useFocusWhen } from '../hooks';
import { Brought } from '../parts/Brought';
import { Button } from '../parts/Button';
import { Gifts } from '../parts/Gifts';
import { Lords } from '../parts/Lords';
import { Signature } from '../parts/Signature';
import { useHud, type GameCommands } from '../store';
import { cameByGate, leaveByGate } from '../towerGate';
import { fighting, useVoice } from '../voice';
import { PracticeResult } from './Sandbox';
import { Menu, type MenuScreenProps } from './Menu';
import { calledOf, calledWithin, PAGES } from './pages';

/** The last blow often lands mid-mash, so the buttons wait until the result has been seen. */
const ARM_MS = 1100;

function WaveReached() {
  const t = useVoice();
  const wave = useHud((s) => s.wave);
  const points = useHud((s) => s.rankPoints);
  const time = useHud((s) => s.time);
  const best = useHud((s) => s.best);
  const rank = useHud((s) => s.rank);
  const drill = useHud(s => s.drill);
  const offline = useHud(s => s.offline);
  const practice = useHud((s) => s.practice);
  const onTrial = useHud((s) => s.onTrial);
  const vows = useHud((s) => s.sworn.length);
  // The record already includes this run.
  const farthest = !best || !surpasses(best, { wave, points, time });
  const told = () => {
    if (drill) return t('run.rehearsal');
    if (offline) return t('run.offline');
    if (practice) return t(practice.school ? 'run.school' : 'run.sandbox');
    if (onTrial) return t('glossary.daily');
    if (vows) return `${t('glossary.vowed')} · ${t('vows.rules', { n: vows })}`;
    return farthest ? t('run.farthest') : t('run.farthestWas', { floor: best.wave, points: best.points });
  };
  return (
    <div className="fallen__result">
      <p className="fallen__wave display">{t('run.reached', { floor: wave })}</p>
      <p className="fallen__best">{told()}</p>
      <p className="fallen__rank">
        <span className="display" lang="vi">
          {rankAt(t, rank)}
        </span>{' '}
        <span className="display-italic">{rankIn(t, rank)}</span>
      </p>
      <Gifts named />
      <Lords named />
    </div>
  );
}

function RunFigures() {
  const t = useT('tower');
  const points = useHud((s) => s.rankPoints);
  const time = useHud((s) => clock(s.time));
  const power = useHud((s) => pointed(t, times(s.power)));
  const kills = useHud((s) => s.kills);
  const bosses = useHud((s) => s.bossKills);
  const downfall = useHud((s) => s.downfall);
  const figures = [
    [t('run.points'), countIn(t, points)],
    [t('run.time'), time],
    [t('run.kills'), countIn(t, kills)],
    [t('run.bosses'), countIn(t, bosses)],
    [t('run.power'), power],
  ];
  if (downfall) {
    const { by, worst, byCraft, worstCraft, share } = downfall;
    figures.push([t('run.felledBy'), byCraft ? t(`workshops.${byCraft}`) : calledOf(t, by)]);
    // Nobody needs to be told twice.
    if (share < 1) figures.push([t('run.hurtBy'), t('run.hurtShare', { foe: worstCraft ? t(`workshops.${worstCraft}`) : calledOf(t, worst), share: percent(share) })]);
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

/** How to get away from what has felled him. In a duel everybody is the swordsman, so he alone is offered one with whoever dealt the blow. */
function Escape({ game, armed, alone }: { game: GameCommands; armed: boolean; alone: boolean }) {
  const t = useT('tower');
  const blow = useHud((s) => s.blow);
  const by = useHud((s) => s.downfall?.by);
  const own = useHud((s) => fighting(s.hand.calling) === 'sword');
  if (!flags.escapes || !blow || !by) return null;
  const foe = Object.hasOwn(PAGES, by) ? (by as EnemyKind) : null;
  return (
    <div className="fallen__escape" inert={!armed}>
      <p>
        <b>{t('run.escape')}</b> {t(`escapes.${blow}`)}
      </p>
      {alone && own && foe && (
        <Button onClick={() => game.duel(foe)}>
          <span className="fallen__whom">{t('run.faceAlone', { foe: calledWithin(t, foe) })}</span>
          <span className="fallen__briefly">{t('record.duel')}</span>
        </Button>
      )}
    </div>
  );
}

export function Fallen({ game, open, touch }: MenuScreenProps<GameCommands>) {
  const t = useT('tower');
  const root = useRef<HTMLElement>(null);
  const again = useRef<HTMLButtonElement>(null);
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setArmed(true), ARM_MS);
    return () => clearTimeout(timer);
  }, []);
  const ready = useHud(s => s.rewindReady);
  const covered = useHud((s) => s.ladderOpen || s.settingsOpen);
  const drill = useHud(s => s.drill);
  const offline = useHud(s => s.offline);
  const practice = useHud((s) => s.practice);
  const onTrial = useHud((s) => s.onTrial);
  const vows = useHud((s) => s.sworn.length);
  useFocusWhen(open, root);
  useFocusWhen(open && armed && !covered, again);

  return (
    <Menu ref={root} className="fallen" labelledBy="fallen-title" open={open && !covered} modal>
      <h2 id="fallen-title" className="menu__title display">
        {t('run.fallen')}
      </h2>
      <WaveReached />
      <RunFigures />
      <Escape game={game} armed={armed} alone={!drill && !offline && !practice} />
      <div className="fallen__entry" inert={!armed}>
        {drill ? t('run.rehearsalOver') : offline ? t('run.offlineOver') : practice ? <PracticeResult game={game} /> : (
          <>
            <Signature game={game} />
            <Brought />
          </>
        )}
      </div>
      <div className="menu__actions" inert={!armed}>
        {ready && <div className="fallen__others" aria-label={t('run.rewinds')}>
          {[3,5,10].map(sec => <Button key={sec} onClick={() => game.rewind(sec)}>{t('run.rewind', { seconds: sec })}</Button>)}
        </div>}
        <Button ref={again} primary hint={flags.hub && !touch ? 'Enter' : undefined} onClick={() => game.again()}>
          {t(drill ? 'run.rehearseAgain' : 'run.again')}
        </Button>
        <div className="fallen__others">
          {!drill && !offline && !practice && <Button onClick={() => game.openLadder(onTrial ? 'day' : vows ? `sworn-${vows}` : 'all')}>{t('glossary.leaderboard')}</Button>}
          {cameByGate() && <Button onClick={() => leaveByGate(game)}>{t('towerGate.back')}</Button>}
          <Button onClick={() => game.toTitle()}>{t(flags.hub ? 'pages.toLobby' : 'run.toTitle')}</Button>
        </div>
      </div>
    </Menu>
  );
}
