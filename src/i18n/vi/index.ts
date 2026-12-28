/** Vietnamese. */
import type english from '../en';
import arena from './arena';
import arms from './arms';
import choices from './choices';
import common from './common';
import controls from './controls';
import glossary from './glossary';
import settings from './settings';
import title from './title';
import world from './world';
import worldSettings from './worldSettings';

export default { arena, arms, choices, common, controls, glossary, settings, title, world, worldSettings } satisfies Record<keyof typeof english, unknown>;
