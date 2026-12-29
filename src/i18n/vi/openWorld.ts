/** Vietnamese, for the open world alone. */
import type english from '../en/openWorld';
import craft from './craft';
import dealings from './dealings';
import lessons from './lessons';
import receipts from './receipts';
import refusals from './refusals';
import tales from './tales';
import things from './things';
import tidings from './tidings';

export default { craft, dealings, lessons, receipts, refusals, tales, things, tidings } satisfies Record<keyof typeof english, unknown>;
