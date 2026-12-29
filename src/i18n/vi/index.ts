/** Vietnamese. */
import type english from '../en';
import account from './account';
import arena from './arena';
import arms from './arms';
import choices from './choices';
import common from './common';
import controls from './controls';
import fight from './fight';
import foes from './foes';
import gate from './gate';
import gifts from './gifts';
import glossary from './glossary';
import hub from './hub';
import hunts from './hunts';
import keys from './keys';
import lobby from './lobby';
import notices from './notices';
import relics from './relics';
import settings from './settings';
import title from './title';
import world from './world';
import worldSettings from './worldSettings';

export default { account, arena, arms, choices, common, controls, fight, foes, gate, gifts, glossary, hub, hunts, keys, lobby, notices, relics, settings, title, world, worldSettings } satisfies Record<keyof typeof english, unknown>;
