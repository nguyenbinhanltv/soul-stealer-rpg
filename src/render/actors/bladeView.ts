/** One flying blade on screen: steel that turns without ever flipping, and light in the colour of its tier. */
import { Color, MathUtils, Mesh, Quaternion, Vector2, Vector3, type BufferGeometry, type IUniform, type MeshStandardMaterial } from 'three';
import { TIER_SCALE } from '../../game/config';
import type { BladeArchetype, BladePhase, BladeState, BladeTier } from '../../game/types';
import { LAYER_REFLECT, type AssetLibrary } from '../contracts';
import type { Environment } from '../environment';
import { TIER_COLORS, TIER_GLOW } from '../palette';
import { fxOf, type FxUniforms } from '../stylized';
import { addAfter, extendShader } from './patch';
import { riseWhenBurning } from './rise';
import { RONIN_ORDER } from './shade';
import { turnBetween } from './turns';
import { weld, weldedMaterial, type Part, type Rims } from './weld';

const ARCHETYPES: readonly BladeArchetype[] = ['slash', 'pierce', 'crush'];
const RIMS: Rims = { default: 0.5, M_Steel: 0.75, M_Glow: 0 };

/** The three shapes of every archetype. */
export type Forms = Record<BladeArchetype, readonly BufferGeometry[]>;

/** Blades change shape at the third and at the last tier. */
const formOf = (tier: BladeTier) => (tier <= 2 ? 0 : tier <= 4 ? 1 : 2);

export function loadForms(assets: AssetLibrary): Forms {
  const forms = {} as Record<BladeArchetype, BufferGeometry[]>;
  for (const archetype of ARCHETYPES) forms[archetype] = [1, 2, 3].map((n) => weld(assets.parts('blades', `blade_${archetype}_${n}`) as Part[], RIMS).geometry);
  for (const shapes of Object.values(forms)) for (const shape of shapes) shape.computeBoundingBox();
  return forms;
}

/** How much brighter than at rest the glow is in each phase, and how strongly it washes over the steel. */
const LIGHT: Record<BladePhase, { glow: number; aura: number }> = {
  orbit: { glow: 1, aura: 0.2 },
  wheel: { glow: 1.8, aura: 1.1 },
  aim: { glow: 1.6, aura: 0.9 },
  flight: { glow: 2.1, aura: 1.7 },
  hold: { glow: 1.25, aura: 0.5 },
  recall: { glow: 1.9, aura: 1.4 },
};

/** Seconds a new blade takes to form, and one that is no longer needed to fade. */
const FORMING = 0.55;
const FADING = 0.3;
/** How brightly the steel itself shines at the moment of a merge. */
const HEAT = 2.4;
/** How quickly a blade in the fan rolls into place, per second, and the most it rolls in radians per second. */
const SETTLE = 7;
const ROLL = 6;
/** How much a blade in the fan minds the camera. When he stands side-on, only this keeps the fan from thinning to lines. */
const SHOW = 0.45;
/** Blades that lean less than this to one side have no outer edge. */
const LEANING = 0.1;

const along = new Vector3();
const edge = new Vector3();
const wanted = new Vector3();
const ahead = new Vector3();
const view = new Vector3();
const arc = new Quaternion();

/** Lets the whole blade shine like steel from the forge, in the colour given. */
const forge = (material: MeshStandardMaterial, heat: IUniform<Color>) =>
  extendShader(material, 'forge', (shader) => {
    shader.uniforms.uHeat = heat;
    addAfter(shader, 'fragmentShader', '#include <common>', 'uniform vec3 uHeat;');
    addAfter(shader, 'fragmentShader', '#include <lights_fragment_end>', 'totalEmissiveRadiance += uHeat * (0.4 + 0.6 * pow2(dot(normal, normalize(vViewPosition))));');
  });

export class BladeView {
  /** The blade shown, or 0. */
  id = 0;
  seen = 0;
  readonly mesh: Mesh<BufferGeometry, MeshStandardMaterial>;
  private readonly fx: FxUniforms;
  /** Blades form from the grip to the tip and fade the other way round. */
  private readonly span = { value: new Vector2() };
  private readonly heat = { value: new Color() };
  private readonly direction = new Vector3(0, 1, 0);
  private roll = 0;
  private tier: BladeTier = 1;
  private age = 0;
  private size = 1;
  private glow = 1;
  private aura = 0;
  private leaving = 0;

  /** `tint` replaces the colour of the tier, for blades that are not the ronin's. */
  constructor(
    env: Environment,
    private readonly forms: Forms,
    private readonly tint: Color | null = null,
  ) {
    const material = forge(riseWhenBurning(weldedMaterial(env), this.span), this.heat);
    this.fx = fxOf(material);
    this.mesh = new Mesh(forms.slash[0], material);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.layers.enable(LAYER_REFLECT);
    this.mesh.renderOrder = RONIN_ORDER;
  }

  get busy(): boolean {
    return this.id !== 0 || this.leaving > 0;
  }

  /** Shows any shape at a size nobody can see, so that everything it needs is uploaded. */
  rehearse(n: number): void {
    this.mesh.geometry = this.forms[ARCHETYPES[n % 3]][Math.floor(n / 3) % 3];
    this.mesh.scale.setScalar(1e-4);
  }

  take(blade: BladeState): void {
    this.id = blade.id;
    this.size = TIER_SCALE[blade.tier];
    this.age = 0;
    this.leaving = 0;
    this.roll = blade.proll;
    this.glow = LIGHT[blade.phase].glow;
    this.aura = LIGHT[blade.phase].aura;
    this.direction.set(blade.pdx, blade.pdy, blade.pdz);
    this.mesh.quaternion.setFromUnitVectors(along.set(0, 1, 0), this.direction);
    this.wear(blade);
  }

  /** `facing` is the heading of whoever carries it, `eye` where the camera is, and `veil` how much of it is hidden, 0 to 1. */
  follow(blade: BladeState, dt: number, alpha: number, facing: number, eye: Vector3, veil: number): void {
    const { mesh, direction } = this;
    this.age += dt;
    if (blade.tier !== this.tier) this.wear(blade);
    mesh.position.set(MathUtils.lerp(blade.px, blade.x, alpha), MathUtils.lerp(blade.py, blade.y, alpha), MathUtils.lerp(blade.pz, blade.z, alpha));
    direction.set(MathUtils.lerp(blade.pdx, blade.dx, alpha), MathUtils.lerp(blade.pdy, blade.dy, alpha), MathUtils.lerp(blade.pdz, blade.dz, alpha)).normalize();
    const roll = MathUtils.lerp(blade.proll, blade.roll, alpha);
    this.turn(roll - this.roll);
    this.roll = roll;
    if (blade.phase === 'orbit') this.settle(roll, dt, facing, eye);

    // A merge happens inside a flare: the blade turns to light, swells, and cools down in its new shape.
    const evolving = blade.evolveLeft;
    this.size += (TIER_SCALE[blade.tier] - this.size) * (1 - Math.exp(-9 * dt));
    mesh.scale.setScalar(this.size * (1 + 0.3 * Math.sin(Math.PI * MathUtils.smoothstep(evolving, 0.35, 1))));

    const light = LIGHT[blade.phase];
    const ease = 1 - Math.exp(-14 * dt);
    this.glow += (light.glow - this.glow) * ease;
    this.aura += (light.aura - this.aura) * ease;
    const forming = 1 - MathUtils.smoothstep(this.age, 0, FORMING);
    // Dissolving is only drawn, so a shadow has to go by itself.
    mesh.castShadow = veil < 0.55;
    this.light(this.glow * (1 + 1.6 * evolving * evolving) + forming, this.aura + 1.3 * evolving, Math.max(forming, veil), HEAT * MathUtils.smoothstep(evolving, 0.45, 1));
  }

  /** The blade is gone from the simulation: at once if another took it in, else by fading where it was. */
  release(consumed: boolean): void {
    this.id = 0;
    this.leaving = consumed ? 0 : FADING;
  }

  fade(dt: number): void {
    this.leaving = Math.max(0, this.leaving - dt);
    this.light(this.glow, this.aura, 1 - this.leaving / FADING, 0);
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.material.dispose();
  }

  /** Puts on the shape that belongs to the blade's tier. */
  private wear({ archetype, tier }: BladeState): void {
    const shape = this.forms[archetype][formOf(tier)];
    const { min, max } = shape.boundingBox!;
    this.tier = tier;
    this.mesh.geometry = shape;
    this.span.value.set(max.y, min.y - max.y);
  }

  /** Carries the last orientation over to the new direction by the shortest arc, then adds what the blade has rolled. */
  private turn(rolled: number): void {
    const { quaternion } = this.mesh;
    along.set(0, 1, 0).applyQuaternion(quaternion);
    quaternion.premultiply(arc.setFromUnitVectors(along, this.direction)).premultiply(arc.setFromAxisAngle(this.direction, rolled)).normalize();
  }

  /**
   * In the fan the edges point outwards and the flat sides look where he looks,
   * so the whole silhouette shows. The two flat sides are alike: what counts is
   * how far he faces along the line of sight, not which way.
   */
  private settle(sway: number, dt: number, facing: number, eye: Vector3): void {
    const { direction } = this;
    const { quaternion, position } = this.mesh;
    ahead.set(Math.sin(facing), 0, Math.cos(facing));
    view.subVectors(eye, position).normalize();
    wanted.crossVectors(direction, view.multiplyScalar(SHOW).addScaledVector(ahead, ahead.dot(view) / SHOW)).normalize();
    edge.set(1, 0, 0).applyQuaternion(quaternion);
    // Both measured to his left.
    const lean = direction.x * ahead.z - direction.z * ahead.x;
    const outer = (wanted.x * ahead.z - wanted.z * ahead.x) * Math.sign(lean);
    if (Math.abs(lean) > LEANING && Math.abs(outer) > LEANING ? outer < 0 : wanted.dot(edge) < 0) wanted.negate();
    const off = Math.atan2(along.crossVectors(edge, wanted).dot(direction), edge.dot(wanted));
    const roll = turnBetween(0, off + turnBetween(0, sway)) * (1 - Math.exp(-SETTLE * dt));
    quaternion.premultiply(arc.setFromAxisAngle(direction, MathUtils.clamp(roll, -ROLL * dt, ROLL * dt))).normalize();
  }

  private light(glow: number, aura: number, dissolve: number, heat: number): void {
    const { fx, tier } = this;
    const { material } = this.mesh;
    const color = this.tint ?? TIER_COLORS[tier];
    material.emissive.copy(color);
    material.emissiveIntensity = TIER_GLOW[tier] * glow;
    fx.dissolve.value = dissolve;
    this.heat.value.copy(color).multiplyScalar(heat);
    fx.aura.value.copy(color).multiplyScalar(aura);
    fx.edge.value.copy(color).multiplyScalar(4);
  }
}
