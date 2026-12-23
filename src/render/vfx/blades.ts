/** Where every blade of one fan is this frame, for the trails and flourishes that belong to it. */
import { Vector3 } from 'three';
import { TIER_SCALE } from '../../game/config';
import type { BladeArchetype, BladePhase, BladeState, BladeTier } from '../../game/types';
import type { AssetLibrary } from '../contracts';

const ARCHETYPES: readonly BladeArchetype[] = ['slash', 'pierce', 'crush'];
/** Which of the three models a tier wears, as in actors/bladeView.ts. */
const formOf = (tier: BladeTier) => (tier <= 2 ? 0 : tier <= 4 ? 1 : 2);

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
  readonly grip: Vector3;
  readonly direction: Vector3;
  /** Ends of the cutting edge, and the point halfway. */
  readonly base: Vector3;
  readonly tip: Vector3;
  readonly middle: Vector3;
  present: boolean;
}

export class BladePoses {
  readonly list: readonly BladePose[];
  private readonly edges = {} as Record<BladeArchetype, readonly Edge[]>;

  /** `most` is how many blades the fan can hold. */
  constructor(assets: AssetLibrary, most: number) {
    for (const archetype of ARCHETYPES) {
      this.edges[archetype] = [1, 2, 3].map((form) => {
        const { base, tip } = assets.node('blades', `blade_${archetype}_${form}`).userData as Edge;
        return { base, tip };
      });
    }
    // One spare: during a merge the consumed blade and its replacement overlap for a moment.
    this.list = Array.from({ length: most + 2 }, () => ({
      id: 0, archetype: 'slash' as const, tier: 1 as const, phase: 'orbit' as const,
      grip: new Vector3(), direction: new Vector3(0, 1, 0), base: new Vector3(), tip: new Vector3(), middle: new Vector3(), present: false,
    }));
  }

  /** The last known pose; blades that were just consumed can still be found for a while. */
  find(id: number): BladePose | undefined {
    for (const pose of this.list) if (pose.id === id) return pose;
    return undefined;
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
    pose.id = blade.id;
    pose.archetype = blade.archetype;
    pose.tier = blade.tier;
    pose.phase = blade.phase;
    pose.present = true;
    pose.grip.set(blade.px + (blade.x - blade.px) * alpha, blade.py + (blade.y - blade.py) * alpha, blade.pz + (blade.z - blade.pz) * alpha);
    pose.direction.set(blade.pdx + (blade.dx - blade.pdx) * alpha, blade.pdy + (blade.dy - blade.pdy) * alpha, blade.pdz + (blade.dz - blade.pdz) * alpha).normalize();
    const { base, tip } = this.edges[blade.archetype][formOf(blade.tier)];
    const scale = TIER_SCALE[blade.tier];
    pose.base.copy(pose.grip).addScaledVector(pose.direction, base * scale);
    pose.tip.copy(pose.grip).addScaledVector(pose.direction, tip * scale);
    pose.middle.copy(pose.base).add(pose.tip).multiplyScalar(0.5);
  }
}
