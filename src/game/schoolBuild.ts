/** Small closed catalog. Save files carry IDs, never evaluated stats or mutable effects. */
import { Math } from './exact';

export const SKILLS = {
  pursuit: { cost: 1, requires: '', description: 'Dash follow-up keeps the finisher for 6 extra ticks.' },
  flow: { cost: 1, requires: 'pursuit', description: 'Landing a dash finisher refunds 0.4s of dash recovery.' },
  anchor: { cost: 1, requires: '', description: 'Gain 12 poise and 6 health.' },
  bulwark: { cost: 1, requires: 'anchor', description: 'Keep armor while winding up the second cut too.' },
  focus: { cost: 1, requires: '', description: 'A perfect guard grants two extra ticks of timing tolerance on the next guard.' },
  riposte: { cost: 1, requires: 'focus', description: 'Perfect parry restores 2 health.' },
} as const;
export type Skill = keyof typeof SKILLS;
export const AUGMENTS = ['plain','cyclone','lunge'] as const;
export type Augment = typeof AUGMENTS[number];

export const GEAR = {
  reed:  { slot: 'weapon', set: '',      label: 'Reed · balanced', rank: 0 },
  sun:   { slot: 'weapon', set: 'Dawn',  label: 'Sun · +8 power', rank: 0 },
  mist:  { slot: 'weapon', set: 'Mist',  label: 'Rain · +8 tempo', rank: 1 },
  cord:  { slot: 'charm',  set: '',      label: 'Cord · balanced', rank: 0 },
  coal:  { slot: 'charm',  set: 'Dawn',  label: 'Coal · +6% power', rank: 1 },
  pearl: { slot: 'charm',  set: 'Mist',  label: 'Pearl · +14 health', rank: 0 },
} as const;
export type Gear = keyof typeof GEAR;
export interface Build {
  skills: Skill[];
  augment: Augment;
  weapon: Gear;
  charm: Gear;
}

export function starter(): Build {
  return { skills: [], augment: 'plain', weapon: 'reed', charm: 'cord' };
}
export const mastery = (xp: number) => Math.min(4, Math.floor(xp / 25));
export const points = (xp: number) => 2 + mastery(xp);
export const spent = (build: Build) => build.skills.reduce((n,k) => n + SKILLS[k].cost, 0);

export function validBuild(b: Build, xp: number): boolean {
  if (!b || !Array.isArray(b.skills) || b.skills.length > 6 || !AUGMENTS.includes(b.augment)) return false;
  if (new Set(b.skills).size !== b.skills.length) return false;
  for (const skill of b.skills) {
    if (typeof skill !== 'string' || !Object.hasOwn(SKILLS, skill)) return false;
    const parent = SKILLS[skill].requires;
    if (parent && !b.skills.includes(parent)) return false;
  }
  for (const slot of ['charm','weapon'] as const) {
    const id = b[slot];
    if (typeof id !== 'string' || !Object.hasOwn(GEAR,id) || GEAR[id].slot !== slot || GEAR[id].rank > mastery(xp)) return false;
  }
  return spent(b) <= points(xp) && (b.augment === 'plain' || b.skills.includes('pursuit'));
}

/** Add points, then additive percentages. Half the gain above soft, never exceed cap. */
export function stat(base: number, flat: number, percent: number, soft: number, cap: number) {
  const raw = (base + flat) * (1 + percent / 100);
  return Math.max(0, Math.min(cap, raw <= soft ? raw : soft + (raw - soft) * .5));
}

export function resolveBuild(b: Build) {
  const set = GEAR[b.weapon].set;
  const resonance = set && set === GEAR[b.charm].set ? set : '';
  const anchor = b.skills.includes('anchor');
  return {
    power: stat(100, b.weapon === 'sun' ? 8 : 0, (b.charm === 'coal' ? 6 : 0) + (resonance === 'Dawn' ? 10 : 0), 115, 125),
    tempo: stat(100, b.weapon === 'mist' ? 8 : 0, resonance === 'Mist' ? 8 : 0, 110, 120),
    health: stat(0, (anchor ? 6 : 0) + (b.charm === 'pearl' ? 14 : 0), 0, 16, 24),
    poise: stat(30, anchor ? 12 : 0, resonance === 'Mist' ? 10 : 0, 42, 50),
    resonance,
  } as const;
}

export function enroll(build: Build, effects: boolean) {
  const stats = resolveBuild(build);
  return {
    stats, skills: build.skills.slice(), augment: build.augment, effects,
    snapshot: 1, followUntil: -1, graceUntil: -1, branch: false,
    poise: stats.poise, recoverAt: 0, focus: false,
    perfects: 0, flanks: 0, breaks: 0, cancels: 0, finishers: 0,
  };
}
export type School = ReturnType<typeof enroll>;
