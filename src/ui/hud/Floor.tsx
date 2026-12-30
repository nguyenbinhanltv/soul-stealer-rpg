/** Upper right, in the circle that is a map elsewhere: how far he has come towards the next lord, and what is left of this floor. */
import { useRef } from 'react';
import { flags } from '../../flags';
import { DUEL, OMENS, stepOf, WAVES_PER_ZONE } from '../../game/config';
import type { EnemyKind } from '../../game/types';
import type { Say } from '../../i18n';
import { useT } from '../../i18n/useT';
import { glossOf, pointed, stopwatch } from '../format';
import { ActionHint } from '../parts/Button';
import { Dial } from '../parts/Dial';
import { Icon } from '../parts/icons';
import { PAGES } from '../screens/pages';
import { useHud, type GameCommands, type HudState } from '../store';
import { useVoice } from '../voice';
import { goalOf } from './WavePanel';

/** One of five parts of the ring, from just right of the top, in the units of `.tower-ring`. */
const PART = 'M4.800 -54.800A55 55 0 0 1 50.600 -21.500';
const TURN = 360 / WAVES_PER_ZONE;

/** How much of this floor is done, 0 to 1. Those still to come are counted from its start, so the highest count is all of them. */
function useDone(): number {
  const all = useRef({ wave: 0, foes: 1 });
  return useHud(({ wave, wavePhase, remaining, boss }) => {
    if (all.current.wave !== wave) all.current = { wave, foes: 1 };
    if (wavePhase === 'fighting') all.current.foes = Math.max(all.current.foes, remaining);
    if (wavePhase === 'cleared') return 1;
    if (wavePhase === 'boss') return boss ? 1 - boss.hp : 0;
    return wavePhase === 'fighting' ? 1 - remaining / all.current.foes : 0;
  });
}

function Ring() {
  const step = useHud((s) => stepOf(s.wave));
  const done = useDone();
  const ways = useHud((s) => s.ways);
  return (
    <svg viewBox="-67 -67 134 134" aria-hidden="true">
      <circle r="62" />
      {Array.from({ length: WAVES_PER_ZONE }, (_, i) => (
        <g key={i} transform={`rotate(${i * TURN})`} data-lord={i === WAVES_PER_ZONE - 1}>
          <path d={PART} />
          {i < step && <path className="tower-ring__done" d={PART} pathLength={1} strokeDasharray={(i < step - 1 ? 1 : done) + ' 1'} />}
        </g>
      ))}
      {ways.map((way) => (
        <path key={way} className="tower-ring__way" d="M0 -66L4.500 -59H-4.500Z" transform={`rotate(${way * 22.5})`} />
      ))}
    </svg>
  );
}

/** What stands under the number of the floor. */
const leftOf = (t: Say, { wavePhase, remaining }: HudState): string =>
  wavePhase === 'boss' ? t('fight.lordShort') : wavePhase === 'fighting' ? t('fight.leftShort', { n: remaining }) : '';

function Climb() {
  const t = useT('tower');
  const wave = useHud((s) => s.wave);
  const left = useHud((s) => leftOf(t, s));
  return (
    <>
      <Ring />
      <b className="display">{wave}</b>
      <small>{left}</small>
    </>
  );
}

function Watch({ kind }: { kind: EnemyKind }) {
  const t = useT('tower');
  const time = useHud((s) => stopwatch(s.duelTime));
  const remaining = useHud((s) => s.remaining);
  return (
    <>
      <svg viewBox="-67 -67 134 134" aria-hidden="true">
        <circle r="62" />
      </svg>
      <b className="display" role="timer" data-long>
        {pointed(t, time)}
      </b>
      <small>{DUEL.foes[kind].count > 1 && t('fight.leftShort', { n: remaining })}</small>
    </>
  );
}

/** Whom he fights in a duel, unless the bar of a lord says so, and the time to beat. */
function Match({ kind }: { kind: EnemyKind }) {
  const t = useT('tower');
  const rush = useHud((s) => s.rush);
  const best = useHud((s) => s.duels[kind]?.time ?? null);
  const named = useHud((s) => s.boss !== null);
  const { name } = PAGES[kind];
  const meaning = glossOf(name, t(`foes.${kind}`));
  const { par } = DUEL.foes[kind];
  const goal = rush
    ? t('fight.gates', { gate: rush.gate + 1, gates: rush.route ? 4 : 10, time: pointed(t, stopwatch(rush.total)) })
    : best === null || best > par
      ? t('fight.par', { seconds: par })
      : t('fight.best', { time: pointed(t, stopwatch(best)) });
  return (
    <>
      {!named && (
        <p>
          <b lang="vi">{name}</b> {meaning && '· ' + meaning}
        </p>
      )}
      <p>{goal}</p>
    </>
  );
}

/** What is said of a floor only where it is not like the others: the omen over it, and what he has to do before he can fight. */
function News() {
  const t = useVoice();
  const practice = useHud((s) => s.practice);
  const omen = useHud((s) => s.omen);
  const gloss = omen && glossOf(OMENS[omen].name, t(`fight.${omen}`));
  const lit = useHud((s) => s.lit);
  const laden = useHud((s) => s.laden);
  // The ring counts the foes, and the bar says what to do about a lord.
  const goal = useHud((s) => (s.boss || (s.wavePhase === 'fighting' && !s.gate && !s.offer && s.bolts === 0) ? '' : goalOf(t, s)));
  return (
    <>
      {practice && <p>{t(practice.school ? 'notices.schoolName' : 'title.sandbox')}</p>}
      {omen && (
        <p data-omen={omen} data-lit={lit} title={t(`fight.${omen}Brief`)}>
          <b lang="vi">{OMENS[omen].name}</b>
          {(lit || gloss) && <span>{'\u00a0· ' + (lit ? t('fight.lit') : gloss)}</span>}
        </p>
      )}
      {laden > 0 && (
        <p data-omen="levin">
          <b lang="vi">{t('notices.levinName')}</b>
          {'\u00a0· ' + t('fight.laden', { n: laden })}
        </p>
      )}
      {goal && <p>{goal}</p>}
    </>
  );
}

export function Floor({ game }: { game: GameCommands }) {
  const t = useT('tower');
  const duel = useHud((s) => s.duel);
  const wave = useHud((s) => s.wave);
  const season = useHud((s) => s.biome);
  const rival = useHud((s) => s.rivalDelta);
  const stance = useHud((s) => (s.practice?.arts ? s.stance : undefined));
  return (
    <>
      <Dial label={t('fight.progress')} opens={duel ? t('hub.map') : t('fight.floorOf', { floor: wave, season: t(`glossary.${season}`) })} open={() => game.enterGroup('map')} hint={flags.keys && <ActionHint action="map" />}>
        <span className="tower-ring">
          <Icon name={season} />
          {duel ? <Watch kind={duel} /> : <Climb />}
        </span>
      </Dial>
      <div className="hub-goal tower-news">
        {duel ? <Match kind={duel} /> : <News />}
        {rival && <p>{rival}</p>}
        {stance && (
          <button type="button" aria-label={t('fight.stance', { name: t(`fight.stance${stance}`) })} onClick={() => game.changeStance()}>
            {t(`fight.stance${stance}`)} ⇄
          </button>
        )}
      </div>
    </>
  );
}
