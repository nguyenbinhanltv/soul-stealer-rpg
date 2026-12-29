import * as T from 'three';
import type { AssetName } from '../contracts';
import { stylize } from '../stylized';
import { UNDER } from '../worldQuality';
import { stageSurface } from '../world/diorama';
import type { PondContext } from '../world/water';
import { billboards } from './billboards';

/** Trees of one kind sway together, however many of them are drawn at once. */
function inStep<M extends T.Material>(material: M): M {
  const { onBeforeCompile } = material,
    key = material.customProgramCacheKey(),
    apart = 'stPhase += instanceMatrix[3]';
  material.onBeforeCompile = function (shader, renderer) {
    onBeforeCompile.call(this, shader, renderer);
    if (!shader.vertexShader.includes(apart)) throw new Error('inStep: the wind no longer asks where an instance stands');
    shader.vertexShader = shader.vertexShader.replace(apart, 'if (false) ' + apart);
  };
  material.customProgramCacheKey = () => key + ',in step';
  return material;
}

/** What the scenery is made of, and its props, which wear the light of the stage. */
export class Surfaces {
  readonly granite = new T.MeshStandardMaterial({ color: 0x68645c, roughness: 0.92, flatShading: true });
  readonly snow = new T.MeshStandardMaterial({ color: 0xb9d4d9, roughness: 0.81, flatShading: true });
  readonly basalt = new T.MeshStandardMaterial({ color: 0x373641, roughness: 0.91, flatShading: true });
  readonly painted = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  readonly shadow = new T.MeshBasicMaterial({ color: 0x100c21, transparent: true, opacity: 0.73, depthWrite: false });
  readonly lamp = new T.SpriteMaterial({
    color: 0xffb555,
    opacity: 0.65,
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  readonly flame = new T.MeshBasicMaterial({ toneMapped: false });
  private readonly glow: T.SpriteMaterial;
  private readonly dressed = new Map<T.MeshStandardMaterial, T.MeshStandardMaterial>();
  constructor(
    readonly context: PondContext,
    glow: T.Texture,
  ) {
    const { env } = context;
    this.shadow.map = this.lamp.map = glow;
    this.glow = billboards(this.lamp);
    for (const material of [this.granite, this.basalt, this.snow])
      stylize(material, env, { detail: 0.75, rim: 0.3, snow: true });
    stylize(this.painted, env, { detail: 0.35, rim: 0.45, lamp: 0.8, snow: true });
  }
  /** The material that draws many of what this one draws one of. */
  readonly shared = (material: T.Material) => (material === this.lamp ? this.glow : material);
  /** A new one of the props. Rocks and ice still need a material. */
  prop(a: AssetName, n: string) {
    const body = this.context.assets.node(a, n).clone();
    if (n === 'stone_peak' || a === 'ice') return body;
    body.traverse((o) => {
      if (!(o instanceof T.Mesh) || !(o.material instanceof T.MeshStandardMaterial)) return;
      if (n === 'lantern_light') {
        o.material = this.flame;
        return;
      }
      const source = o.material;
      let material = this.dressed.get(source);
      if (!material) this.dressed.set(source, (material = this.dress(source, a, n)));
      o.material = material;
      o.receiveShadow = true;
      o.castShadow = a !== 'diorama' && a !== 'trees' && !n.startsWith('lotus');
    });
    return body;
  }
  private dress(source: T.MeshStandardMaterial, a: AssetName, n: string) {
    const { env } = this.context;
    if (a === 'trees')
      return n.startsWith('foliage')
        ? inStep(stylize(source.clone(), env, { wind: 0.14, rim: 0.3, softNormals: true }))
        : stylize(source.clone(), env, { rim: 0.35, detail: 0.6, snow: true });
    if (n === 'lantern_stone')
      return stylize(source.clone(), env, { rim: 0.4, lamp: 0.3, detail: 0.7, snow: true, wet: true });
    return stageSurface(source, env);
  }
  /** The same body in one material throughout. */
  wear(body: T.Object3D, material: T.Material, receiveShadow?: boolean) {
    body.traverse((part) => {
      if (!(part instanceof T.Mesh)) return;
      part.material = material;
      if (receiveShadow) part.receiveShadow = true;
    });
    return body;
  }
  /** A body of its own shape that carries its colours on its vertices. */
  solid(shape: T.BufferGeometry) {
    const body = new T.Mesh(shape, this.painted);
    body.castShadow = body.receiveShadow = true;
    return body;
  }
  shine(size: number, x = 0, y = 0, z = 0) {
    const flare = new T.Sprite(this.lamp);
    flare.position.set(x, y, z);
    flare.scale.setScalar(size);
    flare.renderOrder = UNDER.glow;
    return flare;
  }
  /** The flames and the light around them follow the evening. */
  kindle({ lantern, lanternIntensity }: PondContext['env']['palette']) {
    this.flame.color.copy(lantern).multiplyScalar(3.1 * lanternIntensity);
    this.lamp.color.copy(lantern);
  }
  dispose() {
    for (const material of [this.granite, this.snow, this.basalt, this.painted]) material.dispose();
    for (const material of [this.shadow, this.lamp, this.glow, this.flame, ...this.dressed.values()]) material.dispose();
  }
}
