/** Everything on screen during a run. It stays mounted under the menus and only fades. */
import { useRef, type Dispatch } from 'react';
import { REGRIP } from '../../engine/regrip';
import { flags } from '../../flags';
import { useT } from '../../i18n/useT';
import { useFocusWhen } from '../hooks';
import { useHud, type GameCommands, type HudBanner } from '../store';
import type { TouchInput } from '../touch/TouchControls';
import { Arsenal } from './Arsenal';
import { Announcer, Headline, Notes, useBanners, type Action } from './Banners';
import { Gifts } from '../parts/Gifts';
import { BossBar } from './BossBar';
import { DuelPanel } from './DuelPanel';
import { Fight } from './Fight';
import { Offer } from './Offer';
import { SCENES } from './queue';
import { QuickControls } from './QuickControls';
import { RankPanel } from './RankPanel';
import { Vitals } from './Vitals';
import { WavePanel } from './WavePanel';

interface HudProps {
  game: GameCommands & { readonly input: TouchInput };
  /** False while a menu covers the run. */
  active: boolean;
  touch: boolean;
}

function Radar(){
  const t = useT('tower');
  const text=useHud(s=>s.radar);
  if (!text) return null;
  if (flags.hub) return <p className="tower-strikes" aria-label={t('fight.strikes')}>{text}</p>;
  return <div aria-label={t('fight.strikes')} style={{position:'absolute',top:'25%',left:'50%',transform:'translateX(-50%)',fontVariantNumeric:'tabular-nums',pointerEvents:'none',background:'#130f0ed9',padding:'3px 9px',borderBottom:'1px solid #ce755e',whiteSpace:'nowrap',color:'#fff2ca'}}>{text}</div>;
}

/** He has put a page away, and nothing moves until his hand is back or the ring has run down. */
function Waits() {
  const t = useT('tower');
  const at = useHud((s) => s.regrip);
  if (!at) return null;
  return (
    <div className="regrip" role="status" style={{ left: `${at.x}%`, top: `${at.y}%` }}>
      <svg viewBox="-50 -50 100 100" aria-hidden="true">
        <circle r="47" />
        <circle className="regrip__left" r="47" pathLength={1} style={{ animationDuration: `${REGRIP}s` }} />
      </svg>
      <p>{t('fight.ready')}</p>
    </div>
  );
}

/** The layout that the tower has had to itself. */
function Corners({ game, active, touch, notes, dispatch }: HudProps & { notes: readonly HudBanner[]; dispatch: Dispatch<Action> }) {
  const t = useT('tower');
  const rival = useHud(s=>s.rivalDelta);
  const stance = useHud(s=>s.practice?.arts ? s.stance : undefined);
  const duel = useHud((s) => s.duel);
  return (
    <>
      <div className="hud__top">
        <div className="hud__status">
          {duel ? (
            <DuelPanel kind={duel} />
          ) : (
            <>
              <WavePanel />
              <RankPanel />
              <Gifts />
            </>
          )}
        </div>
        <BossBar />
        <QuickControls game={game} />
        <Notes banners={notes} dispatch={dispatch} />
      </div>
      <div className="hud__bottom">
        <Vitals />
        <Arsenal game={game} touch={touch} />
      </div>
      {active && rival && <div style={{position:'absolute',top:'32%',right:'4%',background:'#13262bdf',color:'#aee9ef',padding:'4px 8px'}}>{rival}</div>}
      {active && stance && <button type="button" className="button" style={{position:'absolute',right:'3%',top:'34%',pointerEvents:'auto',fontSize:'1rem',minWidth:'auto'}}
        aria-label={t('fight.stance', { name: t(`fight.stance${stance}`) })} onClick={()=>game.changeStance()}>{t(`fight.stance${stance}`)} ⇄</button>}
    </>
  );
}

export function Hud({ game, active, touch }: HudProps) {
  const t = useT('tower');
  const root = useRef<HTMLDivElement>(null);
  const { headline, notes, spoken, dispatch } = useBanners();
  // Buttons of the menu that just closed take the focus with them; keys and Tab should start here.
  useFocusWhen(active, root);

  return (
    <div ref={root} className="hud" role="region" aria-label={t('fight.screen')} tabIndex={-1} inert={!active}>
      <div className="bars" aria-hidden="true" />
      <Offer game={game} />
      {/* In the new layout the headlines are scenes only. All else has its place in the strip. */}
      <Headline banner={flags.hub && headline && !SCENES.has(headline.kind) ? null : headline} dispatch={dispatch} />
      {flags.hub ? <Fight game={game} active={active} touch={touch} /> : <Corners game={game} active={active} touch={touch} notes={notes} dispatch={dispatch} />}
      {active && <Radar/>}
      {active && <Waits />}
      <Announcer banner={spoken} />
    </div>
  );
}
