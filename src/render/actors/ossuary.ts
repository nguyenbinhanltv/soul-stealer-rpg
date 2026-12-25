/** The bones that Vạn Cốt commands: ribs that come out of the ground round somebody and close over him, and the skulls he spits. */
import { DynamicDrawUsage, Euler, InstancedMesh, MathUtils, Matrix4, Quaternion, Vector3, type BufferGeometry, type MeshStandardMaterial } from 'three';
import { GIANT } from '../../game/config';
import { LAYER_REFLECT, type RenderContext, type SceneSystem } from '../contracts';
import { seenAt } from '../flight';
import { HOSTILE_COLOR, SOUL_COLOR } from '../palette';
import { hash } from '../vfx/math';
import { GIANT_RIMS, PALLOR } from './giant';
import { weld, weldedMaterial, type Part } from './weld';

const { cage: CAGE } = GIANT;
/** Ribs round one cage, and how much further than the gap itself the first of them stand off. */
const RIBS = 18;
const CLEARS = 0.1;
/** Cages that can be seen at the same time: one that sinks, and the next. */
const CAGES = 2;
/** How deep a rib is before it comes, seconds that it takes, and those until the last has set out. The one across from the gap comes first. */
const RISES = { deep: -5, takes: 0.2, spread: 0.16 };
/** How far they lean over him while they wait, and once they are shut, in radians. Seconds before the end at which they fall shut. */
const LEANS = { waits: 0.1, shut: 0.56, last: 0.2 };
/** Seconds for which they stay shut, those until they are gone, and how far they fall apart if nobody holds them. */
const ENDS = { stays: 0.3, sinks: 0.4, apart: -0.9 };
/** Those between him and the camera, which looks from +Z, are lower, or they would hide him. */
const LOW = 0.58;
/** Skulls in the air, how large they are, and how they nod and roll. */
const SKULLS = { most: 24, size: 1.35, nods: 0.25, rolls: 0.5 };

const smooth = MathUtils.smoothstep;
const lerp = MathUtils.lerp;

interface Cage {
  x: number;
  z: number;
  gap: number;
  radius: number;
  closes: number;
  /** Seconds since it came, or -1 if there is none here. */
  age: number;
  /** It has fallen shut, or fallen apart, so many seconds ago. */
  end: 'shut' | 'apart' | null;
  since: number;
}

export function createOssuary(ctx: RenderContext): SceneSystem {
  const { assets, env, giant, scene } = ctx;
  const herd = (node: string, count: number) => {
    const { geometry, starts: _, ...look } = weld(assets.parts('giant', node) as Part[], GIANT_RIMS);
    const material = weldedMaterial(env, look);
    material.color.copy(PALLOR);
    const mesh = new InstancedMesh<BufferGeometry, MeshStandardMaterial>(geometry, material, count);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.layers.enable(LAYER_REFLECT);
    scene.add(mesh);
    return mesh;
  };
  const ribs = herd('giant_rib', RIBS * CAGES);
  const skulls = herd('giant_spat', SKULLS.most);
  skulls.material.emissive.copy(HOSTILE_COLOR);
  skulls.material.emissiveIntensity = 5;
  const cages: Cage[] = Array.from({ length: CAGES }, () => ({ x: 0, z: 0, gap: 0, radius: 1, closes: 1, age: -1, end: null, since: 0 }));
  let next = 0;

  const at = new Vector3();
  const turn = new Quaternion();
  const size = new Vector3();
  const euler = new Euler(0, 0, 0, 'YXZ');
  const place = new Matrix4();
  // Each of them is drawn once, too small for any eye, so that none arrives with a hitch.
  for (const mesh of [ribs, skulls]) mesh.setMatrixAt(0, place.makeScale(1e-4, 1e-4, 1e-4));
  ribs.count = skulls.count = 1;
  let rehearsed = false;

  const stand = (cage: Cage, count: number, dt: number): number => {
    if (cage.age < 0) return count;
    cage.age += dt;
    if (cage.end) cage.since += dt;
    const { age, closes, end, gap, radius, since, x, z } = cage;
    const sinks = end ? smooth(since, end === 'shut' ? ENDS.stays : 0.12, (end === 'shut' ? ENDS.stays : 0.12) + ENDS.sinks) : 0;
    if (sinks >= 1) {
      cage.age = -1;
      return count;
    }
    const left = closes - age;
    const shut = end === 'shut' ? 1 : end ? 0 : (1 - MathUtils.clamp(left / LEANS.last, 0, 1)) ** 2;
    const jolt = end === 'shut' ? 0.07 * Math.sin(since * 60) * Math.exp(-since * 14) : 0;
    const apart = end === 'apart' ? smooth(since, 0, 0.45) : 0;
    const from = CAGE.gap + CLEARS;
    for (let i = 0; i < RIBS; i++) {
      const share = i / (RIBS - 1);
      const own = hash(i * 7 + Math.round(gap * 100));
      const heading = gap + lerp(from, Math.PI * 2 - from, share) + (own - 0.5) * 0.07;
      const late = RISES.spread * Math.abs(share * 2 - 1);
      const risen = MathUtils.clamp((age - late) / RISES.takes, 0, 1);
      const up = 1 - (1 - risen) ** 3;
      // Over the mark, and back.
      const over = 0.35 * Math.sin(Math.PI * smooth(age - late, RISES.takes * 0.6, RISES.takes * 2.2));
      const south = Math.cos(heading);
      const tall = lerp(1, LOW, smooth(south, -0.35, 0.75)) * lerp(0.88, 1.08, own);
      const creeps = LEANS.waits * smooth(age, 0.3, closes) + 0.012 * Math.sin(age * 34 + i * 2.1) * smooth(age, closes * 0.45, closes);
      // Lower ones have to lean further to meet the others.
      const lean = lerp(creeps, LEANS.shut * lerp(1.35, 1, (tall - LOW) / (1 - LOW)), shut) + jolt * (own - 0.2) + apart * ENDS.apart * (0.6 + 0.6 * own);
      at.set(x + Math.sin(heading) * radius, lerp(RISES.deep, 0, up) + over - 5 * sinks, z + Math.cos(heading) * radius);
      euler.set(lean, heading + Math.PI + (own - 0.5) * 0.5, (own - 0.5) * 0.16);
      ribs.setMatrixAt(count++, place.compose(at, turn.setFromEuler(euler), size.set(lerp(tall, 1, 0.5), tall, tall)));
    }
    return count;
  };

  return {
    name: 'ossuary',
    onEvent(event) {
      if (event.type === 'cageRise') {
        const { closes, gap, radius, x, z } = event;
        next = (next + 1) % CAGES;
        Object.assign(cages[next], { x, z, gap, radius, closes, age: 0, end: null, since: 0 });
      } else if (event.type === 'cageShut' || event.type === 'cageFall') Object.assign(cages[next], { end: event.type === 'cageShut' ? 'shut' : 'apart', since: 0 });
      else if (event.type === 'runStart') for (const cage of cages) cage.age = -1;
    },
    update({ alpha, foeAlpha, foeDt }, { projectiles, returned }) {
      if (!rehearsed) {
        rehearsed = true;
        return;
      }
      let count = 0;
      for (const cage of cages) count = stand(cage, count, foeDt);
      ribs.count = count;
      ribs.visible = count > 0;
      ribs.instanceMatrix.needsUpdate = count > 0;

      count = 0;
      for (const [bolts, share, back] of [[projectiles, foeAlpha, false], [returned, alpha, true]] as const) {
        for (const bolt of bolts) {
          if (bolt.kind !== 'skull' || count >= SKULLS.most) continue;
          seenAt(bolt, share, back, giant, at);
          const own = hash(bolt.id);
          // He looks where he flies, and gnashes his teeth on the way.
          euler.set(SKULLS.nods * Math.sin(bolt.age * 17 + own * 6), Math.atan2(bolt.vx, bolt.vz), SKULLS.rolls * Math.sin(bolt.age * 7 + own * 9));
          skulls.setMatrixAt(count++, place.compose(at, turn.setFromEuler(euler), size.setScalar(SKULLS.size * smooth(bolt.age, -0.05, 0.12))));
        }
      }
      skulls.count = count;
      skulls.visible = count > 0;
      skulls.instanceMatrix.needsUpdate = count > 0;
      skulls.material.emissive.copy(returned.length > projectiles.length ? SOUL_COLOR : HOSTILE_COLOR);
    },
    dispose() {
      for (const mesh of [ribs, skulls]) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
        mesh.material.dispose();
        mesh.dispose();
      }
    },
  };
}
