/** Vạn Cốt in the open world. His poses are those of the Tower: which hand it is, where it goes and how the arm turns
 * follow from the blows the server tells, and from nothing else. */
import { Color, Group, Vector3 } from 'three';
import type { EnemyState, GiantState } from '../../game/types';
import { front, type LordView, type Stroke } from '../../world/lords';
import { HZ } from '../../world/protocol';
import { court, rooted } from '../../world/runs';
import { offset, type Point } from '../../world/shore';
import { Shape } from '../actors/body';
import { createGiant, GIANT_RIMS } from '../actors/bosses';
import { boneHands } from '../actors/knuckles';
import { whose } from '../vfx/pool';
import { COLORS, INK } from '../vfx/shading';
import type { ShardRecipe } from '../vfx/shards';
import type { SparkRecipe } from '../vfx/sparks';
import { Ribs } from './ribs';
import { borrowed, drawn, eased, foe, place, Struck, type Look, type Show, type Staging } from './show';

const DUST: SparkRecipe = {
  ...{ kind: 'puff', life: [0.4, 0.85], size: [0.35, 0.75], speed: [1, 3.4], spread: 0.6, lift: [0.3, 1.5], scatter: 0.3 },
  ...{ drag: 3, gravity: -0.15, glow: 1, cover: 0.5 },
};
const GUST: SparkRecipe = { ...DUST, life: [0.35, 0.7], speed: [4, 9], spread: 0.25, lift: [0.2, 1.4], drag: 3.6 };
const EMBERS: SparkRecipe = {
  ...{ kind: 'mote', life: [0.3, 0.75], size: [0.035, 0.085], speed: [0.1, 0.4], spread: 0.6, lift: [0.7, 1.8], scatter: 0.1 },
  ...{ drag: 0.8, gravity: -1.4, glow: 2.6, cover: 0.5 },
};
const CHIPS: ShardRecipe = {
  ...{ life: [0.6, 1.2], size: [0.035, 0.11], stretch: [0.8, 1.6], speed: [1.4, 5], spread: 0.8, lift: [2.4, 6.4], scatter: 0.4 },
  ...{ gravity: 16, tumble: true, glow: 0 },
};
const dust = new Color('#c9c3b8'),
  stone = new Color('#6b7076'),
  bone = new Color('#cfc4a4');
/** Where the model of the Tower counts from, seen from the middle of this court. */
const shift = rooted.home.z - court.z + 11.4;
const laid = new Set(['palm', 'dig', 'sweep', 'clap', 'gnaw']);

export class GiantShow implements Show {
  private readonly stage = new Group();
  private readonly shape;
  private readonly system;
  private readonly ribs;
  private readonly marks = {
    ...{ present: false, mouth: new Vector3(), brow: new Vector3(), heart: new Vector3() },
    ...{ palms: [new Vector3(), new Vector3()], hands: boneHands(), splashes: [] as { x: number; z: number; size: number }[] },
  };
  private readonly body: EnemyState = foe('giant', 1);
  private readonly hand: GiantState = {
    ...{ enemyId: 1, part: 'breast', side: 1, x: 0, z: 0, along: 0 },
    ...{ bearing: 0, pbearing: 0, cage: null },
  };
  private readonly struck = new Struck();
  private from = -1;
  private motion = '';
  /** The blow that he is about, which is gone from the frames as soon as it has struck. */
  private blow?: Stroke;
  private rage = 0;
  constructor(private readonly staging: Staging) {
    const { assets, stage, ctx } = staging;
    this.stage.position.z = shift;
    stage.add(this.stage);
    this.shape = new Shape(assets, 'giant', GIANT_RIMS);
    this.system = createGiant(borrowed({ ...staging, stage: this.stage }, { giant: this.marks } as never), this.shape);
    this.ribs = new Ribs(stage, assets, ctx.env);
  }
  draw(look: Look) {
    const { view, lords, strokes, tick, dt } = look,
      [lord] = lords;
    if (!lord) return;
    const { body, hand } = this,
      { motion, act, since, until } = view,
      fresh = since !== this.from;
    this.from = since;
    if (fresh) this.aim(view, strokes, lord);
    this.turn(view, tick);
    place(body, lord.x - court.x, 0, lord.z - court.z - shift, 0);
    hand.part = motion !== 'recover' && motion !== 'attack' ? 'breast' : act === 'gnaw' || (act === 'art' && motion === 'recover') ? 'head' : laid.has(act) ? 'hand' : 'breast';
    Object.assign(body, {
      attack: motion === 'roar' ? 'roar' : act || null,
      animTime: Math.max(0, tick - since) / HZ,
      animDuration: Math.max(1, until - since) / HZ,
      flash: this.struck.by(lord.hp, dt),
    });
    const state = {
      enemies: [body],
      giant: hand,
      player: { x: look.self.x - court.x, z: look.self.z - court.z - shift },
      boss: { phase: view.roused ? 2 : 1 },
    } as never;
    // Whoever comes in while a hand lies there already has not seen where it came down.
    if (fresh && this.motion === '' && (motion === 'attack' || motion === 'recover')) {
      body.anim = 'windup';
      drawn(this.system, state, { ...look, dt: 0 });
    }
    body.anim = motion === 'move' ? 'idle' : motion === 'roar' ? 'attack' : motion;
    drawn(this.system, state, look);
    this.motion = motion;
    whose.own = false;
    if (fresh) this.lands(view, lord);
    this.stir(view, tick, dt);
    this.ribs.draw(strokes, tick, (x, z, own) => this.breaks(x, z, 0.7 + own * 0.4));
    whose.own = true;
  }
  /** Which hand, and where it goes, as soon as he has raised it. */
  private aim({ motion, act }: LordView, strokes: readonly Stroke[], lord: Point) {
    const { hand } = this;
    if (motion === 'windup') this.blow = strokes.at(-1);
    else if (motion === 'move' || motion === 'roar') this.blow = undefined;
    const { blow } = this,
      at = !blow ? lord : blow.shape === 'lane' ? offset(blow, blow.face, blow.reach / 2) : blow;
    if (act === 'art' || motion === 'recover') return;
    hand.x = at.x - court.x;
    hand.z = at.z - court.z - shift;
    if (motion !== 'windup' && this.motion !== '') return;
    if (blow?.run) {
      // It goes over and comes back with the same hand.
      if (this.motion !== 'attack') hand.side = blow.run === 'left' ? -1 : 1;
    } else if (this.motion === 'attack' || Math.abs(hand.x) < 1.4) hand.side = hand.side === 1 ? -1 : 1;
    else hand.side = hand.x > 0 ? 1 : -1;
    if (blow?.shape === 'lane') hand.along = blow.face;
  }
  /** The arm that goes round is where the front of its blow is. */
  private turn({ act }: LordView, tick: number) {
    const { blow, hand } = this;
    if (act !== 'sweep' || !blow?.run) return;
    const at = front(blow, Math.min(blow.ends, Math.max(blow.lands, tick)));
    hand.bearing = hand.pbearing = at?.face ?? 0;
  }
  private breaks(x: number, z: number, size: number) {
    const { kit } = this.staging;
    kit.sparks.burst(DUST, kit.plain ? 2 : Math.round(4 * size), x, 0.2, z, 0, 0.4, 0, dust, size);
    if (!kit.plain) kit.splinters.burst(CHIPS, Math.round(5 * size), x, 0.1, z, 0, 0.6, 0, stone);
  }
  private ring(x: number, z: number, from: number, to: number, life: number, power: number) {
    const { marks, now } = this.staging.kit,
      ring = marks.add('ring', now, life, x, z, to);
    Object.assign(ring, { from, line: 0.16, power, cover: 0.22 });
    ring.tint.copy(dust);
  }
  /** What the ground says to it. */
  private lands({ motion, act }: LordView, lord: Point) {
    const { kit } = this.staging,
      { blow } = this;
    if (motion === 'spawn' || motion === 'roar') {
      const { x, z } = rooted.home;
      this.ring(x, z, 2, 11, 1, 0.6);
      for (let i = 0; i < (kit.plain ? 5 : 12); i++) this.breaks(x + Math.random() * 12 - 6, z + 1 + Math.random() * 4, 0.6 + Math.random() * 0.7);
    }
    if (motion !== 'attack' || act === 'sweep' || !blow) return;
    if (act === 'art') return this.ring(rooted.home.x, rooted.home.z + 4, 1, 12, 0.9, 0.6);
    const { x, z } = blow.shape === 'lane' ? offset(blow, blow.face, blow.reach / 2) : lord.z < rooted.home.z + 0.1 ? blow : lord;
    this.ring(x, z, 0.5, 3.6, 0.5, 0.8);
    if (act === 'clap')
      for (const way of [1, -1]) {
        const along = { x: Math.sin(blow.face) * way, z: Math.cos(blow.face) * way };
        kit.sparks.burst(GUST, kit.plain ? 5 : 14, x, 0.8, z, along.z, 0.1, -along.x, dust, 1.2);
      }
    else kit.sparks.burst(act === 'dig' ? DUST : GUST, kit.plain ? 7 : 18, x, 0.25, z, 0, 0.1, 0, dust, 1.3);
    if (!kit.plain) kit.splinters.burst(CHIPS, 14, x, 0.2, z, 0, 0.7, 0, act === 'dig' ? stone : bone);
  }
  /** What goes on for as long as he does it. */
  private stir({ motion, act, since, until, roused }: LordView, tick: number, dt: number) {
    const { kit } = this.staging,
      { blow, marks } = this,
      part = Math.min(1, Math.max(0, (tick - since) / (until - since)));
    for (const { x, z, size } of marks.splashes.slice(0, kit.plain ? 2 : 5)) this.breaks(x + court.x, z + court.z + shift, size);
    if (act === 'dig' && motion === 'windup' && blow) {
      // The ground opens under whoever it is meant for.
      const wide = blow.reach * (0.3 + 0.55 * part);
      kit.marks.glow(blow.x, blow.z, wide * 1.5, INK, 1, 0.85 * eased(0, 0.4, part));
      if (Math.random() < 14 * dt) this.breaks(blow.x + (Math.random() - 0.5) * wide, blow.z + (Math.random() - 0.5) * wide, 0.4);
    }
    if (act === 'sweep' && motion === 'attack' && blow) {
      const at = front(blow, tick);
      for (let n = Math.random() + dt * (kit.plain ? 40 : 110); at && n >= 1; n--) {
        const way = blow.run === 'left' ? 1 : -1,
          { x, z } = offset(blow, at.face, 2.5 + 8.6 * Math.sqrt(Math.random()));
        kit.sparks.burst(GUST, 1, x, 0.2 + Math.random() * 0.7, z, Math.cos(at.face) * way, 0.15, -Math.sin(at.face) * way, dust, 0.9);
      }
    }
    if (!marks.present || kit.plain) return;
    this.rage += dt * (roused ? 22 : motion === 'windup' ? 9 : 2);
    for (; this.rage >= 1; this.rage--) {
      const { x, y, z } = Math.random() < 0.68 ? marks.brow : marks.heart;
      kit.sparks.burst(EMBERS, 1, x + Math.random() * 0.7 - 0.35, y, z, 0, 0.4, 0, COLORS.hostile, roused ? 1.15 : 0.9);
    }
  }
  dispose() {
    this.system.dispose();
    this.ribs.dispose();
    this.stage.removeFromParent();
  }
}
