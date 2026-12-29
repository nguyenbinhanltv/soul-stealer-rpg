/**
 * Everything the player can set: one entry for each, in the order of the page, with the modes that go by it. Every mode
 * shows the same page (`SettingsPage.tsx`) with what applies to it. What a setting may be is in `engine/settings.ts`.
 */
import type { Settings } from '../../engine/settings';
import { flags } from '../../flags';
import type { PlainKey } from '../../i18n';
import type { ModeId } from '../../modes';

/** The headings of the page. The language stands above the first of them. */
export const PARTS = ['fight', 'picture', 'audio'] as const;

export interface Entry {
  /** Nothing for the two that have a place of their own: the language comes first and the keys come last. */
  part?: (typeof PARTS)[number];
  modes: readonly ModeId[];
  /** Outside the tower only the preview of the open world goes by it so far. */
  preview?: boolean;
  label: PlainKey;
  hint?: PlainKey;
  /** What it is called outside the tower, where it does something else. */
  beyond?: { label?: PlainKey; hint?: PlainKey };
  /** Words of its own for what it can be. */
  choices?: Readonly<Record<string, PlainKey>>;
}

const ALL: readonly ModeId[] = ['tower', 'world', 'arena'];
const TOWER: readonly ModeId[] = ['tower'];
/** The arena is fought in the open world. */
const WORLD: readonly ModeId[] = ['world', 'arena'];

type Setting = Exclude<keyof Settings, 'binds'>;
/** The type asks for every field of `Settings`, so none can be forgotten. The keys are one entry, however they are kept. */
export const SETTINGS: { readonly [F in Setting]: Entry } = {
  language: { modes: ALL, label: 'common.language' },

  autoSlash: { part: 'fight', modes: TOWER, label: 'settings.autoSlash', hint: 'settings.autoSlashHint' },
  stops: { part: 'fight', modes: TOWER, label: 'settings.stops', hint: 'settings.stopsHint' },
  impact: { part: 'fight', modes: TOWER, label: 'settings.impact', hint: 'settings.impactHint' },
  slowdown: { part: 'fight', modes: TOWER, label: 'settings.slowdown', hint: 'settings.slowdownHint' },
  radar: { part: 'fight', modes: TOWER, label: 'settings.radar', hint: 'settings.radarHint' },
  precise: { part: 'fight', modes: ALL, label: 'settings.precise', hint: 'settings.preciseHint' },
  focusTarget: { part: 'fight', modes: TOWER, label: 'settings.focusTarget', hint: 'settings.focusTargetHint' },
  patterns: { part: 'fight', modes: ALL, label: 'settings.patterns', hint: 'settings.patternsHint' },
  rumble: { part: 'fight', modes: ALL, label: 'settings.rumble', hint: 'settings.rumbleHint', beyond: { hint: 'worldSettings.rumbleHint' } },
  warning: { part: 'fight', modes: ALL, label: 'settings.warning', hint: 'settings.warningHint' },

  quality: { part: 'picture', modes: ALL, label: 'settings.quality' },
  temporal: { part: 'picture', modes: ALL, label: 'settings.temporal', hint: 'settings.temporalHint' },
  distantLod: { part: 'picture', modes: TOWER, label: 'settings.distantLod', hint: 'settings.distantLodHint' },
  inkFlow: { part: 'picture', modes: TOWER, label: 'settings.inkFlow', hint: 'settings.inkFlowHint' },
  weather: { part: 'picture', modes: TOWER, label: 'settings.weather', hint: 'settings.weatherHint' },
  iceLut: { part: 'picture', modes: TOWER, label: 'settings.iceLut', hint: 'settings.iceLutHint' },
  // The scenery always keeps them, in a way of its own.
  staticShadows: { part: 'picture', modes: flags.scenery ? [] : TOWER, label: 'settings.staticShadows', hint: 'settings.staticShadowsHint' },
  targetFps: { part: 'picture', modes: ALL, label: 'settings.targetFps', hint: 'settings.targetFpsHint' },
  adaptive: { part: 'picture', modes: ALL, label: 'settings.adaptive', hint: 'settings.adaptiveHint' },
  masterySilks: { part: 'picture', modes: TOWER, label: 'settings.masterySilks', hint: 'settings.masterySilksHint' },
  finisher: { part: 'picture', modes: TOWER, label: 'settings.finisher', hint: 'settings.finisherHint' },
  accents: { part: 'picture', modes: TOWER, label: 'settings.accents', hint: 'settings.accentsHint' },
  shake: { part: 'picture', modes: ALL, preview: true, label: 'settings.shake' },
  looks: { part: 'picture', modes: ALL, label: 'settings.looks', hint: 'settings.looksHint', beyond: { label: 'worldSettings.looks' } },
  flashes: { part: 'picture', modes: ALL, label: 'settings.flashes' },
  allyFx: {
    part: 'picture',
    modes: WORLD,
    preview: true,
    label: 'worldSettings.allyFx',
    hint: 'worldSettings.allyFxHint',
    // It never goes away altogether.
    choices: { full: 'worldSettings.allyFull', soft: 'worldSettings.allySoft', off: 'worldSettings.allyOff' },
  },
  largeText: { part: 'picture', modes: WORLD, preview: true, label: 'worldSettings.largeText' },

  sound: { part: 'audio', modes: ALL, label: 'settings.sound' },
  output: { part: 'audio', modes: ALL, label: 'settings.output' },
  music: { part: 'audio', modes: TOWER, label: 'settings.music' },
  fieldMusic: { part: 'audio', modes: WORLD, preview: true, label: 'worldSettings.fieldMusic', hint: 'worldSettings.fieldMusicHint' },
  effects: { part: 'audio', modes: ALL, label: 'settings.effects', beyond: { label: 'worldSettings.effects' } },
  others: { part: 'audio', modes: WORLD, preview: true, label: 'worldSettings.others' },

  keys: { modes: ALL, label: 'keys.title' },
};


/** What the page of a mode offers, in order. */
export const settingsIn = (mode: ModeId, preview = false): readonly Setting[] =>
  (Object.keys(SETTINGS) as Setting[]).filter((field) => {
    const entry = SETTINGS[field];
    return entry.modes.includes(mode) && (mode === 'tower' || preview || !entry.preview);
  });

/** What a setting is called in a mode. */
export function wordsOf(field: Setting, mode: ModeId): { label: PlainKey; hint?: PlainKey } {
  const { label, hint, beyond } = SETTINGS[field];
  // The hint of the tower tells of the tower, so another name does without it.
  return mode === 'tower' || !beyond ? { label, hint } : { label: beyond.label ?? label, hint: beyond.hint };
}
