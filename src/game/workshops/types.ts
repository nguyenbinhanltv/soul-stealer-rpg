import type { EnemyKind } from '../types';

export const SITES = ['paper', 'kiln', 'puppet', 'drum'] as const;
export type Site = (typeof SITES)[number];
export type Role =
  | 'marten'
  | 'brush'
  | 'fan'
  | 'beetle'
  | 'buffalo'
  | 'jester'
  | 'stork'
  | 'strongman'
  | 'painter'
  | 'potter'
  | 'master'
  | 'keeper';
/** Localised key for a workshop enemy, distinct from the shared combat rig. */
export type CraftFoe = Role | `${Site}Elite`;
export const ROLES: Record<Site, readonly [Role, Role, Role]> = {
  paper: ['marten', 'brush', 'painter'],
  kiln: ['fan', 'beetle', 'potter'],
  puppet: ['buffalo', 'jester', 'master'],
  drum: ['stork', 'strongman', 'keeper'],
};

export interface WorkshopOptions {
  /** null follows the seed. A chosen workshop is always a local lesson. */
  site: Site | null;
  step: number;
  demo?: boolean;
  /** Keep earlier local climbs on their original damage rules through the last replayed tick and beyond. */
  legacySeal?: boolean;
}
export interface Point {
  x: number;
  z: number;
}
export type Move = 'ink' | 'flame' | 'salvo' | 'rail' | 'peg' | 'beat' | 'answer' | 'sweep' | 'slam' | 'skitter';
export interface Cast extends Point {
  id: number;
  owner: number;
  kind: EnemyKind;
  move: Move;
  /** End of a stripe or centre of a target. Angles are clockwise from +Z. */
  tx: number;
  tz: number;
  angle: number;
  width: number;
  reach: number;
  born: number;
  due: number;
  damage: number;
  gaps: number;
  repeat?: boolean;
  branch?: number;
  locked?: boolean;
  calf?: boolean;
  turn?: number;
  fake?: boolean;
  friendly?: boolean;
  imprint?: boolean;
  lastOnMark?: number;
}
export interface Shard extends Point {
  group: number;
  /** Projectiles can outlive their caster. */
  foe?: CraftFoe;
  owner: number;
  kind: EnemyKind;
  vx: number;
  vz: number;
  damage: number;
  life: number;
}
export interface Table extends Point {
  phase: 'wet' | 'shield' | 'cracked' | 'spent';
  reset: number;
  group: number;
}
export interface Workshop {
  options: WorkshopOptions;
  site: Site | null;
  clock: number;
  serial: number;
  nextCast: number;
  complete: boolean;
  casts: Cast[];
  dots: (Point & { end: number })[];
  water: [number, number];
  pads: number;
  branch: number;
  blocked: number;
  tables: Table[];
  shards: Shard[];
  streak: number;
  stamps: Site[];
  /** Earned in one exchange and spent only on a later one. */
  borrow: 'empty' | 'earned' | 'ready' | 'spent';
  seal?: Point & { until: number; target: number };
  role?: Role;
  elite?: boolean;
  feedback?: 'early' | 'late' | 'miss' | 'success' | 'sheltered';
  ticks?: number;
  feedbackUntil: number;
  successes: number;
  cue: number;
  effect?: Point & { type: 'wash' | 'break' | 'turn' | 'ring' | 'hit' | 'stamp'; until: number };
}
