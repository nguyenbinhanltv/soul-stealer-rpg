/** The pages of the tower. He climbs alone, so there is no group for company. During a run the menu is the pause. */
import type { Book } from './hub/way';

/** `saves`, both sides of a save, is in no group. It opens from the lobby and from the menu, and is not what somebody comes
 * back to from a fight. */
export type TowerPage = 'character' | 'arts' | 'map' | 'records' | 'menu' | 'settings' | 'practice' | 'saves';

export const towerBook: Book<TowerPage> = {
  character: ['character'],
  arts: ['arts'],
  map: ['map'],
  records: ['records'],
  menu: ['menu', 'settings', 'practice'],
};
