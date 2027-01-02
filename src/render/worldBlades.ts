import { MathUtils, Vector3 } from 'three';
import { placeIn, type SlotPose } from '../game/places';
import type { BladeState } from '../game/types';
import { bladeTier, families, type Family } from '../world/build';
import type { Pose } from '../world/protocol';
import type { Point } from '../world/shore';
import { BladeView, Forms } from './actors/bladeView';
import { Silks } from './actors/silks';
import { Stage, type Body } from './stage';
import type { PondContext } from './world/water';

function blade(slot: number): BladeState {
  return {
    id: slot + 1,
    slot,
    archetype: 'slash',
    tier: 1,
    phase: 'orbit',
    phaseTime: 0,
    markId: 0,
    x: 0,
    y: 1,
    z: 0,
    px: 0,
    py: 1,
    pz: 0,
    dx: 0,
    dy: 1,
    dz: 0,
    pdx: 0,
    pdy: 1,
    pdz: 0,
    roll: 0,
    proll: 0,
    evolveLeft: 0,
  };
}

/** What takes a blade from his side: it is thrown, or rides on Kiếm Luân. */
type Away = 'flight' | 'wheel';

/** Nobody takes aim here as in the Tower: a blade is on its way at once, and by then it has to be where its stroke is drawn. */
const LEAVES = 0.07;

/** The arena's peacock formation, cloth and forged steel. Only the server can launch or upgrade a sword. */
export class WorldBlades {
  private readonly forms: Forms;
  private readonly views: BladeView[];
  private readonly states = [blade(0), blade(1)];
  private readonly silks: Silks;
  private readonly stage = new Stage(LEAVES);
  private readonly clear: Body[] = [];
  private readonly goal: SlotPose = { x: 0, y: 0, z: 0, dx: 0, dy: 1, dz: 0 };
  private readonly bearer = { x: 0, z: 0, yaw: 0, fold: 0, turn: 0, facing: 0 };
  private readonly wind = new Vector3();
  private readonly flying = new Map(
    families.map((k) => [k, { active: false, phase: 'flight' as Away, at: new Vector3(), direction: new Vector3() }]),
  );
  private fresh = true;

  constructor(private readonly ctx: PondContext) {
    this.forms = new Forms(ctx.assets);
    this.silks = new Silks(ctx);
    this.views = this.states.map((_, i) => {
      const view = new BladeView(ctx.env, this.forms, i);
      ctx.scene.add(view.mesh);
      return view;
    });
  }
  phase(slot: number) {
    return this.fresh ? 'orbit' : this.states[slot]?.phase ?? 'orbit';
  }
  clearMotion() {
    this.fresh = true;
    for (const f of this.flying.values()) f.active = false;
  }
  track(family: Family, at: Vector3, direction: Vector3, phase: Away = 'flight') {
    const f = this.flying.get(family)!;
    f.active = true;
    f.phase = phase;
    f.at.copy(at);
    f.direction.copy(direction);
  }
  draw(dt: number, time: number, at: Point, pose: Pose, pair: Family[], souls: number, actors: Iterable<Pose>) {
    // Bare hands carry no swords. They come back in place, not from where they were last seen.
    if (!pair.length) {
      for (const v of this.views) v.mesh.visible = false;
      this.silks.begin(this.ctx.env, time);
      this.silks.flush();
      this.clearMotion();
      return;
    }
    const { env, camera } = this.ctx,
      b = this.bearer;
    const fresh = this.fresh || Math.hypot(b.x - at.x, b.z - at.z) > 4;
    b.x = at.x;
    b.z = at.z;
    b.facing = pose.face;
    const turn = pose.face - b.yaw;
    b.yaw = fresh ? pose.face : b.yaw + Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-12 * dt));
    b.fold = MathUtils.damp(b.fold, pose.anim === 'dash' ? 1 : 0, 12, dt);
    for (const s of this.states) {
      const k = s.slot,
        family = pair[k] ?? pair[0],
        f = this.flying.get(family)!;
      const reset = fresh || s.archetype !== family;
      const tier = bladeTier(souls, k);
      s.evolveLeft = !reset && tier > s.tier ? 1 : Math.max(0, s.evolveLeft - dt);
      s.id = 1 + k * families.length + families.indexOf(family);
      s.archetype = family;
      s.tier = tier;
      s.px = s.x;
      s.py = s.y;
      s.pz = s.z;
      s.pdx = s.dx;
      s.pdy = s.dy;
      s.pdz = s.dz;
      s.proll = s.roll;
      if (f.active) {
        s.phase = f.phase;
        s.x = f.at.x;
        s.y = f.at.y;
        s.z = f.at.z;
        s.dx = f.direction.x;
        s.dy = f.direction.y;
        s.dz = f.direction.z;
        if (f.phase === 'flight') s.roll += dt * 9;
      } else {
        const goal = placeIn('peacock', b, k, 2, time, this.goal);
        const returning = !reset && s.phase !== 'orbit' && Math.hypot(goal.x - s.x, goal.z - s.z) > 0.35;
        s.phase = returning ? 'recall' : 'orbit';
        const t = reset ? 1 : 1 - Math.exp(-dt * (returning ? 14 : 24));
        s.x += t * (goal.x - s.x);
        s.y += t * (goal.y - s.y);
        s.z += t * (goal.z - s.z);
        s.dx += t * (goal.dx - s.dx);
        s.dy += t * (goal.dy - s.dy);
        s.dz += t * (goal.dz - s.dz);
        s.roll = MathUtils.damp(s.roll, 0.07 * Math.sin(time * 1.3 + k * 1.1), 13, dt);
      }
    }
    for (const f of this.flying.values()) f.active = false;
    this.clear.length = 0;
    for (const unit of actors)
      if (unit.warn && unit.kind !== 'ronin')
        this.clear.push({ x: unit.x, z: unit.z, y: 0, height: 2, radius: unit.radius > 3 ? 1 : 0.6 });
    this.stage.update(dt, 1, b, 'peacock', this.states, camera, this.clear);
    const wind = env.uniforms.uWind.value;
    this.wind.set(wind.x, wind.y * 0.5, wind.z);
    this.silks.begin(env, time);
    for (const s of this.states) {
      const view = this.views[s.slot],
        shown = this.stage.show(s, 1);
      if (fresh || view.id !== s.id) view.take(s, shown);
      view.follow(s, shown, dt, 1, this.stage.yaw, camera.position, pose.hp ? 0 : 1, false);
      view.mesh.visible = s.slot < pair.length;
      if (view.mesh.visible) view.trail(this.silks, dt, this.stage.yaw, this.wind, pose.hp ? 0 : 1);
    }
    this.silks.flush();
    this.fresh = false;
  }
  dispose() {
    for (const v of this.views) v.dispose();
    this.silks.dispose();
    this.forms.dispose();
  }
}
