/** How the rules of Tầng Kiếp are called: by the names that they have as oaths, which stay Vietnamese. */
import { OATHS } from '../../game/config';
import type { OathId } from '../../game/types';

/** A board may hold runs of a newer game than this page, with names that it has never heard. */
export const vowNames = (vows: readonly string[]): string => vows.map((id) => (Object.hasOwn(OATHS, id) ? OATHS[id as OathId].name : id)).join(' · ');
