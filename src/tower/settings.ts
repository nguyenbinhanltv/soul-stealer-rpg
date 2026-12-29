/**
 * The settings that go with an account: the language, the keys, and what helps somebody to see and to follow a fight.
 * How the picture is drawn, how loud it is and what a hand holds are matters of the device and stay on it.
 *
 * Each of them carries the moment it was set, and the newest wins. So the language chosen on the phone and the keys
 * chosen at the desk are both there afterwards.
 */
import { ALLOWED, type Chosen, type Field, type Settings } from '../engine/settings';
import { readBinds } from '../engine/commands';
import { readKeys } from '../engine/keys';

export const SHARED = [
  'language', 'keys', 'binds',
  'shake', 'flashes', 'looks', 'stops', 'impact', 'slowdown', 'warning', 'patterns', 'radar', 'largeText',
  'autoSlash', 'focusTarget',
] as const satisfies readonly (keyof Settings)[];
export type Shared = (typeof SHARED)[number];
/** `at` in milliseconds. Without a value it was given back to the device. */
export interface Choice {
  at: number;
  value?: Settings[Shared];
}
export type Choices = Partial<Record<Shared, Choice>>;

export const isShared = (field: string): field is Shared => (SHARED as readonly string[]).includes(field);

function valueOf(field: Shared, value: unknown): Settings[Shared] | undefined {
  if (field === 'keys' || field === 'binds') {
    const keys = field === 'binds' ? readBinds(value) : value !== null && typeof value === 'object' ? readKeys(value) : undefined;
    // In order, because a table gives them back in another one.
    return keys && Object.fromEntries(Object.entries(keys).sort());
  }
  return (ALLOWED[field as Field] as readonly unknown[]).includes(value) ? (value as Settings[Shared]) : undefined;
}
/** Down to what is known. `ahead` is how far the clock of whoever sent it is before ours, and nothing was set later than
 * `now`: a clock that runs fast would otherwise win for as long as it does. Nobody knows when a setting with 0 was made,
 * and no clock changes that. */
export function readChoices(value: unknown, now = Infinity, ahead = 0): Choices {
  const raw = (value !== null && typeof value === 'object' ? value : {}) as Partial<Record<string, Partial<Choice> | null>>;
  const choices: Choices = {};
  for (const field of SHARED) {
    const { at, value: given } = raw[field] ?? {};
    if (typeof at !== 'number' || !Number.isFinite(at)) continue;
    const known = given === undefined ? undefined : valueOf(field, given);
    if (given !== undefined && known === undefined) continue;
    choices[field] = { at: at > 0 ? Math.max(0, Math.min(now, Math.floor(at - ahead))) : 0, ...(known !== undefined && { value: known }) };
  }
  return choices;
}

const text = ({ value }: Choice) => JSON.stringify(value) ?? '';
const later = (a: Choice, b: Choice) => a.at > b.at || (a.at === b.at && text(a) >= text(b));
/** Of each setting the one that was made last. */
export function newest(a: Choices, b: Choices): Choices {
  const choices: Choices = {};
  for (const field of SHARED) {
    const [x, y] = [a[field], b[field]];
    const won = x && y ? (later(x, y) ? x : y) : (x ?? y);
    if (won) choices[field] = won;
  }
  return choices;
}
export const sameChoices = (a: Choices, b: Choices): boolean => JSON.stringify(newest(a, {})) === JSON.stringify(newest(b, {}));

/** What the device has chosen, with what the account knows better. Everything else on the device stays as it is. */
export function withChoices(chosen: Chosen, choices: Choices): Chosen {
  const next: Record<string, unknown> = { ...chosen };
  for (const field of SHARED) {
    const choice = choices[field];
    if (!choice) continue;
    if (choice.value === undefined) delete next[field];
    else next[field] = choice.value;
  }
  return next as Chosen;
}
/** What a device says about its own settings. `times` tells when each was set. One from before anybody wrote that down
 * gives way to whatever the account has. */
export function choicesOf(chosen: Chosen, times: Partial<Record<Shared, number>>): Choices {
  const choices: Choices = {};
  for (const field of SHARED) {
    const at = times[field];
    if (field in chosen) choices[field] = { at: at ?? 0, value: chosen[field] as Settings[Shared] };
    else if (at !== undefined) choices[field] = { at };
  }
  return choices;
}
