/** Whether a blow has been turned back: by a blade, or by arms that were held up against it. The seals and the week count both. */
import { STAGES } from '../game/fistTable';
import type { GameEvent } from '../game/types';

export const isStopped = (event: GameEvent): boolean =>
  event.type === 'parry' || (event.type === 'act' && event.skill === 'ward' && event.stage > STAGES.ward.stands && event.stage < STAGES.ward.gone);
