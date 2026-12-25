/** Where every blade of one fan is this frame, for the trails and flourishes that belong to it. */
import { Vector3 } from 'three';
import type { BladeArchetype, BladePhase, BladeState, BladeTier, DamageSource } from '../../game/types';
import type { AssetLibrary } from '../contracts';
import { formOf, sizeOf } from '../palette';
import type { Stage } from '../stage';

const ARCHETYPES: readonly BladeArchetype[] = ['slash', 'pierce', 'crush'];

/** Distances from the grip to both ends of the cutting edge, before the tier's scale. */
interface Edge {
  base: number;
  tip: number;
}

export interface BladePose {
  id: number;
  archetype: BladeArchetype;
  tier: BladeTier;
  phase: BladePhase;
  /** Seconds it has been in this phase. */
  time: number;
  /** How much of it is taken away so that one can see through, see stage.ts. */
  thin: number;
  readonly grip: Vector3;
  readonly direction: Vector3;
  /** Ends of the cutting edge, and the point halfway. */
  readonly base: Vector3;
  readonly tip: Vector3;
  readonly middle: Vector3;
  present: boolean;
  /** Whom it has struck on this leg, as far as it has been told. */
  readonly known: number[];
}

/** Which swords are drawn with the brush: for now only the thunder sword in its second shape, see docs/soul-swords-plan.md. */
export const writesInInk = ({ archetype, tier }: Pick<BladePose, 'archetype' | 'tier'>): boolean => archetype === 'pierce' && formOf(tier) === 1;

/** On its way out it remembers whom it has struck. */
const OUT: readonly BladePhase[] = ['flight', 'hold', 'dart'];
/** What a thrusting sword can be doing at the end of a frame in which it has struck somebody, for each source its blows have. */
const STRIKES: Partial<Record<DamageSource, readonly BladePhase[]>> = { pierce: ['flight', 'hold'], ride: ['dart'] };

export class BladePoses {
  readonly list: readonly BladePose[];
  /** The thrusting sword that dealt the last blow, if it was one, for everything that is told of this blow. */
  striker: BladePose | undefined;
  private readonly edges = {} as Record<BladeArchetype, readonly Edge[]>;

  /** `most` is how many blades the fan can hold, `stage` where they are shown. */
  constructor(assets: AssetLibrary, private readonly stage: Stage, most: number) {
    for (const archetype of ARCHETYPES) {
      this.edges[archetype] = [1, 2, 3].map((form) => {
        const { base, tip } = assets.node('blades', `blade_${archetype}_${form}`).userData as Edge;
        return { base, tip };
      });
    }
    // One spare: during a merge the consumed blade and its replacement overlap for a moment.
    this.list = Array.from({ length: most + 2 }, () => ({
      id: 0, archetype: 'slash' as const, tier: 1 as const, phase: 'orbit' as const, time: 0, thin: 0,
      grip: new Vector3(), direction: new Vector3(0, 1, 0), base: new Vector3(), tip: new Vector3(), middle: new Vector3(), present: false, known: [],
    }));
  }

  /** The last known pose; blades that were just consumed can still be found for a while. */
  find(id: number): BladePose | undefined {
    for (const pose of this.list) if (pose.id === id) return pose;
    return undefined;
  }

  /**
   * Nobody says which sword a blow came from, but each remembers whom it has struck: it is the one with a new name on its
   * list. Blows are told before anybody moves, so `blades` are those of now, and the poses still those of the last frame.
   */
  credit({ enemyId, source }: { enemyId: number; source: DamageSource }, blades: readonly BladeState[]): void {
    this.striker = undefined;
    const phases = STRIKES[source];
    if (!phases) return;
    for (const { archetype, id, phase, struck } of blades) {
      const pose = archetype === 'pierce' ? this.find(id) : undefined;
      if (!pose || pose.known.includes(enemyId)) continue;
      // One that has turned for home in the same tick has forgotten them all.
      const forgot = source === 'ride' && pose.phase === 'dart' && phase === 'recall';
      if (!forgot && !(phases.includes(phase) && struck?.includes(enemyId))) continue;
      pose.known.push(enemyId);
      this.striker = pose;
      return;
    }
  }

  update(blades: readonly BladeState[], alpha: number): void {
    for (const pose of this.list) pose.present = false;
    for (const blade of blades) {
      const pose = this.find(blade.id) ?? this.free(blades);
      if (pose) this.follow(pose, blade, alpha);
    }
  }

  /** A slot whose blade no longer exists. */
  private free(blades: readonly BladeState[]): BladePose | undefined {
    for (const pose of this.list) {
      if (pose.present) continue;
      let used = false;
      for (const blade of blades) used ||= blade.id === pose.id;
      if (!used) return pose;
    }
    return undefined;
  }

  private follow(pose: BladePose, blade: BladeState, alpha: number): void {
    pose.known.length = 0;
    if (blade.struck && OUT.includes(blade.phase)) for (const id of blade.struck) pose.known.push(id);
    pose.id = blade.id;
    pose.archetype = blade.archetype;
    pose.tier = blade.tier;
    pose.phase = blade.phase;
    pose.time = blade.phaseTime;
    pose.present = true;
    const { at, direction, size, thin } = this.stage.show(blade, alpha);
    pose.thin = thin;
    pose.grip.copy(at);
    pose.direction.copy(direction);
    const { base, tip } = this.edges[blade.archetype][formOf(blade.tier)];
    const scale = sizeOf(blade) * size;
    pose.base.copy(pose.grip).addScaledVector(pose.direction, base * scale);
    pose.tip.copy(pose.grip).addScaledVector(pose.direction, tip * scale);
    pose.middle.copy(pose.base).add(pose.tip).multiplyScalar(0.5);
  }
}
