import { MathUtils, type MeshStandardMaterial, Skeleton, SkinnedMesh, Vector2 } from 'three';
import { TOSS } from '../../game/config';
import { isWading } from '../../game/ice';
import type { EnemyState } from '../../game/types';
import { LAYER_REFLECT, type FrameInfo, type RenderContext, type SceneSystem } from '../contracts';
import { drawnAge } from '../actors/clock';
import { fxOf } from '../stylized';
import { lacquerFinish } from './lacquer';
import { HOSTILE_COLOR } from '../palette';
import type { WorkshopArt, WorkshopPack } from './art';
import { articulate,tau,type Pose } from './motion';
import { Strike } from './strikes';
import { flags } from '../../flags';
import type { Workshop } from '../../game/workshops/types';

type Pattern = ReturnType<typeof articulate>;

/** One draw per articulated figure. Both body motion and reactions follow the same
 * interpolated enemy clock as the other tower creatures, including hit stops. */
class Figure {
  readonly mesh: SkinnedMesh<Pattern['geometry'], MeshStandardMaterial>;
  readonly pose: Pose = { age: 0, stride: 0, moving: 0, ready: 0, hit: 0, weary: 0, furious: 0, down: 0 };
  private phase = 0;
  private depth = 0;
  private wasCasting = false;
  seen = 0;
  private readonly strike = flags.savage ? new Strike() : undefined;

  private readonly power=new Vector2();
  constructor(readonly pattern: Pattern, private readonly ctx:RenderContext,site:WorkshopPack) {
    const bones = pattern.bones();
    const material=lacquerFinish(this.ctx,this.power,site.atlas);
    this.mesh = new SkinnedMesh(pattern.geometry, material);
    this.mesh.add(bones[0]);
    this.mesh.bind(new Skeleton(bones));
    this.mesh.layers.enable(LAYER_REFLECT);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.rotation.order = 'YXZ';
  }

  spawn(e: EnemyState) {
    this.mesh.name = 'workshop-' + e.workshopRole;
    this.mesh.position.set(e.x, e.y, e.z);
    this.mesh.rotation.set(0, e.facing, 0);
    this.phase = this.pose.age = (e.id * 0.618 % 1) * tau;
    this.pose.moving = this.pose.ready = this.pose.hit = this.pose.weary = this.pose.down = this.depth = 0;
    this.wasCasting = false;
    this.strike?.reset();
  }

  draw(e: EnemyState, frame: FrameInfo, wading: boolean, second: boolean, shop: Workshop) {
    const { foeAlpha: a, foeDt: dt } = frame;
    const { pose: p, mesh, pattern } = this;
    const { position, rotation, material } = mesh;
    let x = MathUtils.lerp(e.px, e.x, a);
    let y = MathUtils.lerp(e.py, e.y, a);
    let z = MathUtils.lerp(e.pz, e.z, a);
    let heading = e.facing;
    const { strike } = this;
    if (strike) {
      strike.place(e, x, z, dt);
      x = strike.at.x;
      y += strike.at.y;
      z = strike.at.z;
      heading = strike.at.facing;
    }
    const travelled = Math.hypot(x - position.x, z - position.z);
    const time = drawnAge(e.animTime, a);
    const progress = e.animDuration > 0 ? Math.min(1, time / e.animDuration) : 0;
    const falling = e.anim === 'death' ? progress : 0;
    const rising = e.anim === 'spawn' ? 1 - MathUtils.smootherstep(progress, 0, 0.84) : 0;
    const casting = (e.workshopCast ?? 0) > 0;
    const starting = casting || e.anim === 'windup';
    const interrupted = e.anim === 'hurt' || e.anim === 'stagger' || e.anim === 'death' || e.kneels > 0;
    p.age += dt;
    this.phase += tau * travelled / Math.max(1, e.height * 0.96);
    p.stride = Math.sin(this.phase);
    p.moving = MathUtils.damp(p.moving, e.anim === 'move' ? 1 : 0, 14, dt);
    p.ready = MathUtils.damp(p.ready, starting && !interrupted ? 1 : 0, starting ? 5 : 17, dt);
    p.hit = this.wasCasting && !casting && !interrupted ? 1 : MathUtils.damp(p.hit, e.anim === 'attack' ? 1 - progress : 0, 14, dt);
    p.weary = MathUtils.damp(p.weary, interrupted || e.anim === 'recover' ? 1 : 0, 12, dt);
    p.furious = second ? 1 : 0;
    p.down = MathUtils.damp(p.down, e.kneels > 0 || e.anim === 'death' ? 1 : 0, 10, dt);
    this.wasCasting = casting;
    if (strike) {
      // The blow itself is the matter of strikes.ts.
      const { hit, ready } = p, people = e.workshopRole !== 'beetle' && e.workshopRole !== 'stork';
      if (people) p.hit = p.ready = 0;
      pattern.animate(mesh.skeleton.bones, p);
      p.hit = hit;
      p.ready = ready;
      strike.pose(mesh.skeleton.bones, e, shop, dt, progress);
    } else pattern.animate(mesh.skeleton.bones, p);
    if (!e.iced) this.depth = MathUtils.damp(this.depth, wading ? e.height * 0.31 : 0, 8, dt);
    const size = e.height / pattern.height;
    mesh.scale.setScalar(size * (1 - 0.97 * MathUtils.smoothstep(falling, 0.4, 1)));
    const tumble = -tau * Math.min(1, e.thrown / TOSS.lasts);
    const tilt = e.flash * 0.14;
    const offset = Math.sin(tumble) * e.height * 0.5;
    const angle = heading - rotation.y;
    rotation.y += Math.atan2(Math.sin(angle), Math.cos(angle)) * (1 - Math.exp(-(strike?.at.dashing ? 60 : 21) * dt));
    rotation.x = tumble - tilt + falling * 1.14;
    rotation.z = 0.48 * falling;
    const lower = (rising * 0.89 + p.down * 0.19) * e.height;
    position.set(x - offset * Math.sin(rotation.y), y - this.depth - lower + (1 - Math.cos(tumble)) * e.height * 0.5, z - offset * Math.cos(rotation.y));
    const close=1-MathUtils.smoothstep(e.workshopCast??0,3,29);
    const pulse=(starting&&!interrupted?p.ready*(.26+.74*close):0)*this.ctx.env.glareScale;
    this.power.set(pulse,p.furious);
    const fx=fxOf(material);
    fx.aura.value.copy(HOSTILE_COLOR).multiplyScalar(.045*p.furious+.23*pulse);
    fx.flash.value=Math.min(1,e.flash)*.48*this.ctx.env.glareScale;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.material.dispose();
    this.mesh.skeleton.dispose();
  }
}

/** Reuse bones and materials between waves. Free the entire pool when leaving the workshop. */
export function createWorkshopActors(ctx: RenderContext,art:WorkshopArt): SceneSystem {
  const patterns = new Map<string, Pattern>();
  const idle = new Map<Pattern, Figure[]>();
  const active = new Map<number, Figure>();
  let stamp = 0;
  let source:WorkshopPack|undefined;

  function dispose() {
    for (const figure of active.values()) figure.dispose();
    for (const pool of idle.values()) for (const figure of pool) figure.dispose();
    source=undefined;
    active.clear();
    idle.clear();
    patterns.clear();
  }

  function release(id: number, figure: Figure) {
    active.delete(id);
    figure.mesh.removeFromParent();
    idle.get(figure.pattern)!.push(figure);
  }

  return {
    name: 'workshop actors',
    update(frame, sim) {
      if(source!==art.pack){
        dispose();
        source=art.pack;
      }
      if(!source||source.site!==sim.workshop?.site)return;
      stamp++;
      for (const e of sim.enemies) {
        if (!e.workshopRole) continue;
        const key = e.workshopElite ? e.workshopRole + '-elite' : e.workshopRole;
        let pattern = patterns.get(key);
        if (!pattern) {
          pattern = articulate(e.workshopRole,!!e.workshopElite,source.skins.get(key)!);
          patterns.set(key, pattern);
          idle.set(pattern, []);
        }
        let figure = active.get(e.id);
        if (!figure || figure.pattern !== pattern) {
          if (figure) release(e.id, figure);
          figure = idle.get(pattern)!.pop() ?? new Figure(pattern,ctx,source);
          active.set(e.id, figure);
          ctx.scene.add(figure.mesh);
          figure.spawn(e);
        }
        figure.seen = stamp;
        figure.draw(e, frame, isWading(sim, e), e.kind === 'warden' && sim.boss?.phase === 2, sim.workshop);
      }
      for (const [id, figure] of active) if (figure.seen !== stamp) release(id, figure);
    },
    dispose,
  };
}
