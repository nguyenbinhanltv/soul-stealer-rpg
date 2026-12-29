/** The ribs that close around somebody. They stand where the front of the blow is, so that nobody is struck by one that he
 * does not see, and leave open what the blow leaves open. */
import { DynamicDrawUsage, Euler, InstancedMesh, Matrix4, Quaternion, Vector3, type BufferGeometry, type Group, type MeshStandardMaterial } from 'three';
import { HZ } from '../../world/protocol';
import { court } from '../../world/runs';
import { front, type Stroke } from '../../world/lords';
import type { AssetLibrary, RenderContext } from '../contracts';
import { GIANT_RIMS, PALLOR } from '../actors/giant';
import { weld, weldedMaterial, type Part } from '../actors/weld';
import { hash } from '../vfx/math';
import { eased } from './show';

/** Ribs round one of them, and how many of those can be seen at a time: one goes down while the next closes. */
const each = 18,
  most = 3;
/** Ticks before it closes at which the first rib shows and the last one stands, and those until all are gone again. */
const rises = { from: 50, takes: 14, spread: 12 },
  sinks = 26;

export class Ribs {
  private readonly mesh: InstancedMesh<BufferGeometry, MeshStandardMaterial>;
  private readonly at = new Vector3();
  private readonly turn = new Quaternion();
  private readonly size = new Vector3();
  private readonly euler = new Euler(0, 0, 0, 'YXZ');
  private readonly place = new Matrix4();
  /** Those whose blow is over and gone from the frames still have to go down. */
  private readonly known = new Map<number, Stroke>();
  constructor(stage: Group, assets: AssetLibrary, env: RenderContext['env']) {
    const { geometry, starts: _, ...look } = weld(assets.parts('giant', 'giant_rib') as Part[], GIANT_RIMS),
      material = weldedMaterial(env, look);
    material.color.copy(PALLOR);
    this.mesh = new InstancedMesh(geometry, material, each * most);
    this.mesh.name = 'lord.ribs';
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    stage.add(this.mesh);
  }
  /** Says for each rib that breaks through the ground where that is. */
  draw(strokes: readonly Stroke[], tick: number, breaks: (x: number, z: number, own: number) => void) {
    for (const s of strokes) if (s.run === 'in') this.known.set(s.id, s);
    let count = 0;
    for (const s of this.known.values()) {
      if (tick > s.ends + sinks || tick < s.from - HZ) this.known.delete(s.id);
      else if (count <= each * (most - 1)) count = this.stand(s, tick, count, breaks);
    }
    this.mesh.count = count;
    this.mesh.visible = count > 0;
    this.mesh.instanceMatrix.needsUpdate = count > 0;
  }
  private stand(s: Stroke, tick: number, count: number, breaks: (x: number, z: number, own: number) => void) {
    const { x, z, face, half = Math.PI } = s,
      begun = s.lands - rises.from,
      reach = Math.max(0.5, tick < s.lands ? s.reach : (front(s, Math.min(tick, s.ends))?.reach ?? 0)),
      shut = eased(s.reach, 0.5, reach),
      gone = eased(s.ends + 6, s.ends + sinks, tick);
    for (let i = 0; i < each; i++) {
      const share = i / (each - 1),
        own = hash(i * 7 + s.id),
        heading = face + half * (2 * share - 1),
        late = begun + rises.spread * Math.abs(share * 2 - 1),
        up = eased(late, late + rises.takes, tick);
      if (up > 0 && tick - late < 2) breaks(x + Math.sin(heading) * reach, z + Math.cos(heading) * reach, own);
      // Those on the side of the camera are lower, or they would hide whoever stands inside.
      const tall = (Math.cos(heading) > 0.1 ? 0.62 : 1) * (0.88 + 0.2 * own) * (1 - 0.35 * shut);
      this.at.set(x - court.x + Math.sin(heading) * reach, -5 * (1 - up) - 5 * gone, z - court.z + Math.cos(heading) * reach);
      this.euler.set(0.1 + 0.42 * shut + 0.012 * Math.sin(tick * 0.55 + i * 2.1), heading + Math.PI + (own - 0.5) * 0.4, (own - 0.5) * 0.16);
      this.place.compose(this.at, this.turn.setFromEuler(this.euler), this.size.set((1 + tall) / 2, tall, tall));
      this.mesh.setMatrixAt(count++, this.place);
    }
    return count;
  }
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
  }
}
