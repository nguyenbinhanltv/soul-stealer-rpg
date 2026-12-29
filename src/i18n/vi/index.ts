/** Vietnamese. */
import type english from '../en';
import account from './account';
import arena from './arena';
import arms from './arms';
import choices from './choices';
import common from './common';
import controls from './controls';
import glossary from './glossary';
import hub from './hub';
import keys from './keys';
import lobby from './lobby';
import relics from './relics';
import settings from './settings';
import title from './title';
import world from './world';
import worldSettings from './worldSettings';

export default { account, arena, arms, choices, common, controls, glossary, hub, keys, lobby, relics, settings, title, world, worldSettings } satisfies Record<keyof typeof english, unknown>;
