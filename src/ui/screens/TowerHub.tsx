/** The pages of the tower in the frame that all modes share: over the lobby, a fight that stands still, or the end of one. */
import { useT } from '../../i18n/useT';
import { Frame } from '../hub/Frame';
import { groupAt, groupsIn, type Stop } from '../hub/way';
import { useLinger, useWhileOpen } from '../hooks';
import { useHud, type GameCommands } from '../store';
import { ArtsPage } from '../tower/ArtsPage';
import { CharacterPage } from '../tower/CharacterPage';
import { MapPage } from '../tower/MapPage';
import { MenuPage } from '../tower/MenuPage';
import { placeOf, type Place } from '../tower/place';
import { PracticePage } from '../tower/PracticePage';
import { RecordsPage } from '../tower/RecordsPage';
import { towerBook, type TowerPage } from '../towerPages';
import type { MenuScreenProps } from './Menu';
import { TowerSettings } from './Settings';

function Page({ at, game, touch, place }: { at: Stop<TowerPage>; game: GameCommands; touch: boolean; place: Place }) {
  switch (at.page) {
    case 'character':
      return <CharacterPage place={place} />;
    case 'arts':
      return <ArtsPage at={at} game={game} place={place} />;
    case 'map':
      return <MapPage game={game} place={place} />;
    case 'records':
      return <RecordsPage at={at} game={game} place={place} />;
    case 'menu':
      return <MenuPage game={game} touch={touch} place={place} />;
    case 'settings':
      return <TowerSettings game={game} touch={touch} reset={() => game.resetSettings()} />;
    case 'practice':
      return <PracticePage game={game} place={place} />;
  }
}

export function TowerHub({ game, open, touch, linger }: MenuScreenProps<GameCommands> & { linger: number }) {
  const t = useT('tower');
  const trail = useHud((s) => s.trail);
  // What a page leads to is there at once, and the page still shows the same until it has faded out.
  const screen = useWhileOpen(open, useHud((s) => s.screen));
  const { shown } = useLinger(trail.length ? trail : null, linger);
  const at = shown?.at(-1);
  if (!at) return null;
  const { page } = at;
  return (
    <Frame
      fight="stops"
      t={t}
      title={t(page === 'settings' ? 'common.settings' : page === 'practice' ? 'title.sandbox' : `hub.${page}`)}
      touch={touch}
      open={open}
      at={at}
      groups={{ all: groupsIn(towerBook), at: groupAt(towerBook, shown!), enter: (group) => game.enterGroup(group) }}
      close={() => game.closeSettings()}
      resume={screen === 'paused' ? () => game.resume() : undefined}
      className="tower-page"
    >
      <Page key={at.id} at={at} game={game} touch={touch} place={placeOf(screen)} />
    </Frame>
  );
}
