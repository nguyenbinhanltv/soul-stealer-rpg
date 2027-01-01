import { useRef } from 'react';
import type { EnemyKind } from '../../game/types';
import { rankAt } from '../format';
import { useT } from '../../i18n/useT';
import { useFocusWhen } from '../hooks';
import { inWords } from '../notices';
import { Button } from '../parts/Button';
import { ControlList } from '../parts/ControlList';
import { Counters } from '../parts/Counters';
import { Gifts } from '../parts/Gifts';
import { Lords } from '../parts/Lords';
import { useHud, type GameCommands } from '../store';
import { useVoice } from '../voice';
import { PracticeResult } from './Sandbox';
import { WorkshopReport } from '../tower/WorkshopFight';
import { Menu, type MenuScreenProps } from './Menu';
import { nameOf, PAGES } from './pages';

function DuelSummary({ kind }: { kind: EnemyKind }) {
  const t = useT('tower');
  return (
    <p className="paused__run display-italic">
      {t('run.duelWith')} <span className="display" lang="vi">
        {PAGES[kind].name}
      </span>
      , {nameOf(t, kind).toLowerCase()}
    </p>
  );
}

function RunSummary() {
  const t = useVoice();
  const floor = useHud((s) => s.wave);
  const season = useHud((s) => s.biome);
  const rank = useHud((s) => s.rank);
  const onTrial = useHud((s) => s.onTrial);
  const vows = useHud((s) => s.sworn.length);
  const at = { floor, season: t(`glossary.${season}`) };
  return (
    <p className="paused__run display-italic">
      {vows ? t('run.vowedAt', { ...at, rules: t('vows.rules', { n: vows }) }) : t(onTrial ? 'run.trialAt' : 'run.at', at)} <span className="display" lang="vi">
        {rankAt(t, rank)}
      </span>
    </p>
  );
}

export function Paused({ game, open, touch }: MenuScreenProps<GameCommands>) {
  const t = useT('tower');
  const resume = useRef<HTMLButtonElement>(null);
  const rush = useHud(s => s.rush);
  const note = useHud(s => s.checkpointNote);
  const duel = useHud((s) => s.duel);
  const covered = useHud((s) => s.settingsOpen);
  useFocusWhen(open && !covered, resume);

  return (
    <Menu className="paused" labelledBy="paused-title" open={open && !covered} modal>
      <div className="paused__main">
        <h2 id="paused-title" className="menu__title display">
          {t('run.paused')}
        </h2>
        {duel ? <DuelSummary kind={duel} /> : <RunSummary />}
        {note && <p role="status">{inWords(t, note)}</p>}
        <PracticeResult game={game} />
        <WorkshopReport />
        <div className="menu__actions">
          <Button ref={resume} primary hint={touch ? undefined : 'Esc'} onClick={() => game.resume()}>
            {t('run.resume')}
          </Button>
          <Button onClick={() => (rush ? game.startRush(rush.mode) : duel ? game.duel(duel) : game.again())}>{t(rush?.route ? 'run.restartExpedition' : rush ? 'run.restartRush' : 'run.restart')}</Button>
          <Button onClick={() => game.openPicture()}>{t('controls.paint')}</Button>
          <Button onClick={() => game.openSettings()}>{t('common.settings')}</Button>
          {duel && !rush && <Button onClick={() => game.leaveDuel()}>{t('run.toBook')}</Button>}
          <Button onClick={() => game.toTitle()}>{t('run.toTitle')}</Button>
        </div>
        <Gifts named />
        <Lords named />
        <Counters />
      </div>
      <div className="paused__side">
        <h3 className="menu__label">{t('controls.list')}</h3>
        <ControlList touch={touch} />
      </div>
    </Menu>
  );
}
