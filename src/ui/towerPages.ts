/** The pages of the tower. He climbs alone, so there is no group for company. During a run the menu is the pause. */
import type { Book } from './hub/way';

export type TowerPage = 'character' | 'arts' | 'map' | 'records' | 'menu' | 'settings' | 'practice';

export const towerBook: Book<TowerPage> = {
  character: ['character'],
  arts: ['arts'],
  map: ['map'],
  records: ['records'],
  menu: ['menu', 'settings', 'practice'],
};
