/** The pages of the tower. He climbs alone, so there is no group for company. */
import type { Book } from './hub/way';

export type TowerPage = 'character' | 'arts' | 'map' | 'records' | 'settings';

export const towerBook: Book<TowerPage> = {
  character: ['character'],
  arts: ['arts'],
  map: ['map'],
  records: ['records'],
  menu: ['settings'],
};
