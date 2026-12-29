/** Only fetched together with the first of them. */
import type { LordKind } from '../../world/lords';
import { DragonShow } from './dragon';
import { FoxShow } from './fox';
import { GiantShow } from './giant';
import type { Show, Staging } from './show';

export const shows: Record<LordKind, new (staging: Staging) => Show> = { dragon: DragonShow, giant: GiantShow, fox: FoxShow };
