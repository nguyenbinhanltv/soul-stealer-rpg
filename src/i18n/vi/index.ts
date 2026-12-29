/** Vietnamese. */
import type english from '../en';
import account from './account';
import arms from './arms';
import choices from './choices';
import common from './common';
import controls from './controls';
import fight from './fight';
import foes from './foes';
import gifts from './gifts';
import glossary from './glossary';
import hub from './hub';
import keys from './keys';
import notices from './notices';
import settings from './settings';
import title from './title';
import world from './world';
import worldSettings from './worldSettings';

export default { account, arms, choices, common, controls, fight, foes, gifts, glossary, hub, keys, notices, settings, title, world, worldSettings } satisfies Record<keyof typeof english, unknown>;
