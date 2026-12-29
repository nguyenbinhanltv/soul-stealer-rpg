/** Vietnamese, for the open world alone. */
import type english from '../en/openWorld';
import craft from './craft';
import dealings from './dealings';
import dungeons from './dungeons';
import lessons from './lessons';
import lords from './lords';
import receipts from './receipts';
import refusals from './refusals';
import story from './story';
import things from './things';
import tidings from './tidings';

export default { craft, dealings, dungeons, lessons, lords, receipts, refusals, story, things, tidings } satisfies Record<keyof typeof english, unknown>;
