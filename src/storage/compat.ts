import { isPressed } from '../game/tape';

/** The name of the rules of this version (scripts/rules.ts). A test holds it against what comes out of src/game. */
export const TODAY = '60eb18cdacbad587';
export const SEAL_COVER = '8759124fc18bcfa1';
export const BEFORE_SEAL_COVER = '7a7915834d36fda6';
const BEFORE_WORKSHOPS = '8e16d7ad11f40890';
/** From before Huyền Nguyệt, Thốn Lôi and Điểm Tinh, when there were other skills on Q. For the swordsman nothing else is different, see `playsOn`. */
export const BEFORE_STILLS = '5ac469612e8e0991';

/**
 * Rules with which a tape of the swordsman plays identically on the pre-expansion pond. An unfinished
 * run, a replay in the journal and a file with his saves go on working after a release only if the version that wrote them is in here.
 *
 * Whoever changes the rules puts the name from before in here, once scripts/verify/rules-same.mjs has found no difference. If
 * there is one, all the names in here have to go: what he has saved cannot be played on, and he has to be told so.
 *
 * What the two others have saved goes with the very same rules only: they grow in another measure since Thốn Lôi and Điểm Tinh.
 */
export const SAME: ReadonlySet<string> = new Set([
  // From before the dash knew its exact direction. Their tapes have that bit clear.
  '94cc84aa8d26f7fe',
  'dde75c490a95143d',
  // From before Xuyên Vân was a skill of its own.
  '89316244f358ac4d',
  // From before a run said what he fights as. Whatever does not say it is the swordsman's.
  '9c36874c0c1a41bb',
  // From before the fist fighter. Whatever they have written is the swordsman's, and for him nothing has changed.
  '84c39c1f8b024c87',
  // From before the master of seals.
  '35b9a53319686d38',
  // From before the two others were brought to the height of the swordsman.
  'd5badad1fdf97854',
  // From before the rules of Tầng Kiếp.
  'f3ea2280a1eac9da',
  BEFORE_WORKSHOPS,
]);

/** Local recordings have their rules alongside the bytes. The board has its own versioned rules bundle.
 * Never turn a journal entry or a resumed checkpoint from before the mixed course into a new run. */
export const pondRoute = (rules: string) =>
  rules === SEAL_COVER || rules === BEFORE_SEAL_COVER || SAME.has(rules) ? 'pond' : undefined;

/** `calling`: what the run was played as. Whatever does not say it is the swordsman's. `vows`: what he had sworn before he set out (Tầng
 * Kiếp). That is weighed anew every now and then, so a sworn run goes on from the last few versions only. */
export const compatible = (saved: string, rules: string, calling = 'sword', vows: readonly unknown[] = []): boolean =>
  saved === rules ||
  // Previous ordinary runs and sworn runs are read on the pond using their original rules ID.
  (rules === TODAY && calling === 'sword' && (saved === SEAL_COVER || saved === BEFORE_SEAL_COVER || saved === BEFORE_WORKSHOPS || saved === BEFORE_STILLS)) ||
  (saved === BEFORE_WORKSHOPS && rules === BEFORE_SEAL_COVER) ||
  ((saved === BEFORE_SEAL_COVER || saved === BEFORE_WORKSHOPS) && rules === SEAL_COVER) ||
  (!vows.length && calling === 'sword' && SAME.has(saved) && rules.length === 16);

/** `since`: the rules with which it went on after those had left it unfinished. The tape is written as it is saved, in base 64. */
export interface Saved {
  rules: string;
  since?: string;
  tape?: string;
}
/** Q does something else now, so a tape from before comes to the same only if nobody has pressed it. */
export function isUntouched({ rules, since = rules, tape }: Saved, own: string): boolean {
  if (since === own) return true;
  try {
    return !!tape && !isPressed(Uint8Array.from(atob(tape), (c) => c.charCodeAt(0)), 'thrust');
  } catch {
    return false;
  }
}
/** Whether what he has saved can be played again, or played on. */
export const playsOn = (saved: Saved, own: string, calling?: string, vows?: readonly unknown[]): boolean => compatible(saved.rules, own, calling, vows) && isUntouched(saved, own);
