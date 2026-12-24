/** What a toad has inside: a belly that swells, a star on its back for every soul in there, and a tongue that goes wherever the simulation says. */
import { MathUtils, Vector3, type Object3D } from 'three';
import { TOAD } from '../../game/config';
import type { EnemyState } from '../../game/types';

/** Size of a star without a soul, and by how much a fresh one outgrows its place for a moment. */
const DIM = 0.4;
const LIT = 1.12;
const POP = 0.9;
const SWELLS = 0.34;
/** The tongue sags on its way home, by this share of its length. */
const SAG = 0.13;

/** How fast its heart beats: faster and faster the less time is left to get the souls back. */
const heartOf = ({ belly, digestLeft }: EnemyState) => (belly === 0 || digestLeft > 6 ? 4 : digestLeft > 3 ? 8 : 15);

const root = new Vector3();
const tip = new Vector3();
const middle = new Vector3();

export class Gullet {
  /** How full it is, 0 to 1, eased. */
  fill = 0;
  private readonly belly: Object3D;
  private readonly stars: Object3D[];
  private readonly mouth: Object3D;
  private readonly middle: Object3D;
  private readonly tip: Object3D;
  private readonly rest: { middle: Vector3; tip: Vector3 };
  private readonly lit: number[];
  private readonly pop: number[];
  private heart = 0;
  private out = false;

  constructor(model: Object3D) {
    const bone = (name: string) => {
      const found = model.getObjectByName(name);
      if (!found) throw new Error(`The toad has no bone called "${name}"`);
      return found;
    };
    this.belly = bone('belly');
    this.stars = Array.from({ length: TOAD.belly }, (_, i) => bone(`star_${i + 1}`));
    this.mouth = bone('socket_mouth');
    this.middle = bone('tongue_mid');
    this.tip = bone('tongue_tip');
    this.rest = { middle: this.middle.position.clone(), tip: this.tip.position.clone() };
    this.lit = this.stars.map(() => 0);
    this.pop = this.stars.map(() => 0);
  }

  reset(): void {
    this.fill = 0;
    this.lit.fill(0);
    this.pop.fill(0);
    this.rollUp();
  }

  /** Comes after the clips, which know nothing of these bones. */
  update(toad: EnemyState, dt: number, alpha: number): void {
    const { lit, pop, stars } = this;
    const { belly, tongue } = toad;
    this.heart = (this.heart + heartOf(toad) * dt) % (2 * Math.PI);
    const beat = 0.5 + 0.5 * Math.sin(this.heart);
    this.fill += (belly / TOAD.belly - this.fill) * (1 - Math.exp(-9 * dt));
    this.belly.scale.setScalar(1 + this.fill * (SWELLS + 0.05 * beat));
    for (let i = 0; i < stars.length; i++) {
      const wanted = i < belly ? 1 : 0;
      if (wanted > lit[i] && pop[i] === 0) pop[i] = 1;
      lit[i] += (wanted - lit[i]) * (1 - Math.exp(-14 * dt));
      pop[i] = wanted ? pop[i] * Math.exp(-5 * dt) : 0;
      stars[i].scale.setScalar(MathUtils.lerp(DIM, LIT + 0.12 * beat, lit[i]) + POP * pop[i] * lit[i]);
    }
    if (tongue) this.reach(tongue, alpha);
    else if (this.out) this.rollUp();
  }

  private reach({ x, y, z, px, py, pz }: NonNullable<EnemyState['tongue']>, alpha: number): void {
    const jaw = this.tip.parent!;
    jaw.updateWorldMatrix(true, false);
    root.copy(this.mouth.position).applyMatrix4(jaw.matrixWorld);
    tip.set(MathUtils.lerp(px, x, alpha), MathUtils.lerp(py, y, alpha), MathUtils.lerp(pz, z, alpha));
    const length = root.distanceTo(tip);
    middle.lerpVectors(root, tip, 0.5);
    // Taut while it shoots out, slack as it is pulled in.
    const homewards = Math.hypot(x - root.x, z - root.z) < Math.hypot(px - root.x, pz - root.z);
    middle.y += length * (homewards ? -SAG : 0.02);
    middle.y = Math.max(middle.y, 0.12);
    this.tip.position.copy(jaw.worldToLocal(tip));
    this.middle.position.copy(jaw.worldToLocal(middle));
    this.out = true;
  }

  private rollUp(): void {
    this.tip.position.copy(this.rest.tip);
    this.middle.position.copy(this.rest.middle);
    this.out = false;
  }
}
