/** Quy Tông, the one sword that ten thousand become: forged like the nine, and as tall as a tower. */
import { Color, Mesh, MeshDepthMaterial, Vector3, type BufferGeometry, type MeshStandardMaterial } from 'three';
import { LAYER_REFLECT, type RenderContext } from '../contracts';
import { SOUL_COLOR } from '../palette';
import { fxOf, type FxUniforms } from '../stylized';
import { BLADE_METALS, BLADE_RIMS, embers, forgedMaterial } from './bladeView';
import { flatParts, floating, habitsOf, Pieces } from './living';
import { SwordLight } from './swordLight';
import { weld, type Part } from './weld';

/** How it stands: its point down, turned and leaning a little, so that it shows how thick it is. */
const STANCE = { turn: 0.3, lean: -0.1 };

export interface Bearing {
  /** Where its point is, and how many times as large it is as a sword of his. */
  x: number;
  y: number;
  z: number;
  size: number;
  /** 0..1: how much of it there is. It comes from the grip to the point and goes from the point to the grip. */
  here: number;
  /** How brightly its inlays burn, how high the flame along its edge, and how hot the steel is. */
  glow: number;
  flame: number;
  heat: number;
  /** 0 while the wheel behind its guard turns slowly, 1 while it races. */
  whirl: number;
}

export class GreatSword {
  readonly mesh: Mesh<BufferGeometry, MeshStandardMaterial>;
  /** From the middle of its grip to its point, before it grows. */
  readonly reach: number;
  private readonly pieces = new Pieces();
  private readonly embers = embers();
  private readonly fx: FxUniforms;
  private readonly flame: SwordLight;
  private readonly shadow: MeshDepthMaterial;
  private readonly down = new Vector3();

  constructor({ assets, env, scene }: Pick<RenderContext, 'assets' | 'env' | 'scene'>) {
    const { places } = this.pieces;
    const { geometry, picture } = weld(assets.parts('onesword', 'blade_one') as Part[], BLADE_RIMS, undefined, BLADE_METALS);
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox!;
    this.reach = max.y;
    this.embers.span.value.set(max.y, min.y - max.y);
    const { pieces } = assets.node('onesword', 'blade_one').userData as { pieces?: number[] };
    this.pieces.wear(habitsOf(pieces));
    const material = forgedMaterial(env, picture, places, this.embers);
    this.fx = fxOf(material);
    this.mesh = new Mesh(geometry, material);
    this.mesh.castShadow = true;
    this.shadow = floating(new MeshDepthMaterial(), places, false);
    this.mesh.customDepthMaterial = this.shadow;
    this.mesh.layers.enable(LAYER_REFLECT);
    this.flame = new SwordLight(env, places);
    this.flame.mesh.geometry = flatParts(assets.parts('onesword', 'light_one')[0].geometry);
    this.mesh.add(this.flame.mesh);
    this.mesh.rotation.set(STANCE.lean, STANCE.turn, Math.PI);
    // Upside down, up is where the grip is.
    this.down.set(0, 1, 0).applyEuler(this.mesh.rotation);
    // Seen by nobody, so that all it needs is there before it is called.
    this.mesh.scale.setScalar(1e-4);
    this.flame.burn(SOUL_COLOR, 1, 0, 0);
    scene.add(this.mesh);
  }

  hide(): void {
    this.mesh.visible = false;
  }

  show(dt: number, { x, y, z, size, here, glow, flame, heat, whirl }: Bearing): void {
    const { fx, mesh } = this;
    const { clock, gleam, heat: hot } = this.embers;
    mesh.visible = here > 0.01;
    if (!mesh.visible) return;
    mesh.scale.setScalar(size);
    mesh.position.set(x, y, z).addScaledVector(this.down, -this.reach * size);
    // Its shadow does not come and go with it bit by bit.
    mesh.castShadow = here > 0.6;
    clock.value += dt;
    gleam.value = -1;
    hot.value.copy(SOUL_COLOR).multiplyScalar(heat);
    mesh.material.emissive.copy(SOUL_COLOR);
    mesh.material.emissiveIntensity = glow;
    fx.dissolve.value = 1 - here;
    fx.edge.value.copy(EDGE);
    // No outline of light: ink stands round it, see vfx/myriad.ts.
    fx.aura.value.copy(SOUL_COLOR).multiplyScalar(0.1 + 0.5 * flame);
    this.pieces.update(dt, 0, whirl, STILL);
    this.flame.burn(SOUL_COLOR, (0.12 + 1.1 * flame) * here ** 2, flame, clock.value);
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.shadow.dispose();
    this.flame.mesh.geometry.dispose();
    this.flame.dispose();
  }
}

const EDGE = new Color().copy(SOUL_COLOR).multiplyScalar(4);
const STILL = new Vector3();
