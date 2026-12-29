/** The pages of the tower in the frame that all modes share, over the title or a fight that stands still. */
import { useT } from '../../i18n/useT';
import { Frame } from '../hub/Frame';
import { groupAt, groupsIn, type Stop } from '../hub/way';
import { useLinger, useWhileOpen } from '../hooks';
import { hasLinks, Links } from '../lobby/Links';
import { useHud, type GameCommands } from '../store';
import { towerBook, type TowerPage } from '../towerPages';
import type { MenuScreenProps } from './Menu';
import { TowerSettings } from './Settings';

function Page({ at, game, touch }: { at: Stop<TowerPage>; game: GameCommands; touch: boolean }) {
  const t = useT('tower');
  const title = useHud((s) => s.screen === 'title');
  if (at.page === 'settings') return <TowerSettings game={game} touch={touch} reset={() => game.resetSettings()} />;
  if (title && hasLinks(at.page)) return <Links page={at.page} game={game} />;
  return <p className="settings__hint">{t('hub.soon')}</p>;
}

export function TowerHub({ game, open, touch, linger }: MenuScreenProps<GameCommands> & { linger: number }) {
  const t = useT('tower');
  const trail = useHud((s) => s.trail);
  const paused = useWhileOpen(open, useHud((s) => s.screen === 'paused'));
  const { shown } = useLinger(trail.length ? trail : null, linger);
  const at = shown?.at(-1);
  if (!at) return null;
  return (
    <Frame
      fight="stops"
      t={t}
      title={t(at.page === 'settings' ? 'common.settings' : `hub.${at.page}`)}
      touch={touch}
      open={open}
      at={at}
      groups={{ all: groupsIn(towerBook), at: groupAt(towerBook, shown!), enter: (group) => game.enterGroup(group) }}
      close={() => game.closeSettings()}
      resume={paused ? () => game.resume() : undefined}
    >
      <Page key={at.id} at={at} game={game} touch={touch} />
    </Frame>
  );
}
