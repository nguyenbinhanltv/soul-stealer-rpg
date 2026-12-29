/**
 * What the player has set for himself. Only what he has touched is kept, so that everything else follows the device:
 * the quality its graphics card, and how much moves the wish of the system. He always has the last word.
 */
import type { SoundLevel, OutputProfile } from '../audio/Soundscape';
import type { QualityLevel } from '../render/contracts';
import type { WarningColor } from '../render/palette';
import { browserLanguage, type Language, LANGUAGES } from '../i18n/language';
import { readBinds, type Binds } from './commands';
import { readKeys, type KeyChoice } from './keys';

import { readSection, saveSection } from './profile';
/** Goes up when a field changes its meaning. A field that is added or that goes needs no new one. */
const VERSION = 1;
/** Where the sound level was kept before there were settings. */
const OLD_SOUND = 'hon-kiem.sound';

export type Strength = 'off' | 'soft' | 'full';
export type Volume = 0 | 25 | 50 | 75 | 100;

export interface Settings {
  language: Language;
  autoSlash: boolean;
  /** Time stands still on a heavy hit, and crawls after the last of a wave. */
  stops: boolean;
  impact: Strength;
  slowdown: boolean;
  precise: boolean;
  focusTarget: boolean;
  patterns: boolean;
  finisher: boolean;
  masterySilks: boolean;
  quality: QualityLevel;
  radar: boolean;
  temporal: boolean;
  distantLod: boolean;
  inkFlow: boolean;
  weather: boolean;
  iceLut: boolean;
  staticShadows: boolean;
  targetFps: 30|45|60;
  adaptive: boolean;
  shake: Strength;
  flashes: Strength;
  /** The camera leaves him now and then: for the entrance of a lord, for a last stroke, for a new season. */
  looks: boolean;
  /** A heavy blow is felt in the gamepad or the phone. */
  rumble: boolean;
  warning: WarningColor;
  sound: SoundLevel;
  output: OutputProfile;
  accents: boolean;
  music: Volume;
  fieldMusic: Volume;
  effects: Volume;
  others: Volume;
  allyFx: Strength;
  largeText: boolean;
  keys: KeyChoice;
  /** The keys for the commands of `commands.ts`, with the switch `keys`. Missing until he chooses one there: until then they
   * follow from `keys`, which stays as it is for whoever turns the switch off again. */
  binds?: Binds;
}

/** What he has touched. */
export type Chosen = Readonly<Partial<Settings>>;

/** Everything but the keys is one of a few. */
export type Field = Exclude<keyof Settings, 'keys' | 'binds'>;

/** All that a field may be, in the order in which it is offered. */
export const ALLOWED: { readonly [K in Field]: readonly Settings[K][] } = {
  language: LANGUAGES,
  autoSlash: [true, false],
  stops: [true, false],
  impact: ['off', 'soft', 'full'],
  slowdown: [true, false],
  precise: [false, true],
  focusTarget: [false, true],
  patterns: [false, true],
  finisher: [false, true],
  masterySilks: [false, true],
  quality: ['low', 'medium', 'high'],
  radar: [false,true],
  temporal: [false,true],
  distantLod: [false,true],
  inkFlow: [false,true],
  weather: [false,true],
  iceLut: [false,true],
  staticShadows: [false,true],
  targetFps:[30,45,60],
  adaptive: [true, false],
  shake: ['off', 'soft', 'full'],
  flashes: ['off', 'soft', 'full'],
  looks: [true, false],
  rumble: [true, false],
  warning: ['vermilion', 'yellow'],
  sound: ['off', 'soft', 'full'],
  output: ['flat', 'phone', 'headphones'],
  accents: [false, true],
  music: [0, 25, 50, 75, 100],
  fieldMusic: [0, 25, 50, 75, 100],
  effects: [0, 25, 50, 75, 100],
  others: [0, 25, 50, 75, 100],
  allyFx: ['full', 'soft', 'off'],
  largeText: [false, true],
};

export const SHARE: Record<Strength, number> = { off: 0, soft: 0.4, full: 1 };

/** `calm`: the system has been asked for less motion. */
export function settingsOf(chosen: Chosen, { quality, calm }: { quality: QualityLevel; calm: boolean }): Settings {
  const strength = calm ? 'off' : 'full';
  return { language: browserLanguage(), autoSlash: true, stops: true, impact: 'full', slowdown: true, precise: false, focusTarget: false, patterns: false, finisher: false, masterySilks: false, rumble: true, quality, radar: false, temporal: false, distantLod: false, inkFlow: false, weather: false, iceLut: false, staticShadows: false, adaptive: true, targetFps:60, shake: strength, flashes: strength, looks: !calm, warning: 'vermilion', sound: 'full', output: 'flat', accents: false, music: 100, fieldMusic: chosen.music ?? 50, effects: 100, others: 100, allyFx: 'full', largeText: false, keys: {}, ...chosen };
}

const isAllowed = (field: string, value: unknown): boolean => Object.hasOwn(ALLOWED, field) && (ALLOWED[field as Field] as readonly unknown[]).includes(value);

function fitting(kept: object): Chosen {
  const chosen: Chosen = Object.fromEntries(Object.entries(kept).filter(([field, value]) => isAllowed(field, value)));
  const binds = 'binds' in kept && readBinds(kept.binds);
  return { ...chosen, ...('keys' in kept && { keys: readKeys(kept.keys) }), ...(binds && { binds }) };
}

export function readChosen(): Chosen {
  try {
    const kept = readSection('settings');
    if (kept === null) return fitting({ sound: localStorage.getItem(OLD_SOUND) });
    const { version, chosen } = JSON.parse(kept) as { version?: unknown; chosen?: unknown };
    // A page that is older than the record cannot know what its fields mean.
    if (typeof version === 'number' && version <= VERSION && chosen !== null && typeof chosen === 'object') return fitting(chosen);
  } catch {
    // Storage can be blocked or hold anything. Everything then follows the device.
  }
  return {};
}

export function writeChosen(chosen: Chosen): void {
  try {
    saveSection('settings', JSON.stringify({ version: VERSION, chosen }));
  } catch {
    // It then lasts for this visit only.
  }
}
