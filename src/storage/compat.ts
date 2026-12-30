/** The name of the rules of this version (scripts/rules.ts). A test holds it against what comes out of src/game. */
export const TODAY = 'd5badad1fdf97854';

/**
 * Rules from before whose tapes come to the same with those of today, to the last digit. An unfinished run, a replay in the
 * journal and a file with his saves go on working after a release only if the version that wrote them is in here.
 *
 * Whoever changes the rules puts the name from before in here, once scripts/verify/rules-same.mjs has found no difference. If
 * there is one, all the names in here have to go: what he has saved cannot be played on, and he has to be told so.
 */
const SAME: ReadonlySet<string> = new Set([
  // From before the dash knew its exact direction. Their tapes have that bit clear.
  '94cc84aa8d26f7fe',
  'dde75c490a95143d',
  // From before Xuyên Vân was a skill of its own.
  '89316244f358ac4d',
  // From before a run said what he fights as. Whatever does not say it is the swordsman's.
  '9c36874c0c1a41bb',
  // From before the fist fighter. Whatever they have written is the swordsman's, and for him nothing has changed.
  '84c39c1f8b024c87',
  // From before the master of seals. Nothing has changed for the two who were there.
  '35b9a53319686d38',
]);

export const compatible = (saved: string, rules: string): boolean => saved === rules || (SAME.has(saved) && rules.length === 16);
