/** Vietnamese, for the open world alone. */
import type english from '../en/openWorld';
import boards from './boards';
import craft from './craft';
import dealings from './dealings';
import dungeons from './dungeons';
import lessons from './lessons';
import lords from './lords';
import receipts from './receipts';
import refusals from './refusals';
import rift from './rift';
import story from './story';
import things from './things';
import tidings from './tidings';

export default { boards, craft, dealings, dungeons, lessons, lords, receipts, refusals, rift, story, things, tidings } satisfies Record<keyof typeof english, unknown>;
