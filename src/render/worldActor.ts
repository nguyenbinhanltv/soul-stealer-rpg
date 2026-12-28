import { Color, MathUtils, Quaternion, Vector3, type AnimationClip, type Object3D, type Scene } from 'three';
import { BambooInlay } from './worldFinery';
import type { Settings } from '../engine/settings';
import { greetingClip, greetingTicks, HZ, type Pose } from '../world/protocol';
import { Afterimages, SOUL_GHOSTS } from './actors/afterimages';
import { Body, Shape } from './actors/body';
import { withoutRestTracks } from './actors/clips';
import { shapeOf } from './actors/enemyView';
import { Sway } from './actors/sway';
import { GATE_RIMS } from './actors/gate';
import { Motion } from './actors/motion';
import { HAT, Outfit } from './actors/outfit';
import { RONIN_RIMS } from './actors/player';
import { RoninMotion, type Clip } from './actors/roninMotion';
import { RONIN_ORDER, Shade } from './actors/shade';
import { turnBone } from './actors/turns';
import type { AssetLibrary, AssetName } from './contracts';
import { Environment } from './environment';
import { HOSTILE_COLOR, SOUL_COLOR } from './palette';

type Model = Exclude<Pose['kind'], 'dummy'> | 'vophu';
type Pattern = { shape: Shape; clips: AnimationClip[] };

/** One copy of the arena geometry per species. Only the local swordsman needs the full cloth and stride solver. */
export class WorldCast {
  readonly env = new Environment('spring');
  private readonly patterns = new Map<Model, Pattern>();
  flash = 1;
  constructor(
    readonly assets: AssetLibrary & { has(asset: AssetName): boolean },
    readonly scene: Scene,
    settings: Settings,
  ) {
    this.set(settings);
  }
  set(settings: Settings) {
    this.flash = settings.flashes === 'full' ? 1 : settings.flashes === 'soft' ? 0.36 : 0;
    this.env.glareScale = this.flash;
    this.env.patterns = settings.patterns;
    this.env.adaptiveMirror = settings.adaptive;
    this.env.temporal = settings.temporal;
  }

  /** What somebody is drawn with. Until his own model is there, everybody looks like the ronin. */
  modelOf({ kind, calling }: Pick<Pose, 'kind' | 'calling'>): Model {
    if (kind === 'dummy') return 'husk';
    return kind === 'ronin' && calling === 'fist' && this.assets.has('vophu') ? 'vophu' : kind;
  }

  pattern(model: Model) {
    let pattern = this.patterns.get(model);
    if (!pattern) {
      const shape =
        model === 'ronin' || model === 'vophu'
          ? new Shape(this.assets, model, RONIN_RIMS)
          : model === 'gate'
            ? new Shape(this.assets, model, GATE_RIMS)
            : shapeOf(this, model);
      const clips = model === 'gate' ? [] : withoutRestTracks(this.assets.clips(model), shape.bones().model);
      pattern = { shape, clips };
      this.patterns.set(model, pattern);
    }
    return pattern;
  }

  dispose() {
    for (const { shape } of this.patterns.values()) shape.dispose();
    this.env.dispose();
  }
}

const tilt = new Quaternion();
const across = new Vector3(1, 0, 0);

export class WorldActor {
  readonly body: Body;
  readonly model: Model;
  private readonly local?: { motion: RoninMotion; shade: Shade; outfit?: Outfit; ghosts: Afterimages };
  /** Hems and sash of somebody without a scarf, whose outfit would move them. */
  private readonly sway?: Sway;
  private readonly motion?: Motion;
  private last = '';
  private until = -1;
  private elapsed = 0;
  private preview = false;
  private duration = 0;
  private hp: number;
  private flash = 0;
  private open = 0;
  private age = 0;
  private deferred = 0;
  private bow?: { bone: Object3D; base: Quaternion; angle: number }[];
  private posed = false;
  private inlay?: BambooInlay;

  bamboo(show: boolean) {
    if (show && !this.inlay && this.local?.outfit) this.inlay = new BambooInlay(this.body.part('socket_sheath'));
    if (this.inlay) this.inlay.mesh.visible = show;
  }

  /** Turn the upper body relative to the feet, with a short hold at the bottom of the bow. */
  private salute(tick: number) {
    this.bow ??= [
      { bone: this.body.part('spine'), angle: 0.55, base: new Quaternion() },
      { bone: this.body.part('neck'), angle: 0.14, base: new Quaternion() },
    ];
    const t = 1 - (this.until - tick) / greetingTicks;
    const bend = MathUtils.smoothstep(t, 0, 0.38) * (1 - MathUtils.smoothstep(t, 0.6, 1));
    for (const { bone, base, angle } of this.bow) {
      base.copy(bone.quaternion);
      turnBone(bone, tilt.setFromAxisAngle(across, bend * angle), this.body.model);
    }
    this.posed = true;
  }

  constructor(
    private readonly cast: WorldCast,
    a: Pose,
    own: boolean,
  ) {
    const model = (this.model = cast.modelOf(a)),
      bare = model === 'vophu';
    const { shape, clips } = cast.pattern(model);
    this.body = new Body(cast, shape);
    this.body.model.rotation.y = a.face;
    this.hp = a.hp;
    if (bare) this.sway = new Sway(this.body);
    if (own) {
      const shade = new Shade(this.body);
      const motion = new RoninMotion(this.body, cast.assets.clips(bare ? 'vophu' : 'ronin'));
      const outfit = bare ? undefined : new Outfit(cast, this.body, new Color(1, 1, 1));
      const ghosts = new Afterimages(this.body, shape, bare ? [] : cast.assets.parts('ronin', HAT), SOUL_GHOSTS);
      if (outfit) {
        outfit.scarf.mesh.renderOrder = RONIN_ORDER;
        cast.scene.add(outfit.scarf.mesh);
      }
      cast.scene.add(ghosts.group);
      this.local = { motion, shade, outfit, ghosts };
    } else if (a.kind !== 'gate') {
      this.motion = new Motion(this.body.model, [clips]);
    }
  }

  pose(
    a: Pose,
    dt: number,
    tick: number,
    dx: number,
    dz: number,
    souls: number,
    distance: number,
    preview = false,
    riding = false,
  ) {
    const { body, local, motion } = this;
    const model = body.model;
    // Keep the clip playing when the authoritative action confirms the same local wind-up.
    const confirmed = this.preview && !preview && this.last === a.anim;
    const changed = a.anim !== this.last || (!confirmed && a.until !== this.until);
    if (confirmed) this.until = a.until;
    this.preview = preview;
    if (this.hp > a.hp) this.flash = this.cast.flash * (a.kind === 'gate' ? 0.13 : a.kind === 'warden' ? 0.29 : 0.52);
    this.hp = a.hp;
    this.flash = Math.max(0, this.flash - 3 * dt);
    body.fx.flash.value = this.flash;
    const turn = a.face - model.rotation.y;
    model.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * 24));
    this.age += dt;
    if (a.kind === 'gate') {
      this.open = MathUtils.damp(this.open, a.style === 'open' ? 1.92 : 0, 13, dt);
      body.part('door_L').rotation.y = this.open;
      body.part('door_R').rotation.y = -this.open;
      body.setGlow(HOSTILE_COLOR, a.warn > tick ? 4.5 : 1.1 + this.open);
      return;
    }
    const moved = Math.hypot(dx, dz);
    const jump = moved > 2;
    if (changed) {
      this.elapsed = 0;
      this.duration = Math.max(1 / HZ, (a.until - tick) / HZ);
      this.last = a.anim;
      this.until = a.until;
    } else this.elapsed += dt;
    const progress = Math.min(1, Math.max(this.elapsed, this.duration - (a.until - tick) / HZ) / this.duration);
    if (local) {
      this.restoreBow();
      const { motion, shade, outfit, ghosts } = local;
      if (jump) {
        motion.settle();
        outfit?.hang();
        this.sway?.hang();
        ghosts.clear();
      }
      // The ronin stands in for a fist fighter whose model is still on its way.
      const clip: Clip = riding ? 'idle' : motion.has(a.anim) ? a.anim : a.anim === 'rush' ? 'thrust' : 'idle';
      const duration = clip === 'death' ? motion.secondsOf('death') : this.duration;
      const speed = jump || dt <= 0 ? 0 : Math.min(1 / dt, 10 / Math.max(0.0001, moved));
      const facing = model.rotation.y;
      motion.update(
        dt,
        {
          clip,
          legs: null,
          progress: clip === 'death' ? Math.min(1, this.elapsed / duration) : progress,
          duration,
          steady: true,
          again: changed,
          vx: dx * speed,
          vz: dz * speed,
          gait: 'run',
          gaze: 0,
        },
        facing,
        jump ? 0 : moved,
      );
      if (clip === greetingClip) this.salute(tick);
      model.updateWorldMatrix(true, true);
      shade.visible = !!a.hp && !riding;
      outfit?.update(dt, facing, 0);
      this.sway?.update(dt);
      ghosts.update(dt, clip === 'dash' || a.anim === 'rush', model.parent!.position);
      const glow = Math.min(1, souls / 48);
      body.setGlow(SOUL_COLOR, 0.9 + glow * 2.3);
      body.setAura(SOUL_COLOR, glow * (0.85 + 0.1 * Math.sin(this.age * 3.1)));
      if (outfit) {
        outfit.fx.flash.value = this.flash;
        outfit.fx.aura.value.copy(SOUL_COLOR).multiplyScalar(0.5 * glow);
      }
    } else if (motion) {
      const hostile = a.kind !== 'ronin';
      const alarm = a.warn > tick ? 0.5 + progress * 1.5 : 0;
      body.setGlow(hostile ? HOSTILE_COLOR : SOUL_COLOR, hostile ? 1.1 + alarm : 0.75);
      body.setAura(HOSTILE_COLOR, alarm * 0.4);
      // Interpolate distant patrols but never delay the first frame of a warning.
      this.deferred += dt;
      if (distance > 16 && this.deferred < 1 / 15 && !changed && !alarm) return;
      this.restoreBow();
      const clip = motion.has(a.anim) ? a.anim : a.anim === 'rush' ? 'thrust' : 'idle';
      const loop = clip === 'move' || clip === 'idle' || clip === 'run';
      const seconds = motion.duration(clip);
      if (changed) motion.play(clip, 0.09, 0, loop ? 0 : seconds / this.duration);
      motion.seek(loop ? this.elapsed % seconds : seconds * progress);
      motion.update(this.deferred);
      if (clip === greetingClip && !hostile) this.salute(tick);
      if (this.sway) {
        model.updateWorldMatrix(true, true);
        this.sway.update(this.deferred);
      }
      this.deferred = 0;
    }
  }

  private restoreBow() {
    if (!this.posed) return;
    for (const { bone, base } of this.bow!) bone.quaternion.copy(base);
    this.posed = false;
  }

  dispose() {
    if (this.local) {
      const { outfit, shade, ghosts } = this.local;
      shade.dispose();
      outfit?.scarf.mesh.removeFromParent();
      outfit?.dispose();
      ghosts.dispose();
    }
    this.inlay?.dispose();
    this.body.dispose();
  }
}
