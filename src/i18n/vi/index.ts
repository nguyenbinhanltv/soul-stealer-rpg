/** Vietnamese. */
import type english from '../en';
import arms from './arms';
import choices from './choices';
import common from './common';
import controls from './controls';
import glossary from './glossary';
import relics from './relics';
import settings from './settings';
import title from './title';
import world from './world';
import worldSettings from './worldSettings';

export default { arms, choices, common, controls, glossary, relics, settings, title, world, worldSettings } satisfies Record<keyof typeof english, unknown>;
