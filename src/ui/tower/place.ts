/** What lies under a page of the tower: the lobby, a run that waits, or one that has ended. */
import type { Screen } from '../store';

export type Place = 'title' | 'run' | 'over';

export const placeOf = (screen: Screen): Place => (screen === 'title' ? 'title' : screen === 'dead' || screen === 'verdict' ? 'over' : 'run');
