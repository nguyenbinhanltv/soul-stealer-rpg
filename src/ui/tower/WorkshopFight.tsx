import { useRef, useState } from 'react';
import { stepOf } from '../../game/config';
import { ROLES } from '../../game/workshops/types';
import type { Say } from '../../i18n';
import { useT } from '../../i18n/useT';
import { useFocusWhen } from '../hooks';
import { Button } from '../parts/Button';
import { Menu } from '../screens/Menu';
import { useHud, type GameCommands, type HudBanner, type WorkshopHud, type WorkshopStart } from '../store';
import { WorkshopChoices } from './WorkshopChoices';
import { CraftMark } from './WorkshopScroll';

/** The lord's combat body is shared with the warden. Never advertise the warden's art instead of the current scene. */
export function useWorkshopLord(t: Say) {
  const site = useHud((s) => s.workshop?.site);
  const role = useHud((s) => s.workshop?.role);
  const second = useHud((s) => !!s.workshop?.site && s.boss?.phase === 2);
  if (!site) return null;
  const lord = ROLES[site][2];
  return {
    // A defeat animation can outlive a practice restart. Only linger on the floor of that boss.
    present: role === lord,
    name: t(`workshops.${lord}`),
    hint: second ? t(`workshops.${site}Return`) : t(`workshops.${site}Cue`),
  };
}

export function useWorkshopBanner(t: Say, kind?: HudBanner['kind']) {
  const site = useHud((s) => s.workshop?.site);
  if (!site) return null;
  switch (kind) {
    case 'wave':
      return { title: t(`workshops.${site}`), sub: t(`workshops.${site}Hint`) };
    case 'boss':
    case 'entrance':
    case 'phase':
      return { title: t(`workshops.${ROLES[site][2]}`), sub: kind === 'phase' ? t(`workshops.${site}Second`) : t(`workshops.${site}Hint`) };
    case 'zone':
      return { title: t(`workshops.${site}`), sub: t(`workshops.${site}Tale`) };
    default:
      return null;
  }
}

function result(t: Say, state: WorkshopHud) {
  const { feedback, ticks = 0 } = state;
  if (!feedback) return '';
  if (feedback === 'late' || feedback === 'early') return t(`workshops.${feedback}`, { ticks, ms: Math.round((ticks / 60) * 1000) });
  return t(`workshops.${feedback}`);
}

/** The hint gives way to a short response only during a counter. There is no second HUD for the four workshops. */
export function WorkshopCue() {
  const t = useT('tower');
  const state = useHud((s) => s.workshop);
  const hide = useHud((s) => s.entrance || !!s.offer || s.awaits || s.wavePhase === 'cleared');
  const boss = useHud((s) => !!s.boss);
  if (hide || !state?.site || state.complete) return null;
  const { site, role, elite, ready, feedback, start } = state;
  if (!ready && !feedback && !start.demo) return null;
  const caption = start.demo
    ? t('workshops.watch')
    : elite
      ? t(`workshops.${site}Elite`)
      : role && !boss
        ? t(`workshops.${role}`)
        : t(`workshops.${site}`);
  return (
    <div className="atelier__cue" role="status">
      <span>{caption}</span>
      <span>{ready ? t('workshops.loan') : feedback ? result(t, state) : t(`workshops.${site}Hint`)}</span>
    </div>
  );
}

export function WorkshopReport() {
  const t = useT('tower');
  const state = useHud((s) => s.workshop);
  if (!state) return null;
  const { site, start } = state;
  if (state.main) {
    if (!site) return null;
    return (
      <div className="atelier__lesson">
        <span className="display">{t(`workshops.${site}`)}</span>
        <p>{t(`workshops.${site}Hint`)}</p>
        {start.calling === 'seal' && <p className="page-soft">{t('workshops.sealCover')}</p>}
      </div>
    );
  }
  return (
    <div className="atelier__lesson">
      <span className="display">
        {t(site ? `workshops.${site}` : 'workshops.title')} · {t(`glossary.${start.calling}`)}
      </span>
      <p>{start.site ? t('workshops.practiceOnly') : t('workshops.local')}</p>
      <p>
        {t('workshops.seed')} {start.seed}
      </p>
      {site && <p>{t(`workshops.${site}Hint`)}</p>}
    </div>
  );
}

export function WorkshopEnd({ game, state }: { game: GameCommands; state: WorkshopHud }) {
  const t = useT('tower');
  const hero = useRef<HTMLButtonElement>(null);
  const [configure, setConfigure] = useState(false);
  const wave = useHud((s) => s.wave);
  const biome = useHud((s) => s.biome);
  const { start, site, complete } = state;
  const demo = start.demo;
  const latest: WorkshopStart = { ...start, site: site ?? 'paper', biome, demo: false, step: site ? stepOf(wave) : 1 };
  useFocusWhen(!configure, hero);
  return (
    <Menu className="atelier-end" modal open labelledBy="atelier-result">
      <div className="atelier-end__body">
        <header>
          {site && <CraftMark site={site} />}
          <div>
            <p>
              {t(site ? `workshops.${site}` : 'workshops.title')} · {t('workshops.step', { n: wave })}
            </p>
            <h2 id="atelier-result" className="display">
              {t(demo ? 'workshops.demoEnd' : complete ? 'workshops.cleared' : 'run.fallen')}
            </h2>
          </div>
        </header>
        {configure ? (
          <WorkshopChoices initial={latest} game={game} rehearsal />
        ) : (
          <>
            {demo && <p>{t('workshops.demoNote')}</p>}
            {site && (
              <p>
                {result(t, state)} {complete && !demo ? t(`workshops.${site}Tale`) : t(`workshops.${site}Hint`)}
              </p>
            )}
            <p className="page-soft">
              {t(`glossary.${start.calling}`)} · {t(`glossary.${biome}`)} · {t('workshops.seed')} {start.seed}
            </p>
            {!complete && site && <p className="page-soft">{t('workshops.lessonNote')}</p>}
          </>
        )}
        <div className="atelier__actions">
          {!configure && (
            <>
              <Button ref={hero} primary onClick={() => (demo ? game.startWorkshop?.({ ...start, demo: false }) : game.again())}>
                {t(demo ? 'workshops.practice' : start.site ? 'workshops.retry' : 'lobby.enterTower')}
              </Button>
              {site && !complete && <Button onClick={() => game.startWorkshop?.(latest)}>{t('workshops.again')}</Button>}
            </>
          )}
          <Button onClick={() => setConfigure(!configure)}>{t(configure ? 'common.back' : 'workshops.choose')}</Button>
          <Button onClick={() => game.toTitle()}>{t('run.toTitle')}</Button>
        </div>
      </div>
    </Menu>
  );
}
