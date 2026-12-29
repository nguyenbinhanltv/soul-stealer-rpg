/** All that the player can set, over the title or the pause. */
import { useRef } from 'react';
import { flags } from '../../flags';
import { useT } from '../../i18n/useT';
import { SettingsPage } from '../hub/SettingsPage';
import { useFocusWhen } from '../hooks';
import { Button } from '../parts/Button';
import { ControlList } from '../parts/ControlList';
import { Journal } from '../parts/Journal';
import { Profile } from '../parts/Profile';
import { useHud, type GameCommands } from '../store';
import { Menu, type MenuScreenProps } from './Menu';

/** How to play with thumbs or a gamepad, for whom the keys further down are of no use. During a run the pause has it. */
function Controls({ touch }: { touch: boolean }) {
  const t = useT('tower');
  const pad = useHud((s) => s.pad);
  if (!touch && !pad) return null;
  return (
    <section className="settings__part">
      <h3 className="menu__label">{t('controls.list')}</h3>
      <ControlList touch={touch} />
    </section>
  );
}

/**
 * The page of settings as the tower has it. What is kept in this browser is only handed out between two runs, and with
 * the lobby the runs that are kept stand among the records.
 */
export function TowerSettings({ game, touch, reset }: { game: GameCommands; touch: boolean; reset?: () => void }) {
  const title = useHud((s) => s.screen === 'title');
  return (
    <SettingsPage mode="tower" game={game} touch={touch} reset={reset}>
      {title && flags.hub && <Controls touch={touch} />}
      {title && !flags.hub && <Journal game={game} />}
      {title && <Profile />}
    </SettingsPage>
  );
}

export function Settings({ game, open, touch }: MenuScreenProps<GameCommands>) {
  const t = useT('tower');
  const back = useRef<HTMLButtonElement>(null);
  useFocusWhen(open, back);
  return (
    <Menu className="settings" labelledBy="settings-title" open={open} modal>
      <div className="settings__sheet">
        <h2 id="settings-title" className="menu__title display">
          {t('common.settings')}
        </h2>
        <div className="settings__list" tabIndex={0} role="region" aria-labelledby="settings-title">
          <TowerSettings game={game} touch={touch} />
        </div>
        <div className="settings__foot">
          <Button ref={back} primary hint={touch ? undefined : 'Esc'} onClick={() => game.closeSettings()}>
            {t('common.back')}
          </Button>
          <Button onClick={() => game.resetSettings()}>{t('settings.resetAll')}</Button>
        </div>
      </div>
    </Menu>
  );
}
