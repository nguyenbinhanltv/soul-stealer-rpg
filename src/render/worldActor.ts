import {
  Color,
  MathUtils,
  Matrix4,
  Quaternion,
  SkinnedMesh,
  Vector3,
  type AnimationClip,
  type BufferGeometry,
  type Material,
  type Object3D,
  type Scene,
} from 'three';
import type { Settings } from '../engine/settings';
import { flags } from '../flags';
import type { Weapon } from '../world/build';
import { otherThan } from '../world/bodies';
import { bodyIn, jadeOf, robeOf, wornIn } from '../world/looks';
import type { Jade } from '../world/relics';
import type { Calling } from '../world/callings';
import { glide, skills as seals } from '../world/crafts/seal';
import { isWay, skills, ways } from '../world/crafts/sword';
import { isLord, type LordKind } from '../world/lords';
import { downs, moveOf } from '../world/moves';
import { greetingClip, greetingTicks, HZ, type Pose } from '../world/protocol';
import { Bearing, CALM, ROUND } from './actors/bearing';
import { Afterimages, type GhostStyle, SOUL_GHOSTS, WRITTEN_GHOSTS } from './actors/afterimages';
import { Body, Shape } from './actors/body';
import { withoutRestTracks, withoutStillTracks } from './actors/clips';
import { shapeOf } from './actors/enemyView';
import { FigureMotion, kitOf, type Kit } from './actors/figureMotion';
import { Sway } from './actors/sway';
import { GATE_RIMS } from './actors/gate';
import { limelit } from './actors/limelight';
import { manners, tower, type State } from './actors/manners';
import { Motion } from './actors/motion';
import { gauzeOf, HAT, ScarfOutfit, veil, type Gauze } from './actors/outfit';
import { RONIN_RIMS } from './actors/player';
import { RoninMotion } from './actors/roninMotion';
import { RONIN_ORDER, Shade } from './actors/shade';
import { turnBone } from './actors/turns';
import { weld, weldedMaterial, type Look, type Part } from './actors/weld';
import { LAYER_REFLECT, type AssetLibrary, type AssetName } from './contracts';
import { callingIn, figureOf, isFigure, learnsLate, rigOf, STAND_IN, type Figure, type Rig } from './figures';
import { Environment } from './environment';
import { HELD, heldAt } from './heldPoses';
import { HOSTILE_COLOR, SOUL_COLOR } from './palette';
import { dress, put, type Dress } from './worldRobes';

type Model = Exclude<Pose['kind'], 'dummy' | LordKind> | Figure;
/** What each of them fights with. The swordsman's is part of him. */
const weapons: Record<Exclude<Rig, 'ronin'>, Record<Weapon, string>> = {
  vophu: { reed: 'vophu_cloth', sun: 'vophu_sun', mist: 'vophu_mist' },
  transu: { reed: 'transu_reed', sun: 'transu_sun', mist: 'transu_mist' },
};
const armsOf = (figure: Figure) => {
  const rig = rigOf(figure);
  return rig === 'ronin' ? undefined : weapons[rig];
};
/** What the first two of them did as the ronin does before they had clips of their own, and still do without the flag `clips`. */
export const BORROWED: readonly string[] = ['title', 'prowl', 'dash', 'cast', 'guard', 'parry_1', 'parry_2', 'hurt', 'death'];
type Pattern = { shape: Shape; clips: AnimationClip[] };

/** One copy of the arena geometry per species. Only the local swordsman needs the full cloth and stride solver. */
export class WorldCast {
  readonly env = new Environment('spring', true);
  private readonly patterns = new Map<Model, Pattern>();
  private readonly kits = new Map<Figure, Kit>();
  /** Everybody moves as one does oneself. */
  footwork = flags.footwork;
  /** With the flag `shine`: poses are held before a blow and after it, see heldPoses.ts. */
  readonly holds = flags.shine;
  /** Whoever is not a swordsman moves like none. */
  ownClips = flags.clips;
  /** Weapons, and in `lit` the same ones in the light of a jade. */
  private readonly held = new Map<string, { geometry: BufferGeometry; look: Look; material: Material; lit: Map<Jade, Material> }>();
  flash = 1;
  /** A weak machine: whatever is there only for its looks says less. */
  plain = false;
  private readonly gauzes = new Map<Figure, Gauze | null>();
  /** Everybody has all of his clips. */
  private bears: boolean;
  /** Robes and jades can come into sight, so everybody is drawn with the material that knows them from the start. */
  relics = false;
  constructor(
    readonly assets: AssetLibrary & { has(asset: AssetName): boolean },
    readonly scene: Scene,
    settings: Settings,
  ) {
    this.bears = !learnsLate(STAND_IN) || assets.has('bearing');
    this.set(settings);
  }
  set(settings: Settings) {
    this.flash = settings.flashes === 'full' ? 1 : settings.flashes === 'soft' ? 0.36 : 0;
    this.plain = settings.quality === 'low';
    this.env.glareScale = this.flash;
    this.env.patterns = settings.patterns;
    this.env.adaptiveMirror = settings.adaptive;
    this.env.temporal = settings.temporal;
  }

  /** What somebody is drawn with. Until his own model is there he looks like the other one of his calling, or like the swordsman. */
  modelOf({ kind, calling, look }: Pick<Pose, 'kind' | 'calling' | 'look'>): Model {
    // A lord of the Tower is drawn by himself, see worldLords.ts.
    if (kind === 'dummy' || isLord(kind)) return 'husk';
    if (kind !== 'ronin') return kind;
    const body = bodyIn(look, calling);
    return [body, otherThan(body)].map((body) => figureOf(calling, body)).find((figure) => this.assets.has(figure)) ?? STAND_IN;
  }

  pattern(model: Model) {
    let pattern = this.patterns.get(model);
    if (!pattern) {
      const shape =
        isFigure(model)
          ? new Shape(this.assets, model, RONIN_RIMS)
          : model === 'gate'
            ? new Shape(this.assets, model, GATE_RIMS)
            : shapeOf(this, model);
      const clips = model === 'gate' ? [] : this.moving(model, shape.bones().model);
      pattern = { shape, clips };
      this.patterns.set(model, pattern);
    }
    return pattern;
  }

  clips(model: Exclude<Model, 'gate'>) {
    const all = this.assets.clips(model);
    if (!isFigure(model)) return all;
    const known = learnsLate(model) && this.bears ? [...all, ...this.assets.clips('bearing')] : all;
    // A fall is a rule of the region. It is shown by whoever has the clip.
    const own = this.ownClips ? known : known.filter(({ name }) => !CALM.includes(name));
    if (this.ownClips || model === 'ronin' || rigOf(model) !== model) return own;
    const lent = ({ name }: AnimationClip) => BORROWED.includes(name);
    return [...own.filter((clip) => !lent(clip)), ...this.assets.clips('ronin').filter(lent)];
  }

  /** True once after the ronin's last clips have come. Whoever is drawn as he is without them has to learn them. */
  learned() {
    if (this.bears || !this.assets.has('bearing')) return false;
    this.bears = true;
    // His body is the same as before.
    const pattern = this.patterns.get(STAND_IN);
    if (pattern) pattern.clips = this.moving(STAND_IN, pattern.shape.bones().model);
    this.kits.delete(STAND_IN);
    return true;
  }

  /** Of these, what has to be played. A brush that fell from her hand lies on the ground until the next clip takes it up. */
  moving(model: Exclude<Model, 'gate'>, bones: Object3D) {
    return (this.ownClips && isFigure(model) && callingIn(model) !== 'sword' ? withoutStillTracks : withoutRestTracks)(this.clips(model), bones);
  }

  /** How somebody moves, for all who look like him. */
  kit(model: Figure) {
    let kit = this.kits.get(model);
    if (!kit) {
      const { model: bones } = this.pattern(model).shape.bones();
      const clips = this.clips(model);
      this.kits.set(model, (kit = kitOf(bones, clips, manners[rigOf(model)], withoutStillTracks(clips, bones))));
    }
    return kit;
  }

  /** What somebody fights with, drawn on its own: it is the only part of the figure that changes. */
  weapon(figure: Figure, weapon: Weapon, jade?: Jade) {
    const part = armsOf(figure)![weapon],
      name = `${figure} ${part}`;
    let held = this.held.get(name);
    if (!held) {
      const parts = this.assets.parts(figure, part) as Part[];
      const { geometry, starts: _, ...look } = weld(parts, RONIN_RIMS, (parts[0] as unknown as SkinnedMesh).skeleton);
      held = { geometry, look, material: limelit(weldedMaterial(this.env, look)), lit: new Map() };
      this.held.set(name, held);
    }
    if (!jade) return held;
    let material = held.lit.get(jade);
    if (!material) {
      const lit = limelit(weldedMaterial(this.env, held.look));
      put(dress(lit, true), undefined, jade);
      held.lit.set(jade, (material = lit));
    }
    return { geometry: held.geometry, material };
  }

  /** What somebody has over the robe that light comes through. A weak machine leaves it out. */
  gauze(figure: Figure) {
    let gauze = this.gauzes.get(figure);
    if (gauze === undefined) this.gauzes.set(figure, (gauze = gauzeOf(this, figure, RONIN_RIMS)));
    return gauze;
  }

  /** Forgets all that was made of the model of a calling. Nobody may be drawn with it any more. */
  forget(figure: Figure) {
    this.patterns.get(figure)?.shape.dispose();
    this.patterns.delete(figure);
    this.kits.delete(figure);
    this.drop([...this.held.keys()].filter((name) => name.startsWith(figure + ' ')));
    this.lift(figure);
  }

  private lift(figure: Figure) {
    const gauze = this.gauzes.get(figure);
    gauze?.geometry.dispose();
    gauze?.material.dispose();
    this.gauzes.delete(figure);
  }

  private drop(weapons: Iterable<string>) {
    for (const name of weapons) {
      const held = this.held.get(name);
      if (!held) continue;
      held.geometry.dispose();
      for (const material of [held.material, ...held.lit.values()]) material.dispose();
      this.held.delete(name);
    }
  }

  dispose() {
    this.drop([...this.held.keys()]);
    for (const figure of [...this.gauzes.keys()]) this.lift(figure);
    for (const { shape } of this.patterns.values()) shape.dispose();
    this.env.dispose();
  }
}

/** The ronin stands in for anybody whose model is still on its way, and has none of what only his calling does. He may also be thrown down or shaken before he knows how to show it. */
const instead: Partial<Record<string, State>> = {
  ...{ rush: 'thrust', inscribe: 'cast', fall: 'hurt', stagger: 'hurt' },
  ...{ ward: 'guard', ward_hold: 'guard', ward_hit: 'guard', ward_out: 'thrust', quake: 'slash_3' },
  ...{ chain_thrust: 'thrust', chain_push: 'thrust', chain_whirl: 'whirl' },
  ...{ shift: 'dash', grand: 'cast', unseal: 'cast' },
};
export function clipOf(a: Pick<Pose, 'calling' | 'anim'> & { kind?: Pose['kind'] }, has: (clip: string) => boolean) {
  const { anim } = a;
  if (lies(a)) return 'death';
  if (anim === 'field_sweep') return 'cleave_windup';
  if (anim === 'field_quake') return 'art_windup';
  const clip = moveOf(a)?.clip ?? anim;
  return has(clip) ? clip : (instead[anim] ?? 'idle');
}

/** The small foes have no clip for being thrown down, but they lie there at the end of their death, from which share of it on. They
 * go through it as far as that, and the same way back when they get up. */
const LYING: Partial<Record<Pose['kind'], number>> = { husk: 0.6, wisp: 0.56 };
export const lies = ({ kind, anim }: { kind?: Pose['kind']; anim: string }) => (kind && (anim === 'fall' || anim === 'get_up') ? LYING[kind] : undefined);
/** The same as `stretches`, for one of them. */
export function lying({ anim, until }: Pick<Pose, 'anim' | 'until'>, down: number, frames: number): Stretch[] {
  const flat = down * frames,
    { total, touches } = downs.fall;
  if (anim === 'get_up') return [{ from: flat, to: 0, until }];
  return [
    { from: 0, to: flat, until: until - total + touches },
    { from: flat, to: flat, until },
  ];
}

/** A stretch of a clip, in its frames, and the tick by which he has gone through it. */
export type Stretch = { from: number; to: number; until: number };
/**
 * What is seen of a move that begins now, in a clip of so many frames. Nothing: all of it, over the whole move. In a match a
 * blow is announced long before it lands, so he first gets to the frame in which it does, and from there through the rest.
 */
export function stretches(a: Pick<Pose, 'calling' | 'anim' | 'until' | 'warn'>, tick: number, frames: number): Stretch[] {
  const move = moveOf(a);
  if (!move) return [];
  if (move.holds && move.part && move.close) {
    const { part, close } = move,
      closes = a.until - close.takes,
      // He takes it up at once again after a cut.
      begins = closes - move.holds[1] > tick - part.takes / 2 ? part.takes : part.takes / 3,
      last = { ...close, until: a.until };
    return tick >= closes ? [last] : [{ ...part, until: tick + begins }, { from: part.to, to: part.to, until: closes }, last];
  }
  const { from, to, takes } = move.part ?? { from: 0, to: frames, takes: move.total };
  const [hit] = move.marks.hits;
  if (hit !== undefined && a.warn > tick && a.until > a.warn) {
    const lands = from + ((to - from) * hit) / takes;
    return [
      { from: 0, to: lands, until: a.warn },
      { from: lands, to, until: a.until },
    ];
  }
  return move.part ? [{ from, to, until: tick + takes }] : [];
}

/**
 * Whoever is further away than this many metres is moved fifteen times a second, all others in every picture. The corner of
 * the picture is that far from the player. Closer by it would show, because feet slide while a pose is held, and it would
 * save nothing on a weak machine either: legs and torso apart, with both feet held, cost a figure as much as one clip did
 * (scripts/verify/world-motion.mjs measures it).
 */
const FAR = 16;
/** The outline of whoever has just been struck: seconds, how bright, and how much of the white all over is left. */
const EDGE = { lasts: 0.2, power: 1.5, flash: 0.05 };
const SELDOM = 1 / 15;

/** Whoever does one of these is not in a fight for it. */
const PEACEFUL: readonly string[] = ['dash', 'death', greetingClip];

/** Short poses that somebody is thrown into by a blow, and that nobody misses the end of. */
const FLINCHES: readonly string[] = ['hurt', 'stagger'];

const tilt = new Quaternion();
const across = new Vector3(1, 0, 0);
/** What a dash leaves of him in the air, by his calling: light, nothing, or ink. */
export const ghostsOf: Record<Calling, GhostStyle | undefined> = { sword: SOUL_GHOSTS, fist: undefined, seal: WRITTEN_GHOSTS };

export type How = {
  /** Where he turns, if his page knows better than what was sent. */
  face?: number;
  /** And whether he is on his way. */
  goes?: boolean;
  /** What is shown is ahead of the region. */
  preview?: boolean;
  riding?: boolean;
  /** With the flag `feel`: how many frames of his move he is seen ahead of it, or behind, once so much of its `seconds` has passed.
   * `begins`: it is a new one. */
  late?: (progress: number, seconds: number, begins: boolean) => number;
  /** And whether he keeps the pose he is in, because he has just been struck. */
  still?: boolean;
  /** Metres to the nearest foe, whether nobody can harm him here, and how far his own stick is pushed. */
  foe?: number;
  safe?: boolean;
  stick?: number;
};
export class WorldActor {
  /** The fraction actually applied to the skeleton this frame. */
  progress = 0;
  readonly body: Body;
  readonly model: Model;
  private readonly local?: { shade: Shade; outfit?: ScarfOutfit; ghosts?: Afterimages };
  /** Thin cloth over his robe. */
  private readonly veil?: SkinnedMesh;
  /** Hems and sash of somebody without a scarf, whose outfit would move them. */
  private readonly sway?: Sway;
  /** Legs and torso apart. */
  private readonly figure?: FigureMotion;
  /** Or all of him in one clip. */
  private readonly motion?: Motion;
  /** What he does between his moves, if that is to be seen. */
  private bearing?: Bearing;
  /** His greeting begins with its clip, and neither that nor his fall is stretched until he does something else. */
  private readonly ownPace: boolean;
  private last = '';
  private until = -1;
  private shown = '';
  private elapsed = 0;
  private preview = false;
  private duration = 0;
  private hp: number;
  private flash = 0;
  private readonly edge = { tint: new Color(), share: 1, left: 0 };
  private open = 0;
  private age = 0;
  /** Seconds and metres since his bones were last moved. */
  private deferred = 0;
  private readonly walked = new Vector3();
  /** Where he is in the clip, if he does not simply go through all of it, and what comes after that. */
  private stretch?: Stretch & { seconds: number; elapsed: number };
  private late = 0;
  /** Seconds for which he has just kept the pose he was struck in, and by how many he is still behind for it. */
  private held = 0;
  private behind = 0;
  /** How much of his move his page had shown when the region announced it, if it has just done so. */
  private shownBy?: number;
  /** With the flag `feel` a blow that is announced in a match lands in his picture when it does in the region, however he is moved. */
  private feels = false;
  private ahead: Stretch[] = [];
  /** With the flag `feel` he is not blended into a part that goes on where the last one ended, or he would move through the hit that he is held in. */
  private follows = false;
  private bow?: { bone: Object3D; base: Quaternion; angle: number }[];
  private posed = false;
  private weapon?: SkinnedMesh;
  private worn = '';
  private dress?: Dress;
  private dressed = 0;
  /** His own animal stands next to him, which is no reason to show him through it. */
  beside = false;

  /** Takes up what he fights with. */
  private wear(figure: Figure, weapon: Weapon, own: boolean, jade?: Jade) {
    const worn = weapon + (jade ?? '');
    if (this.worn === worn) return;
    this.worn = worn;
    const { geometry, material } = this.cast.weapon(figure, weapon, jade),
      { skeleton, boundingSphere } = this.body.mesh;
    if (!this.weapon) {
      this.weapon = new SkinnedMesh(geometry, material);
      this.weapon.bind(skeleton, new Matrix4());
      this.weapon.boundingSphere = boundingSphere;
      this.weapon.receiveShadow = true;
      if (own) this.weapon.renderOrder = RONIN_ORDER;
      this.weapon.layers.enable(LAYER_REFLECT);
      this.body.model.add(this.weapon);
    }
    Object.assign(this.weapon, { geometry, material });
  }

  /** Puts on the robe and the jade that others see on him. */
  private clothe(look: number) {
    const worn = wornIn(look);
    if (this.cast.relics || worn) this.dress ??= dress(this.body.mesh.material);
    if (!this.dress || this.dressed === worn) return;
    this.dressed = worn;
    put(this.dress, robeOf(look), jadeOf(look));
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
      figure = isFigure(model) ? model : undefined;
    const { shape, clips } = cast.pattern(model);
    this.body = new Body(cast, shape, figure && limelit);
    this.body.model.rotation.y = a.face;
    this.hp = a.hp;
    this.ownPace = !!figure && callingIn(figure) !== 'sword' && cast.ownClips;
    this.bearing = this.manner();
    // The scarf of the first swordsman is cloth, and his outfit moves the rest with it.
    if (figure && figure !== 'ronin') this.sway = new Sway(this.body);
    const gauze = figure && cast.gauze(figure);
    if (gauze) this.veil = veil(this.body, gauze);
    if (cast.footwork && figure) this.figure = new FigureMotion(this.body, cast.kit(figure), true);
    else if (own) this.figure = new RoninMotion(this.body, cast.clips(figure ?? STAND_IN), cast.moving(figure ?? STAND_IN, this.body.model));
    else if (a.kind !== 'gate') this.motion = new Motion(this.body.model, [clips]);
    if (own) {
      const shade = new Shade(this.body);
      const outfit = figure === 'ronin' ? new ScarfOutfit(cast, this.body, new Color(1, 1, 1)) : undefined;
      // Bare feet leave wind and dust, which come from WorldFists.
      const style = ghostsOf[a.calling ?? 'sword'];
      const ghosts = style && new Afterimages(this.body, shape, figure && callingIn(figure) === 'sword' ? cast.assets.parts(figure, HAT) : [], style);
      if (outfit) {
        outfit.scarf.mesh.renderOrder = RONIN_ORDER;
        cast.scene.add(outfit.scarf.mesh);
      }
      if (ghosts) cast.scene.add(ghosts.group);
      this.local = { shade, outfit, ghosts };
    }
  }

  private manner() {
    const { cast, model } = this;
    if (!cast.ownClips || !isFigure(model)) return;
    return new Bearing({ turns: cast.clips(model).some(({ name }) => name === 'turn_l'), sprints: true });
  }

  /** Takes up the clips that came after him, see `WorldCast.learned`. His body and all that hangs on it stay as they are. */
  learn() {
    const { cast, figure, model, motion } = this;
    if (!isFigure(model) || !learnsLate(model)) return;
    const { clips, shape } = cast.pattern(model);
    motion?.learn([clips]);
    figure?.learn(cast.footwork ? cast.kit(model) : kitOf(shape.bones().model, cast.clips(model), tower, clips));
    this.bearing = this.manner();
  }

  /** Somebody has struck him: his outline is lit in this colour for a moment, and he does not go white all over. */
  struck(tint: Color, share = 1) {
    this.edge.tint.copy(tint);
    this.edge.share = share;
    this.edge.left = EDGE.lasts;
  }
  /** For every picture, after his pose. `warned`: he is about to strike, and whoever looks at him has to see that and nothing else. */
  outline(dt: number, warned: boolean) {
    const { body, edge } = this;
    if (edge.left <= 0) return;
    edge.left = warned ? 0 : edge.left - dt;
    body.setAura(edge.tint, edge.share * EDGE.power * Math.max(0, edge.left / EDGE.lasts) ** 0.6);
    if (!warned) body.fx.flash.value = Math.min(body.fx.flash.value, EDGE.flash);
  }

  pose(
    a: Pose,
    dt: number,
    tick: number,
    dx: number,
    dz: number,
    souls: number,
    distance: number,
    { face = a.face, goes, preview = false, riding = false, late, still, foe = Infinity, safe, stick }: How = {},
  ) {
    const { bearing, body, figure, local, motion } = this;
    const model = body.model;
    if (a.kind === 'ronin') this.clothe(a.look ?? 0);
    if (this.veil) this.veil.visible = !this.cast.plain;
    if (isFigure(this.model) && armsOf(this.model)) this.wear(this.model, a.weapon ?? 'reed', !!local, jadeOf(a.look ?? 0));
    // Keep the clip playing when the authoritative action confirms the same local wind-up.
    const known = this.preview && !preview && this.last === a.anim;
    // With the flag `feel` he winds up for as long as the region says, from where his page has taken him to.
    const winds = known && !!late && a.warn > tick;
    const confirmed = known && !winds;
    const changed = a.anim !== this.last || (!confirmed && a.until !== this.until);
    if (confirmed) this.until = a.until;
    this.preview = preview;
    if (this.hp > a.hp) this.flash = this.cast.flash * (a.kind === 'gate' ? 0.13 : a.kind === 'warden' ? 0.29 : 0.52);
    this.hp = a.hp;
    this.flash = Math.max(0, this.flash - 3 * dt);
    body.fx.flash.value = this.flash;
    const moved = Math.hypot(dx, dz);
    const jump = moved > 2;
    if (bearing) {
      const busy = riding || (a.anim !== 'idle' && a.anim !== 'run');
      bearing.update(dt, { busy, fights: busy && !riding && !PEACEFUL.includes(a.anim), foe, safe, stick, speed: jump || dt <= 0 ? 0 : moved / dt });
      model.rotation.y = bearing.face(dt, model.rotation.y, face);
    } else {
      const turn = face - model.rotation.y;
      model.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * 24));
    }
    const turns = !!bearing?.begins;
    this.age += dt;
    if (a.kind === 'gate') {
      this.open = MathUtils.damp(this.open, a.style === 'open' ? 1.92 : 0, 13, dt);
      body.part('door_L').rotation.y = this.open;
      body.part('door_R').rotation.y = -this.open;
      body.setGlow(HOSTILE_COLOR, a.warn > tick ? 4.5 : 1.1 + this.open);
      return;
    }
    // Whatever he does next begins as soon as he lets go of the pose he was struck in, and is blended in from there.
    if (still && this.last) {
      this.held += dt;
      return;
    }
    const { held } = this,
      lay = lies({ kind: a.kind, anim: this.last });
    this.held = 0;
    this.shownBy = winds ? this.progress : undefined;
    if (changed) {
      // He flinches at the pace he would have had, and does not come to the end of it. All else he goes through in what is left.
      const flinches = held && FLINCHES.includes(a.anim);
      this.behind = flinches ? held : 0;
      this.elapsed = 0;
      this.duration = Math.max(1 / HZ, (a.until - tick) / HZ + this.behind);
      this.last = a.anim;
      this.until = a.until;
    } else {
      this.elapsed += dt;
      if (held) this.behind += held;
      // At twice the speed he is in step again after as long as he was held.
      else if (!FLINCHES.includes(a.anim)) this.behind = Math.max(0, this.behind - dt);
    }
    const progress = Math.min(1, Math.max(this.elapsed, this.duration - this.behind - (a.until - tick) / HZ) / this.duration);
    this.progress = progress;
    this.late = late?.(progress, this.duration, changed) ?? 0;
    this.feels = !!late;
    if (figure) {
      this.deferred += dt;
      this.walked.x += dx;
      this.walked.z += dz;
      if (jump) {
        figure.settle();
        local?.outfit?.hang();
        this.sway?.hang();
        local?.ghosts?.clear();
      }
      const alarm = a.warn > tick ? 0.5 + progress * 1.5 : 0;
      if (!local) {
        body.setGlow(SOUL_COLOR, 0.75);
        body.setAura(HOSTILE_COLOR, alarm * 0.4);
        if (!changed && !turns && !alarm && distance > FAR && this.deferred < SELDOM) return;
      }
      this.restoreBow();
      const { clip, facing } = this.move(figure, a, tick, changed, jump, riding, goes);
      if (clip === greetingClip) this.salute(tick);
      if (local || this.sway) model.updateWorldMatrix(true, true);
      this.sway?.update(this.deferred);
      this.deferred = 0;
      this.walked.set(0, 0, 0);
      if (!local) return;
      const { shade, outfit, ghosts } = local;
      shade.visible = !!a.hp && !riding && !this.beside;
      outfit?.update(dt, facing, 0);
      if (ghosts) {
        ghosts.most = this.cast.plain ? 2 : Infinity;
        ghosts.update(dt, clip === 'dash' || a.anim === 'rush' || this.carried(a, tick), model.parent!.position);
      }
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
      if (distance > FAR && this.deferred < SELDOM && !changed && !turns && !alarm) return;
      this.restoreBow();
      // All of him is in one clip here, so his legs win over the hand that keeps a wheel up, until he stands.
      const own = moveOf(a),
        holds = !!own?.holds;
      const usual = holds && dt > 0 && moved / dt > 1 ? 'run' : clipOf(a, (name) => motion.has(name));
      if (changed) {
        const frames = motion.duration(usual) * HZ,
          down = usual === 'death' ? lies(a) : undefined;
        this.ahead = holds || (this.feels && own && a.warn > tick) ? this.onwards(stretches(a, tick, frames), frames) : down ? lying(a, down, frames) : [];
        // Whoever dies where he lies does not stand up for it.
        if (lay && a.anim === 'death') this.ahead = [{ from: lay * frames, to: frames, until: a.until }];
        this.stretch = undefined;
      }
      const next = this.goOn(this.deferred, tick);
      const part = usual === 'run' ? undefined : this.stretch;
      const calm = bearing && !riding && (usual === 'idle' ? bearing.clip : usual === 'run' ? bearing.gait : undefined);
      const clip = calm && motion.has(calm) ? calm : usual;
      const round = clip === 'turn_l' || clip === 'turn_r';
      const loop = (!!calm && !round) || clip === 'move' || clip === 'idle' || clip === 'run' || (!!own?.loops && clip === own.clip) || (this.ownPace && clip === greetingClip);
      const falls = this.ownPace && clip === 'death';
      const seconds = motion.duration(clip);
      if (part) {
        const { from, to } = part;
        if (next || clip !== this.shown)
          motion.play(clip, 0.09, 0, Math.max(0, to - from) / HZ / part.seconds, { from: Math.min(from, to) / HZ, to: Math.max(from, to) / HZ });
        motion.seek((from + (to - from) * Math.min(1, part.elapsed / part.seconds)) / HZ);
      } else {
        if (changed || turns || ((calm || holds) && clip !== this.shown)) motion.play(clip, calm ? 0.2 : 0.09, 0, loop ? 0 : falls ? 1 : seconds / (round ? ROUND.seconds : this.duration));
        motion.seek(loop ? this.elapsed % seconds : falls ? Math.min(this.elapsed, seconds) : seconds * (round ? bearing!.progress : progress + this.share(own)));
      }
      this.shown = clip;
      motion.update(this.deferred);
      if (clip === greetingClip && !hostile) this.salute(tick);
      if (this.sway) {
        model.updateWorldMatrix(true, true);
        this.sway.update(this.deferred);
      }
      this.deferred = 0;
    }
  }

  /** How much of his move he is seen ahead of it. */
  private share(move: ReturnType<typeof moveOf>) {
    return move && this.late ? this.late / move.total : 0;
  }

  /** One of the skills takes him along in this very picture. In a match he winds up for it before its first frame. */
  private carried({ anim, until }: Pose, tick: number) {
    const seal = anim === 'shift';
    if (!seal && !isWay(anim)) return false;
    const { from, to } = seal ? glide : ways[anim],
      frame = (seal ? seals[anim] : skills[anim]).total - (until - tick);
    return frame >= from && frame <= to + 1;
  }

  /** Shows what he does, and how he gets on meanwhile. */
  private move(figure: FigureMotion, a: Pose, tick: number, changed: boolean, jump: boolean, riding: boolean, goes?: boolean) {
    const { footwork } = this.cast;
    const { bearing } = this;
    const { deferred: dt, walked: { x, z } } = this;
    const moved = Math.hypot(x, z);
    // What he does with one hand while he goes on walking leaves his legs alone, however he is moved.
    const own = moveOf(a),
      apart = footwork || !!own?.holds;
    const clip = riding ? 'idle' : footwork ? figure.shown(own?.clip ?? a.anim) : (clipOf(a, (name) => figure.has(name)) as State);
    const dead = clip === 'death';
    if (changed) {
      const frames = figure.secondsOf(clip) * HZ;
      this.ahead = (apart || (this.feels && a.warn > tick)) && !riding ? this.onwards(stretches(a, tick, frames), frames) : [];
      this.stretch = undefined;
    }
    const calm = !bearing || riding ? undefined : clip === 'idle' ? bearing.clip : clip === 'run' ? bearing.gait : undefined;
    const round = calm === 'turn_l' || calm === 'turn_r';
    const again = this.goOn(dt, tick) || changed || (round && bearing!.begins);
    const { stretch } = this;
    const share = this.share(own);
    // The part of a clip counts in its own frames. Just before he hits he is up to a frame ahead of the end of his wind-up.
    const inPart = stretch && share ? (share * figure.secondsOf(clip) * HZ) / (stretch.to - stretch.from || 1) : 0,
      room = this.feels && a.warn > tick && this.ahead.length ? 1 : 0,
      seen = stretch && room ? (stretch.to - stretch.from) / (stretch.to - stretch.from + room) : 1;
    const duration = dead ? figure.secondsOf('death') : round ? ROUND.seconds : (stretch?.seconds ?? this.duration);
    const speed = jump || dt <= 0 || (riding && footwork) ? 0 : Math.min(1 / dt, 10 / Math.max(0.0001, moved));
    const facing = this.body.model.rotation.y;
    let progress = dead ? Math.min(1, this.elapsed / duration) : round ? bearing!.progress : stretch ? Math.min(1, (stretch.elapsed / stretch.seconds + inPart) * seen) : this.progress + share;
    // Whoever borrows a part of a clip goes through it at a pace of its own.
    const holds = this.cast.holds && !riding && !round && a.calling && !own?.part ? HELD[a.calling]?.[clip] : undefined;
    if (holds) {
      const whole = figure.secondsOf(clip) * HZ,
        [from, to] = stretch ? [stretch.from, stretch.to + room] : [0, whole];
      if (to > from) progress = (heldAt(holds, from + (to - from) * progress, whole) - from) / (to - from);
    }
    const roams = footwork && !riding && (clip === 'idle' || clip === 'run');
    figure.update(
      dt,
      {
        clip: roams ? (bearing?.clip ?? 'idle') : (calm ?? clip),
        legs: null,
        roams,
        goes: footwork ? (goes ?? (roams ? clip === 'run' : undefined)) : undefined,
        aloft: apart && own?.aloft,
        progress,
        duration,
        part: stretch && [stretch.from, stretch.to + room],
        steady: true,
        again,
        follows: this.follows,
        begins: this.ownPace && again && clip === greetingClip,
        vx: x * speed,
        vz: z * speed,
        gait: bearing?.gait ?? 'run',
        gaze: 0,
      },
      facing,
      jump ? 0 : moved,
      riding ? undefined : this.body.model.parent!.position,
    );
    return { clip, facing };
  }

  /** What his page has shown of a move is not shown again when the region announces it, but he keeps half of the wind-up for the time until it lands. */
  private onwards(parts: Stretch[], frames: number): Stretch[] {
    const { shownBy, stretch } = this,
      [first, ...rest] = parts;
    if (shownBy === undefined || !first) return parts;
    const at = stretch ? stretch.from + (stretch.to - stretch.from) * Math.min(1, stretch.elapsed / stretch.seconds) : shownBy * frames;
    return [{ ...first, from: Math.min((first.from + first.to) / 2, Math.max(first.from, at)) }, ...rest];
  }

  /** Goes through the parts of a clip one after the other. True when a new one begins. */
  private goOn(dt: number, tick: number) {
    const { ahead, stretch } = this;
    this.follows = false;
    if (stretch) stretch.elapsed = Math.max(stretch.elapsed + dt, stretch.seconds - this.behind - (stretch.until - tick) / HZ);
    // With the flag `feel` the hit is in the picture that is nearest to it, and what comes after it has begun with it.
    if (!ahead.length || (stretch && tick + (this.feels ? 0.5 : 0) < stretch.until)) return false;
    const next = ahead.shift()!;
    this.follows = this.feels && next.from === stretch?.to;
    const begun = this.follows ? stretch!.until : tick;
    this.stretch = { ...next, seconds: Math.max(1 / HZ, (next.until - begun) / HZ), elapsed: Math.max(0, tick - begun) / HZ };
    return true;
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
      ghosts?.dispose();
    }
    this.body.dispose();
  }
}
