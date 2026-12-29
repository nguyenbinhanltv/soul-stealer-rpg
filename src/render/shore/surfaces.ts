import * as T from 'three';
import type { AssetName } from '../contracts';
import { stylize } from '../stylized';
import { UNDER } from '../worldQuality';
import { stageSurface } from '../world/diorama';
import type { PondContext } from '../world/water';
import { billboards } from './billboards';
import { shade } from './shade';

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

/** The light around a flame as in the Tower, see world/lanterns.ts, as a picture: its brightest is this share of the flame. */
const HALO = { size: 3.4, share: 0.52 };
function halo() {
  const size = 64,
    data = new Uint8Array(size * size * 4).fill(255);
  for (let i = 0; i < size * size; i++) {
    const x = ((i % size) + 0.5) / size - 0.5,
      y = (Math.floor(i / size) + 0.5) / size - 0.5,
      a = Math.max(0, 1 - 2 * Math.hypot(x, y));
    data[i * 4 + 3] = (255 * (a * a * a * 0.42 + a * a * 0.1)) / HALO.share;
  }
  const map = new T.DataTexture(data, size, size);
  map.magFilter = map.minFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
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
  /** Shapes that got their shade here, by those they were made from. */
  private readonly shades = new Map<T.BufferGeometry, T.BufferGeometry>();
  constructor(
    readonly context: PondContext,
    glow: T.Texture,
  ) {
    const { env } = context;
    this.shadow.map = this.lamp.map = glow;
    if (env.season) {
      this.lamp.map = halo();
      this.lamp.opacity = HALO.share;
    }
    this.glow = billboards(this.lamp);
    for (const material of [this.granite, this.basalt, this.snow]) {
      material.vertexColors = !!env.season;
      stylize(material, env, { detail: 0.75, grain: 'stone', rim: 0.3, snow: true });
    }
    stylize(this.painted, env, { detail: 0.35, rim: 0.45, lamp: 0.8, snow: true });
  }
  /** Metres across the light around a lantern. */
  get halo() {
    return this.context.env.season ? HALO.size : 2.8;
  }
  /** The material that draws many of what this one draws one of. */
  readonly shared = (material: T.Material) => (material === this.lamp ? this.glow : material);
  /** A new one of the props. Rocks and ice still need a material. */
  prop(a: AssetName, n: string) {
    const body = this.context.assets.node(a, n).clone();
    if (n === 'stone_peak' || a === 'ice') return this.context.env.season ? this.rough(body, n === 'stone_peak') : body;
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
  /** Rocks and ice come without a colour of their own. Rocks do say how much of the weather gets at them. */
  private rough(body: T.Object3D, rock: boolean) {
    body.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      const plain = o.geometry as T.BufferGeometry;
      let shape = this.shades.get(plain);
      if (!shape) {
        const worn = plain.getAttribute('color');
        // They stand a sixth of their height in the ground, see `Land.rock`.
        shape = shade(new T.BufferGeometry().copy(plain), rock ? 0.16 : -Infinity, (i) => (rock ? 0.45 + 0.75 * worn.getX(i) : 1));
        this.shades.set(plain, shape);
      }
      o.geometry = shape;
    });
    return body;
  }
  private dress(source: T.MeshStandardMaterial, a: AssetName, n: string) {
    const { env } = this.context;
    if (a === 'trees')
      return n.startsWith('foliage')
        ? inStep(stylize(source.clone(), env, { wind: 0.14, rim: 0.3, softNormals: true }))
        : stylize(source.clone(), env, { rim: 0.35, detail: 0.6, grain: 'wood', snow: true });
    if (n === 'lantern_stone')
      return stylize(source.clone(), env, { rim: 0.4, lamp: 0.3, detail: 0.7, grain: 'stone', snow: true, wet: true });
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
  /** Puts the shade on what carries its colours on its vertices. Whatever reaches the ground stands on it. */
  readonly finish = <G extends T.BufferGeometry>(shape: G): G => {
    if (!this.context.env.season) return shape;
    shape.computeBoundingBox();
    const { y } = shape.boundingBox!.min;
    return shade(shape, y > -0.5 && y < 0.1 ? 0 : -Infinity);
  };
  /** A body of its own shape that carries its colours on its vertices. */
  solid(shape: T.BufferGeometry) {
    const body = new T.Mesh(this.finish(shape), this.painted);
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
    if (this.context.env.season) this.lamp.map?.dispose();
    for (const shape of this.shades.values()) shape.dispose();
    for (const material of [this.granite, this.snow, this.basalt, this.painted]) material.dispose();
    for (const material of [this.shadow, this.lamp, this.glow, this.flame, ...this.dressed.values()]) material.dispose();
  }
}
