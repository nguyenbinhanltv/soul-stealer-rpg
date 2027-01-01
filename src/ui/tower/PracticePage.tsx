/** The sandbox in the frame. Whatever begins here ends the run that waits. */
import { useT } from '../../i18n/useT';
import { Button } from '../parts/Button';
import { SandboxParts, useSetup } from '../screens/Sandbox';
import type { GameCommands } from '../store';
import type { Place } from './place';
import { WorkshopChoices } from './WorkshopChoices';

export function PracticePage({ game, place, tab }: { game: GameCommands; place: Place; tab?: string }) {
  const t = useT('tower');
  const [setup, set] = useSetup();
  if (tab === 'workshops') return <WorkshopChoices game={game} />;
  return (
    <div className="sandbox page-sandbox">
      {place === 'run' && <p className="settings__hint">{t('pages.ends')}</p>}
      <SandboxParts game={game} setup={setup} set={set}>
        <Button primary onClick={() => game.practice(setup)}>
          {t('practice.begin')}
        </Button>
      </SandboxParts>
    </div>
  );
}
