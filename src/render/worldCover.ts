import { Material, Mesh, SpriteMaterial, type Object3D, type Vector3 } from 'three';
import { flags } from '../flags';
import type { Pose } from '../world/protocol';
import type { Point } from '../world/shore';
import { extendShader, rewrite } from './actors/patch';

type Part = { mesh: Mesh; solid: Material };
/** What leaves more behind than its share when it fades: boughs cross everything with fine lines, and a lit pane is so bright that a fifth of it is still white. */
type Kind = 'boughs' | 'light';
/** `gone`: how much of it has dissolved, and `step` what of that is shown. */
type Obstacle = { body: Object3D; radius: number; height: number; faded: boolean; parts: Part[]; crown: number; kind?: Kind; gone: number; step: number };

/** A crown of size 1: how high its middle is, and metres from there to its side and to its top. `steps`: what is left of it on its way out,
 * grain by grain, and `takes` seconds for all of that. */
const CROWN = { middle: 3.3, side: 3.1, top: 2.1, steps: [0.72, 0.44, 0.18, 0], takes: 0.24 };
/** What is left of a trunk or a wall. */
const LEFT = flags.sightline ? 0.2 : 0.12;
/** Metres up where the boughs of a faded tree begin to go, and where they are gone. What is left of it is its foot. */
const FOOT = [0.7, 2.3];
/** Metres from the hero within which a foe must be seen as well, and metres of free sight to the left and right of either. */
const OTHERS = { near: 14, wide: 0.8, hero: 1.3 };
/** Metres up at which somebody has to be seen: the chest, and the head. Boughs hang before a tall one even from a tree at his back. */
const CHEST = 1, HEAD = 1.7, TALL: Partial<Record<Pose['kind'], number>> = { brute: 2.4, warden: 3.3, giant: 3.3, dragon: 3.3 };
export type Someone = Point & Partial<Pick<Pose, 'kind'>>;

/** Fade just the objects between the camera and the fighters. Assets outside the view retain their shared materials. */
export class WorldCover {
  private readonly obstacles: Obstacle[] = [];
  private readonly shades = new Map<Material, Map<string, Material[]>>();
  /** Takes a body with all it consists of. Batching may later lift parts of it out of the scene. `crown`: the size of a crown of leaves. That goes altogether. */
  add(body: Object3D, radius: number, height: number, crown = 0, kind?: Kind) {
    const parts: Part[] = [];
    body.traverse((m) => {
      if (m instanceof Mesh && m.material instanceof Material && !(m.material instanceof SpriteMaterial))
        parts.push({ mesh: m, solid: m.material });
    });
    this.obstacles.push({ body, radius, height, faded: false, parts, crown: flags.sightline ? crown : 0, kind: flags.cleared ? kind : undefined, gone: 0, step: 0 });
  }
  /** What a part is drawn with at a step of its way out. Every crown of a kind shares it. */
  private ghost(solid: Material, crown: number, step: number, kind?: Kind) {
    const sort = crown ? 'crown' : (kind ?? 'body');
    let sorts = this.shades.get(solid);
    if (!sorts) this.shades.set(solid, (sorts = new Map()));
    let shades = sorts.get(sort);
    if (!shades)
      sorts.set(
        sort,
        (shades = (crown ? CROWN.steps : [LEFT]).map((left) => {
          const faded = solid.clone();
          // A copy of a material leaves out what has been done to its shader.
          faded.defines = { ...solid.defines };
          faded.onBeforeCompile = solid.onBeforeCompile;
          faded.customProgramCacheKey = solid.customProgramCacheKey;
          faded.opacity = left;
          if (!crown) {
            Object.assign(faded, { transparent: true, depthWrite: false, alphaTest: 0.01 });
            if (kind === 'light') faded.opacity = 0;
            if (kind === 'boughs')
              extendShader(faded, 'foot', (shader) => rewrite(shader, 'fragmentShader', '#include <alphatest_fragment>',
                `diffuseColor.a *= 1.0 - smoothstep(${FOOT[0].toFixed(1)}, ${FOOT[1].toFixed(1)}, vStWorld.y);\n#include <alphatest_fragment>`));
          }
          // Its shadow stays, so that nobody wonders where the tree has gone.
          else if (left) faded.alphaHash = true;
          else Object.assign(faded, { colorWrite: false, depthWrite: false });
          return faded;
        })),
      );
    return shades[step - 1];
  }
  private hides({ body, radius, height }: Obstacle, p: Point, camera: Vector3) {
    const q = body.position;
    const z = (q.z - p.z) / Math.max(1, camera.z - p.z);
    const x = q.x - p.x - (camera.x - p.x) * z;
    return z >= -0.02 && z < 1 && Math.abs(x) < radius && z * (camera.y - 0.75) < height;
  }
  /** Whether the way from somebody to the camera meets a crown, or passes it by less than this. Somebody under it is hidden too. */
  private shrouds(item: Obstacle, p: Someone, camera: Vector3, free: number) {
    return this.meets(item, p, CHEST, camera, free) || this.meets(item, p, (p.kind && TALL[p.kind]) ?? HEAD, camera, free);
  }
  private meets({ body, crown }: Obstacle, p: Point, from: number, camera: Vector3, free: number) {
    const q = body.position,
      wide = CROWN.side * crown + free,
      // A crown behind somebody hides nobody, however close it is.
      deep = CROWN.side * crown,
      top = CROWN.top * crown;
    const dx = (camera.x - p.x) / wide, dy = (camera.y - from) / top, dz = (camera.z - p.z) / deep;
    const x = (q.x - p.x) / wide, y = (CROWN.middle * crown - from) / top, z = (q.z - p.z) / deep;
    const t = Math.min(1, Math.max(0, (x * dx + y * dy + z * dz) / (dx * dx + dy * dy + dz * dz)));
    return (x - t * dx) ** 2 + (y - t * dy) ** 2 + (z - t * dz) ** 2 < 1;
  }
  /** `others`: whoever fights him. Without `dt` all of it happens at once. */
  update(p: Point, camera: Vector3, others: readonly Someone[] = [], dt = 1) {
    for (const item of this.obstacles) {
      let hidden = item.crown ? this.shrouds(item, p, camera, OTHERS.hero) : this.hides(item, p, camera);
      if (!hidden && flags.sightline)
        for (const o of others) {
          if (Math.abs(o.x - p.x) > OTHERS.near || Math.abs(o.z - p.z) > OTHERS.near) continue;
          hidden = item.crown ? this.shrouds(item, o, camera, OTHERS.wide) : this.hides(item, o, camera);
          if (hidden) break;
        }
      const last = item.crown ? CROWN.steps.length : 1,
        to = hidden ? 1 : 0;
      if (item.gone !== to) item.gone = item.crown ? Math.min(1, Math.max(0, item.gone + (hidden ? dt : -dt) / CROWN.takes)) : to;
      const step = Math.ceil(item.gone * last - 1e-6);
      if (step === item.step) continue;
      item.step = step;
      item.faded = step > 0;
      for (const { mesh, solid } of item.parts) mesh.material = step ? this.ghost(solid, item.crown, step, item.kind) : solid;
    }
  }
  dispose() {
    for (const sorts of this.shades.values()) for (const shades of sorts.values()) for (const shade of shades) shade.dispose();
  }
}
