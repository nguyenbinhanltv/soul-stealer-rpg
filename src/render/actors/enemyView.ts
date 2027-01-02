/** One enemy on screen. The simulation says what it does; this finds the clip, the glow and the way to die that go with it. */
import { Color, MathUtils, Vector3, type AnimationClip, type MeshStandardMaterial, type Object3D } from 'three';
import { ELITE, ENEMIES, LAST, TOSS } from '../../game/config';
import type { AttackId, BiomeId, EnemyAnim, EnemyKind, EnemyState } from '../../game/types';
import type { FrameInfo, RenderContext } from '../contracts';
import { SOUL_COLOR, TRAIT_COLORS } from '../palette';
import type { Cut } from '../severed';
import { Body, Shape } from './body';
import { withoutRestTracks } from './clips';
import { drawnAge } from './clock';
import { Flinch } from './flinch';
import { Gullet } from './gullet';
import { Halves } from './halves';
import { Motion } from './motion';
import { strideOf } from './stride';
import { Surfacing } from './surfacing';
import { dampAngle } from './turns';
import { dressed, kindle } from './hides';
import { flags } from '../../flags';
import { RIM, type Rims } from './weld';
import { familyOf, woundable, Wounds, type Fabric } from './wounds';

const RIMS: Rims = { default: 0.85, M_Stone: 0.7, M_Steel: 0.55, M_Glow: 0 };
/** Paper takes a little more of it than anything else, by which holes know where they may be. */
const PAPER = 0.88;

/** Everyone but the ronin's reflection, which has a body like his, and the dragon, the giant and the gate, which have no clips: see rival.ts, dragon.ts, giant.ts and gate.ts. */
export type CrowdKind = Exclude<EnemyKind, 'rival' | 'dragon' | 'giant' | 'fox' | 'gate'>;

const WINDUPS: Partial<Record<AttackId, string>> = {
  claw: 'claw_windup',
  bolt: 'bolt_windup',
  rush: 'rush_windup',
  tongue: 'tongue_windup',
  pounce: 'pounce_windup',
  croak: 'croak_windup',
  spin: 'spin_windup',
  grasp: 'grasp_windup',
  slam: 'slam_windup',
  cleave: 'cleave_windup',
  leap: 'leap_windup',
  barrage: 'barrage_windup',
  summon: 'summon_windup',
  art: 'art_windup',
  roar: 'roar_windup',
};

/** Seconds in which each state takes over from whatever was on screen. Falling back into standing takes as long as the recovery lasts. */
const FADE: Record<EnemyAnim, number> = {
  spawn: 0,
  idle: 0.2,
  move: 0.2,
  windup: 0.1,
  attack: 0.04,
  recover: 0,
  hurt: 0.04,
  stagger: 0.07,
  slip: 0.2,
  death: 0.06,
};

interface Character {
  /** Strength of the glow at rest and at the end of a windup, and of the heat on the silhouette that comes with it. */
  glow: number;
  alarm: number;
  heat: number;
  /** How much of its body grows pale before a blow where it is dark. Stone must stay dark, or it turns to clay; paper is light already. */
  kindles: number;
  /** White-out of a fresh blow. The larger the body, the less it takes to be seen. */
  flash: number;
  /** Point in the death animation at which the body starts to burn away. */
  burnsFrom: number;
}

const CHARACTERS: Record<CrowdKind, Character> = {
  husk: { glow: 2.4, alarm: 7, heat: 1.2, kindles: 1, flash: 0.3, burnsFrom: 0.2 },
  wisp: { glow: 2.2, alarm: 6, heat: 1, kindles: 0.5, flash: 0.3, burnsFrom: 0.15 },
  kasa: { glow: 1.9, alarm: 5, heat: 1.1, kindles: 0.7, flash: 0.28, burnsFrom: 0.3 },
  toad: { glow: 1.9, alarm: 3.2, heat: 0.9, kindles: 1, flash: 0.24, burnsFrom: 0.5 },
  spider: { glow: 1.7, alarm: 4.5, heat: 0.9, kindles: 1, flash: 0.24, burnsFrom: 0.45 },
  mada: { glow: 2.6, alarm: 6, heat: 0.7, kindles: 0.8, flash: 0.26, burnsFrom: 0.35 },
  brute: { glow: 2.2, alarm: 6.5, heat: 0.9, kindles: 0, flash: 0.2, burnsFrom: 0.35 },
  warden: { glow: 2.6, alarm: 6.5, heat: 0.5, kindles: 0.25, flash: 0.1, burnsFrom: 0.5 },
};

/** What of each can be wounded. */
const FABRICS: Record<CrowdKind, Fabric> = {
  husk: { height: 1.55, rim: 0.85 },
  wisp: { height: 1.56, rim: PAPER, lit: true },
  kasa: { height: 1.72, rim: PAPER },
  toad: { height: 1.3, rim: 0.85 },
  spider: { height: 1.3, rim: 0.7 },
  mada: { height: 1.35, rim: 0.85 },
  brute: { height: 2.5, rim: 0.7 },
  warden: { height: 4.2, rim: 0.7 },
};

const TURN = 14;
/** How light the floor is in each season beside that of summer: moss and brown leaves swallow light, snow gives it back. */
const FLOOR: Record<BiomeId, number> = { spring: 0.75, summer: 1, autumn: 0.65, winter: 1.3 };
/** Light of the floor at which foes light up in full before a blow, and at which not at all: spring, autumn, rain and eclipse, and a day on summer stone or on snow. */
const GLOOM = { full: 2.35, none: 2.5 };
/** What the red moon leaves of that light: it is as strong as another, but so red that stone looks darker under it. */
const REDDENED = 0.85;
/** The same for the light that lets them turn to bone instead of straw: rain at its brightest, and a clear day in autumn. */
const DAY = { from: 1.6, full: 2.2 };
/** Share of its height that is under water in a hole of the ice. */
const WADES = 0.27;
/** How far a body leans the way it flies, in radians at full speed, and how fast it gives in and comes up again. */
const LEAN = { most: 0.55, at: 6, gives: 26, rises: 9 };
/** Seconds in which a hop, and the gulp after a leap or a catch, take over from what came before. */
const HOPS = 0.05;
const GULPS = 0.07;
/** Brightness of the burning edge. */
export const EDGE = 3.2;
/** White light on the silhouette of whoever is struck, which leaves the shape of the body readable. */
export const FLASH_RIM = 1.2;
/** With the flag `shine`, how much is left of the white on the body itself: as little as in the open world. What was struck, and by what, is to be seen. */
const PALES = 1 / 6;
/** Heat that is always there on the silhouette of an elite. */
const ELITE_AURA = 0.75;
/** The same on whoever stands behind the shield of an aegis. */
const WARD_AURA = 0.5;
/** Point in the death at which two halves start to burn away. */
const HALVES_BURN = 0.5;
/** A lord whose strength is spent: seconds into his stagger at which he is down on one knee, and between which he breathes; seconds that a breath takes. */
const KNEELING = { down: 0.4, deep: 0.84, breath: 3.2 };
/** Seconds into his death at which he is on his knees, from where one goes on who is there already, and how softly. */
const SINKS = { from: 0.86, fade: 0.3 };
/** Height of the cut through one who kneels, against that through one who stands. */
const KNEELS = 0.72;
/** Share of a shade that is always smouldering. */
const TATTERED = 0.16;

/** The body of a kind, which others may borrow. */
export const shapeOf = (ctx: Pick<RenderContext, 'assets'>, kind: CrowdKind) => new Shape(ctx.assets, kind, dressed(kind, familyOf(kind) === 'pierce' ? { ...RIMS, M_Cloth: PAPER } : RIMS));

/** What all enemies of one kind share. */
export class Species {
  readonly shape: Shape;
  readonly clips: AnimationClip[];
  /** Metres covered by one cycle of the gait. */
  readonly stride: number;
  /** Bodies cut in two, for those who fall by the edge of a blade. When none is left, the next one dies whole. */
  readonly halves: Halves[];
  private readonly cuts: readonly Halves[];
  /** The wounds of a body that has been cut stay as they are. */
  private readonly scars = new Map<Halves, Vector3>();

  /** `cut` is the number of those who can fall in two at the same time. */
  constructor(
    ctx: RenderContext,
    readonly kind: CrowdKind,
    cut: number,
    shape = shapeOf(ctx, kind),
  ) {
    const { assets } = ctx;
    this.shape = shape;
    const { model } = this.shape.bones();
    const source = assets.clips(kind);
    this.clips = withoutRestTracks(source, model);
    const move = source.find((clip) => clip.name === 'move');
    const feet = ['foot_L', 'foot_R'].map((name) => model.getObjectByName(name)).filter((foot) => foot !== undefined);
    // Those without feet glide, and move once through their clip at full speed.
    this.stride = move ? (feet.length > 0 && strideOf(model, move, feet)) || ENEMIES[kind].speed * move.duration : 1;
    this.cuts = Array.from({ length: cut }, () => {
      const scars = { value: new Vector3() };
      const halves = new Halves(ctx, this.shape, (material) => this.finish(material, scars));
      this.scars.set(halves, scars.value);
      return halves;
    });
    this.halves = [...this.cuts];
  }

  /** Adds to the material of a body the wounds it can bear. */
  finish(material: MeshStandardMaterial, wounds: Wounds['controls']): MeshStandardMaterial {
    const family = familyOf(this.kind);
    return family ? woundable(material, family, FABRICS[this.kind], RIM, wounds) : material;
  }

  /** Two halves for a body with these wounds, if there are any left. */
  cut(wounds: Wounds): Halves | null {
    const halves = this.halves.pop() ?? null;
    if (halves) this.scars.get(halves)!.copy(wounds.controls.value);
    return halves;
  }

  dispose(): void {
    for (const halves of this.cuts) halves.dispose();
    this.shape.dispose();
  }
}

/** What is left of the fire in a lord who kneels: a little less with every breath. */
export const gutter = (kneels: number, time: number) => (0.14 + 0.5 * Math.min(1, kneels / LAST.waits)) * (0.8 + 0.2 * Math.sin(time * 3.9) + 0.12 * Math.sin(time * 17));

export class EnemyView {
  /** The enemy shown, or 0 while this body waits for one. */
  id = 0;
  /** Used by the pool to notice enemies that have gone. */
  seen = 0;
  readonly model: Object3D;
  private readonly body: Body;
  private readonly motion: Motion;
  private readonly character: Character;
  private readonly ember = new Color();
  private readonly shield = new Color();
  private clip = '';
  private animTime = 0;
  private gait = 0;
  private deferred = 0;
  private age = 0;
  private facing = 0;
  private alarm = 0;
  private ward = 0;
  /** How far it is lit by what it is about to do. */
  private kindled = 0;
  /** It has gone down on its knees, and will not get up any more. */
  private kneels = false;
  /** Metres it stands in the water. */
  private depth = 0;
  private leanX = 0;
  private leanZ = 0;
  private readonly flinch = new Flinch();
  private readonly wounds = new Wounds();
  /** What is left of it after a cut. */
  private halves: Halves | null = null;
  /** Only toads have one. */
  private readonly gullet: Gullet | null;
  /** Only water ghosts come up from below. */
  private readonly surfacing: Surfacing | null;
  /** From the soles to the crown, as the model has it. */
  private readonly tall: number;

  constructor(
    private readonly ctx: RenderContext,
    readonly species: Species,
  ) {
    const { kind } = species;
    this.body = new Body(ctx, species.shape, (material) => species.finish(material, this.wounds.controls));
    this.model = this.body.model;
    this.model.rotation.order = 'YXZ';
    this.character = CHARACTERS[kind];
    this.motion = new Motion(this.model, [species.clips]);
    this.gullet = kind === 'toad' ? new Gullet(this.model) : null;
    this.surfacing = flags.savage && kind === 'mada' ? new Surfacing(this.model) : null;
    this.tall = this.body.mesh.geometry.boundingBox!.max.y;
  }

  /** Becomes the body of an enemy that has just risen. */
  take(enemy: EnemyState): void {
    this.deferred = 0;
    this.id = enemy.id;
    this.clip = '';
    this.animTime = 0;
    // Spreads a crowd over the loops, so no two move in step.
    this.age = ((enemy.id * 0.618) % 1) * 10;
    this.gait = (enemy.id * 0.382) % 1;
    this.facing = enemy.facing;
    this.alarm = this.ward = this.kindled = 0;
    this.kneels = false;
    this.leanX = this.leanZ = this.depth = 0;
    this.flinch.reset();
    this.wounds.reset((enemy.id * 0.618) % 1);
    this.gullet?.reset();
    this.surfacing?.reset();
    this.model.position.set(enemy.x, enemy.y, enemy.z);
    this.model.scale.setScalar(enemy.trait ? ELITE.size : 1);
  }

  /** Falls in two from now on, if it can. */
  sever(cut: Cut, height: number): void {
    if (this.halves) return;
    this.halves = this.species.cut(this.wounds);
    this.halves?.replace(this.body, cut, this.facing, (height * (this.kneels ? KNEELS : 1)) / this.model.scale.y);
  }

  /** Falls in two before anybody looks, so that the first who really does so comes without a hitch. */
  rehearse(): void {
    this.halves = this.species.cut(this.wounds);
    this.halves?.show(this.body);
    this.body.mesh.visible = true;
  }

  /** Its enemy has gone. */
  leave(): void {
    this.id = 0;
    if (!this.halves) return;
    this.halves.release();
    this.species.halves.push(this.halves);
    this.halves = null;
  }

  /** `ember` is the colour its glow has while it lives, and `wades` whether it stands in the water. */
  show(enemy: EnemyState, frame: FrameInfo, ember: Color, wades: boolean, cadence = 0): void {
    const { model, motion } = this;
    const { foeAlpha: alpha, foeDt: dt } = frame;
    const x = MathUtils.lerp(enemy.px, enemy.x, alpha);
    const y = MathUtils.lerp(enemy.py, enemy.y, alpha);
    const z = MathUtils.lerp(enemy.pz, enemy.z, alpha);
    const moved = Math.hypot(x - model.position.x, z - model.position.z);
    this.age += dt;
    this.gait = (this.gait + moved / (this.species.stride * model.scale.x)) % 1;
    // Two halves know no more of what the whole was about to do.
    const { halves } = this;
    if (!halves) this.facing = dampAngle(this.facing, enemy.facing, TURN, dt);
    // Whoever has been sealed in stays as deep as the ice has caught it.
    if (enemy.iced === 0) this.depth = MathUtils.damp(this.depth, wades ? enemy.height * WADES : 0, wades ? 11 : 5, dt);
    model.position.set(x, y - this.depth, z);
    model.rotation.y = this.facing;
    this.tumble(enemy, alpha);
    this.lean(enemy, dt);

    const progress = enemy.animDuration > 0 ? Math.min(1, drawnAge(enemy.animTime, alpha) / enemy.animDuration) : 0;
    if (!halves) {
      this.deferred += dt;
      if (!cadence || this.clip !== enemy.anim || this.deferred + 1e-6 >= cadence) {
        this.animate(enemy, progress);
        this.surfacing?.before();
        motion.update(this.deferred);
        this.surfacing?.after(enemy, progress, this.deferred);
        this.deferred = 0;
      }
      this.gullet?.update(enemy, dt, alpha);
    }

    this.glow(enemy, progress, dt, frame.time, ember);
    // Blows fall at the pace of the ronin, whatever the enemies' own.
    this.flash(enemy, frame.simDt);
    this.wounds.update(enemy, frame.simDt, enemy.anim === 'death' ? progress : 0);
    this.burn(enemy, progress);
    if (halves) {
      halves.fall(progress * enemy.animDuration);
      halves.follow(MathUtils.smoothstep(progress, HALVES_BURN, 1));
    }
  }

  /** World position of a bone, as of the last frame. */
  locate(bone: string, out: Vector3): Vector3 {
    return this.body.part(bone).getWorldPosition(out);
  }

  dispose(): void {
    this.leave();
    this.body.dispose();
  }

  /** Thrown into the air, it goes once head over heels about its middle. */
  private tumble({ thrown, height }: EnemyState, alpha: number): void {
    const { position, rotation } = this.model;
    const share = thrown > 0 && !this.halves ? Math.min(1, drawnAge(thrown, alpha) / TOSS.lasts) : 0;
    rotation.x = -2 * Math.PI * MathUtils.lerp(share, MathUtils.smootherstep(share, 0, 1), 0.4);
    if (share === 0) return;
    const middle = height * 0.5;
    const ahead = -Math.sin(rotation.x) * middle;
    position.x += Math.sin(this.facing) * ahead;
    position.z += Math.cos(this.facing) * ahead;
    position.y += middle * (1 - Math.cos(rotation.x));
  }

  /** Sent flying, it hangs back in the air, head first. */
  private lean({ pushX, pushZ, surge }: EnemyState, dt: number): void {
    const flies = surge !== null && !this.halves;
    const amount = flies ? LEAN.most / Math.max(LEAN.at, Math.hypot(pushX, pushZ)) : 0;
    const share = 1 - Math.exp(-(flies ? LEAN.gives : LEAN.rises) * dt);
    this.leanX += (pushX * amount - this.leanX) * share;
    this.leanZ += (pushZ * amount - this.leanZ) * share;
    const sin = Math.sin(this.facing);
    const cos = Math.cos(this.facing);
    const { rotation } = this.model;
    rotation.x += this.leanX * sin + this.leanZ * cos;
    rotation.z = this.leanZ * sin - this.leanX * cos;
  }

  private animate(enemy: EnemyState, progress: number): void {
    const { motion } = this;
    const { anim, attack } = enemy;
    this.kneels ||= enemy.kneels > 0;
    let clip: string = anim;
    if (anim === 'windup' && attack) clip = WINDUPS[attack] ?? clip;
    else if (anim === 'attack' && attack) clip = attack;
    if (enemy.encore && attack === 'cleave') clip = clip.replace('cleave', 'cleave_back');
    // Most have nothing to recover from; the warden shrugs off light hits and roars without warning.
    if (!motion.has(clip)) clip = 'idle';

    // Most walk for as long as they like. A hop is an action of its own.
    const hops = clip === 'move' && enemy.animDuration > 0;
    const loops = clip === 'idle' || (clip === 'move' && !hops);
    if (clip !== this.clip || (!loops && enemy.animTime < this.animTime)) {
      const fade = anim === 'recover' && loops ? enemy.animDuration * 0.9 : hops ? HOPS : anim === 'recover' && this.gullet ? GULPS : this.kneels && anim === 'death' ? SINKS.fade : FADE[anim];
      motion.play(clip, fade);
    }
    this.clip = clip;
    this.animTime = enemy.animTime;
    const duration = motion.duration(clip);
    if (this.kneels && !loops) motion.seek(anim === 'death' ? MathUtils.lerp(SINKS.from, duration, progress) : this.kneel(enemy.animTime));
    else motion.seek(clip === 'idle' ? this.age % duration : clip === 'move' && !hops ? this.gait * duration : progress * duration);
  }

  /** Goes down as it does when it staggers, and stays there, breathing hard. */
  private kneel(time: number): number {
    const { down, deep, breath } = KNEELING;
    return time < down ? time : MathUtils.lerp(down, deep, 0.5 - 0.5 * Math.cos(((time - down) / breath) * 2 * Math.PI));
  }

  /** Breathes slowly at rest and swells while a blow is on its way. */
  private glow({ anim, trait, wardedBy, kneels }: EnemyState, progress: number, dt: number, time: number, ember: Color): void {
    const { character } = this;
    const wanted = anim === 'windup' ? progress * progress : anim === 'attack' ? 1 - 0.6 * progress : 0;
    this.alarm += (wanted - this.alarm) * (1 - Math.exp((wanted > this.alarm ? -22 : -6) * dt));
    if (flags.savage) {
      // At once, so that one sees who it will be, and out as soon as the blow has fallen.
      const lit = anim === 'windup' ? MathUtils.smoothstep(progress, 0, 0.35) : anim === 'attack' ? 1 - MathUtils.smoothstep(progress, 0.35, 0.8) : 0;
      this.kindled += (lit - this.kindled) * (1 - Math.exp(-16 * dt));
      // A dark body on pale stone is the clearest there is: there the pale one lost every vote, and on brown floors it won nearly all.
      const { biome, omen, palette } = this.ctx.env;
      const light = palette.keyIntensity * FLOOR[biome];
      // What comes up from below has the red of its own circle behind it, not the stone.
      const gloom = this.surfacing ? 1 : 1 - MathUtils.smoothstep(light * (omen === 'blood' ? REDDENED : 1), GLOOM.full, GLOOM.none);
      kindle(this.body.mesh.material, this.kindled * character.kindles * gloom, this.tall, MathUtils.smoothstep(light, DAY.from, DAY.full));
    }
    this.ward += ((wardedBy ? 1 : 0) - this.ward) * (1 - Math.exp(-9 * dt));
    // What is about to burst beats like a heart.
    const breath = trait === 'volatile' ? 0.75 + 0.65 * Math.sin(time * 7 + this.id) ** 3 : 0.8 + 0.3 * Math.sin(time * 2.2 + this.id);
    let strength = MathUtils.lerp(character.glow * breath, character.alarm, this.alarm);
    // An elite shows the colour of its trait until it goes over to the attack.
    this.ember.copy(ember);
    if (trait) this.ember.lerp(TRAIT_COLORS[trait], 1 - this.alarm);
    if (this.gullet) {
      // With souls inside it shines like one, except in anger. Halfway between the two colours lies white, so it changes over fast.
      const { fill } = this.gullet;
      this.ember.lerp(SOUL_COLOR, Math.min(1, 12 * fill) * Math.max(0, 1 - 4 * this.alarm));
      strength *= 1 + 0.7 * fill * (1 - this.alarm);
    }
    if (kneels > 0) strength *= gutter(kneels, time);
    else if (anim === 'stagger') strength *= 0.45 + 0.25 * Math.sin(time * 31);
    if (anim === 'death') {
      // The fire goes out of it and the soul comes free.
      this.ember.lerp(SOUL_COLOR, MathUtils.smoothstep(progress, 0, 0.35));
      strength *= 1.4 - progress;
    }
    this.body.setGlow(this.ember, strength);
    this.body.setAura(this.ember, (trait ? ELITE_AURA * breath : 0) + character.heat * this.alarm);
    this.body.fx.aura.value.add(this.shield.copy(TRAIT_COLORS.aegis).multiplyScalar(WARD_AURA * this.ward));
  }

  /** Lights up under a blow. Comes after the glow, whose aura it adds to. */
  private flash(enemy: EnemyState, dt: number): void {
    const { fx } = this.body;
    const strength = this.flinch.update(enemy.flash, dt);
    fx.flash.value = (flags.shine ? PALES : 1) * this.character.flash * strength;
    fx.aura.value.addScalar(FLASH_RIM * strength);
  }

  /** Burns away in death, and a shade also when it turns to smoke and back. */
  private burn({ anim, trait }: EnemyState, progress: number): void {
    const { burnsFrom } = this.character;
    const { fx } = this.body;
    const whole = trait === 'shade' ? TATTERED : 0;
    let gone = whole;
    if (anim === 'death') gone = MathUtils.mapLinear(Math.max(progress, burnsFrom), burnsFrom, 1, whole, 1);
    else if (anim === 'slip') gone = MathUtils.lerp(1, whole, Math.abs(progress - 0.5) * 2);
    fx.edge.value.copy(trait === 'shade' && anim !== 'death' ? TRAIT_COLORS.shade : SOUL_COLOR).multiplyScalar(EDGE);
    fx.dissolve.value = gone;
    this.body.mesh.castShadow = gone < 0.55;
  }
}
