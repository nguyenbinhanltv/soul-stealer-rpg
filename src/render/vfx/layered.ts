/**
 * With a lens in the context, which the app gives with the flag `tower_layers`: his own three blows and Q, E, R and F are drawn in layers in
 * the Tower as well. It is done by those who do it in the open world, worldBlows.ts and worldDepths.ts. All that stands here is what they
 * draw with, and who tells them of it in their own words.
 *
 * They have pieces of their own. So nothing changes for the blades that fly for him nor for whatever his enemies do, however alike the
 * pieces are, and no blow of his can take the last place of a trace of theirs.
 */
import { CALLINGS } from '../../game/callings';
import type { Blow } from '../../game/callings/calling';
import { MYRIAD, THRUST, TICK } from '../../game/config';
import type { DamageSource, GameEvent, SimState } from '../../game/types';
import { stages } from '../../world/crafts/sword';
import type { Effect } from '../../world/protocol';
import { distance, offset, toward, type Point } from '../../world/shore';
import { cuts } from '../bladed';
import type { RenderContext, SceneSystem } from '../contracts';
import { WorldBlows, type Told as Swing } from '../worldBlows';
import { WorldDepths } from '../worldDepths';
import { frames, Glare, LOOKS, type Kit as Pieces } from '../worldLayers';
import type { Shine } from '../worldShine';
import type { Field } from '../worldSword';
import { Arcs } from './arcs';
import type { Strip } from './cuts';
import { Depth } from './depth';
import { Glints } from './glints';
import { groundAt } from './ground';
import { createCarved, type Carved } from './array';
import { createHeavy, type Heavy } from './heavy';
import type { Kit } from './kit';
import { Marks } from './marks';
import { Seals } from './seals';
import { COLORS, ORDER } from './shading';
import { bundle } from './threads';
import { Walls } from './walls';

type Event<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

/** A blow in the words of the open world. `drawn`: straight out of the scabbard. */
type Told = Swing & { drawn?: true };

/** What he strikes with his own hands. Everything else that is his flies. */
const HANDS: ReadonlySet<DamageSource> = new Set<DamageSource>(['katana', 'thrust', 'issen', 'wheel', 'myriad', 'rush', 'burst', 'quake', 'chain', 'grand', 'unseal', 'circle']);
/** Seconds before a blow lands in which it is told of: ink and dust set off ahead of it. */
const AHEAD = 4.5 * TICK;
/** So many of those whom one blow strikes are marked at all, the nearest first. A floor has many more foes than a camp. */
const MOST = 5;
/** Of the blades that he lets go all at once so many arrive in layers in that many seconds. The others strike as they always do. */
const VOLLEY = { most: 3, within: 0.25 } as const;

/** All of it is drawn before any warning, in the same order among itself, and after what lies on the ground. */
const BENEATH = ORDER.telegraph - 0.3;

/** Whether what somebody feels of a blow is drawn here. Behind a shield he feels too little for that. */
export const isDeep = ({ deep }: Pick<Kit, 'deep'>, e: Event<'hit'>) => !!deep && !e.warded && HANDS.has(e.source);

export interface Deep extends Strip {
  readonly depth: Depth;
  readonly arcs: Arcs;
  readonly glints: Glints;
  /** They lie beneath every warning, unlike the other marks of the Tower. */
  readonly marks: Marks;
  readonly walls: Walls;
  readonly seals: Seals;
  /** What a fist moves, if it is to have weight. */
  readonly heavy?: Heavy;
  /** What an array master cuts into the ground. */
  readonly carved?: Carved;
}
export function createDeep(ctx: RenderContext, { clock, debris, sparks, uniforms }: Pick<Kit, 'clock' | 'debris' | 'sparks' | 'uniforms'>): Deep {
  const depth = new Depth();
  depth.on = true;
  const { children } = ctx.scene;
  const before = children.length;
  const deep = {
    ...{ clock, debris, depth, sparks },
    arcs: new Arcs(ctx, uniforms, false, depth),
    glints: new Glints(ctx, uniforms, true, depth),
    marks: new Marks(ctx, uniforms, ORDER.seal),
    walls: new Walls(ctx, uniforms, depth),
    seals: new Seals(ctx, uniforms, depth),
    heavy: createHeavy(ctx, uniforms),
    carved: createCarved(ctx, uniforms),
  };
  const wet = (x: number, z: number) => groundAt(x, z, ctx.env.biome, ctx.env.uniforms.uWaterLevel.value > 0) === 'water';
  for (const piece of [deep.heavy, deep.carved]) if (piece) piece.wet = wet;
  // Ink covers what is behind it, and so many foes warn him at once here that some of that would always be a warning.
  for (const mesh of children.slice(before)) if (mesh.renderOrder > BENEATH) mesh.renderOrder = BENEATH + mesh.renderOrder / 100;
  return deep;
}

/** By the names that the open world has for them. */
export function piecesOf({ clock, ctx, shards, sparks, stamps }: Kit, { arcs, carved, depth, glints, heavy, marks, seals, walls }: Deep): Pieces & { readonly depth: Depth } {
  return {
    ...{ arcs, carved, depth, heavy, marks, sparks, stamps, walls, faces: seals, lights: glints, splinters: shards },
    get now() {
      return clock.now;
    },
    get plain() {
      return ctx.quality.level === 'low';
    },
  };
}
/** What somebody's great skills do to the picture. */
export const bendsOf = ({ lens }: Pick<RenderContext, 'lens'>): Pick<Field, 'hush' | 'gives'> =>
  lens ? { hush: (deep) => lens.hush(deep), gives: (kind, at, to, strength, back) => lens.gives(kind, at, to, strength, back) } : {};

/** One calling of the Tower, and those who draw what it does in layers. */
export class Layered {
  readonly blows: WorldBlows;
  readonly depths: WorldDepths;
  /** What his calling has of light, see worldShine.ts. */
  readonly shine?: Shine;
  /** The blow that is on its way, until it is told of. */
  private slash?: Event<'slash'> & { lands: number; blow: Blow };
  private contact = -1;
  /** What strikes whoever is hit now, by its source. */
  private readonly by = new Map<DamageSource, Told>();
  /** They are reported before the blow that they come from, so they wait until everything of a frame has been told. */
  private readonly hits: Event<'hit'>[] = [];

  /** `meets`: how far a blow really goes that ends on the first one in its way. `Lit`: with the flag `shine`, brought along by the code of a
   * calling, so that nobody else has to fetch it. */
  constructor(
    private readonly kit: Kit,
    private readonly pieces: Pieces,
    light: { readonly flash: number },
    field: Field,
    private readonly meets = (_sim: Readonly<SimState>, _at: Point, _facing: number, blow: Blow) => blow.range,
    Lit?: typeof Shine,
  ) {
    const { ctx } = kit;
    const glare = new Glare();
    const shine = (this.shine = Lit && new Lit(pieces, light, ctx, { field }, glare));
    this.blows = new WorldBlows(pieces, light, ctx, { field, shine }, glare);
    this.depths = new WorldDepths(pieces, light, ctx, { field, shine }, glare);
  }

  /** Every event goes through here first. */
  hear(e: GameEvent, sim: Readonly<SimState>): void {
    if (e.type === 'slash') {
      const { blows, drawn, forms } = CALLINGS[sim.calling];
      const blow = e.drawn && drawn ? drawn : e.combo === 2 && forms ? forms[e.form] : blows[e.combo];
      this.slash = { ...e, blow, lands: e.duration * blow.lands };
    } else if (e.type === 'hit') {
      if (isDeep(this.kit, e)) this.hits.push(e);
    } else if (e.type === 'runStart') {
      this.slash = undefined;
      this.contact = sim.contact.tick;
      this.hits.length = 0;
      this.by.clear();
      this.blows.clear();
      this.depths.clear();
      this.shine?.clear();
      this.kit.ctx.lens?.clear();
    }
  }
  /** A skill has come so far. Whoever is hit by this source from now on is hit by it. */
  tell(e: Effect, source?: DamageSource): void {
    this.depths.tell(e, this.pieces.now);
    if (source) this.by.set(source, e);
  }
  /** Nobody is hit by this any more, but by what goes on for a while. */
  ends(source: DamageSource): void {
    this.by.delete(source);
  }

  /** The blow that is about to land, a few frames ahead of it, or with that very frame if it came too soon. Once for each. */
  due(sim: Readonly<SimState>): Told | undefined {
    const { contact, player, calling } = sim;
    const { slash } = this;
    const landed = contact.tick !== this.contact;
    this.contact = contact.tick;
    let told: Told | undefined;
    if (slash) {
      // After a long frame it may be the one before that has landed, and he is in the next already.
      const met = landed && (player.action !== 'slash' || contact.tick > sim.tick - player.actionTime / TICK);
      const lands = met ? 0 : Math.max(0, slash.lands - player.actionTime);
      if (met || (player.action === 'slash' && lands <= AHEAD)) {
        this.slash = undefined;
        const { root } = this.kit.ctx.anchors;
        const at = met ? contact : { x: root.x + player.vx * lands, z: root.z + player.vz * lands };
        const { combo, drawn, form } = slash;
        const facing = met ? contact.facing : slash.facing;
        told = {
          ...{ type: 'swing', x: at.x, z: at.z, to: offset(at, facing, this.meets(sim, at, facing, slash.blow)), amount: combo + 1, by: calling === 'sword' ? undefined : calling, lands },
          ...(combo === 2 && (form === 'thrust' ? { form: 'narrow' } : form === 'whirl' ? { form: 'wide' } : form === 'rise' ? { rises: true } : {})),
          ...(drawn && { drawn: true }),
        };
        this.by.set('katana', told);
      }
    }
    const cut = this.by.get('katana');
    if (landed && cut) this.by.set('katana', { ...cut, x: contact.x, z: contact.z, to: offset(contact, contact.facing, distance(cut, cut.to!)) });
    return told;
  }

  /** After everything of this frame has been told. */
  land(): void {
    const { by, hits, kit, pieces } = this;
    const { now } = pieces;
    this.shine?.draw(now);
    if (!hits.length) return;
    const { root } = kit.ctx.anchors;
    const struck = new Map<Told | undefined, number>();
    hits.sort((a, b) => distance(a, root) - distance(b, root));
    for (const hit of hits) {
      const cut = by.get(hit.source);
      const nth = struck.get(cut) ?? 0;
      struck.set(cut, nth + 1);
      if (nth >= MOST) continue;
      if (!cut) this.depths.grazes(hit, now);
      else if (cut.type === 'swing') this.blows.lands(hit, cut, nth, now);
      else this.depths.lands(hit, cut, nth, now);
      if (hit.crit && nth < 3) this.opens(hit, cut);
    }
    hits.length = 0;
  }
  /** He was open there. */
  private opens({ x, y, z }: Event<'hit'>, cut: Told | undefined): void {
    const { lights, now } = this.pieces;
    const { glareScale } = this.kit.ctx.env;
    if (this.shine && cut?.by === 'fist') return this.shine.opened({ x, z }, now);
    if (!glareScale) return;
    const look = LOOKS[cut?.by ?? 'sword'];
    const fist = cut?.by === 'fist';
    const open = lights.add(fist ? 'bloom' : 'star', now, frames(fist ? 22 : 13), x, y, z, fist ? 1.5 : 1.15);
    open.tint.copy(look.light);
    Object.assign(open, { turn: 0.35, power: (fist ? 1 : 1.2) * glareScale, cover: fist ? 1 : 0.35, heat: fist ? 1.3 : 0, pull: fist ? 0 : 1.1 });
  }
}

/** What the swordsman does himself. His cuts and skills keep the main shape that slashes.ts, lunge.ts, issen.ts, wheel.ts and myriad.ts
 * give them. */
export function createSwordLayers(kit: Kit, deep: Deep): SceneSystem {
  const { ctx } = kit;
  const { anchors, env } = ctx;
  const light = {
    get flash() {
      return env.glareScale;
    },
  };
  const layered = new Layered(kit, piecesOf(kit, deep), light, {
    where: () => anchors.root,
    face: () => undefined,
    hands: () => [anchors.bladeBase, anchors.handL],
    tip: () => anchors.bladeTip,
    foes: () => [],
    pair: () => [],
    systems: () => [],
    // How it feels is the business of engine/feel.ts.
    shaken: () => {},
    ...bendsOf(ctx),
  });
  const { issen, myriad, thrust, wheel } = stages;
  /** Where he set off for Nhất Thiểm. */
  let from: Point = { x: 0, z: 0 };
  /** The wheel goes where he goes. */
  let turns: Effect | undefined;
  let hangs = false;
  /** When the last few blades of a volley arrived. */
  let arrived: number[] = [];
  const arrives = ({ source, x, z, dirX, dirZ, warded }: Event<'hit'>, { volley }: Readonly<SimState>) => {
    if (warded || (source !== 'slash' && source !== 'pierce' && source !== 'crush') || (volley.phase !== 'flying' && volley.phase !== 'recalling')) return;
    const { now } = kit.clock;
    arrived = arrived.filter((at) => now - at < VOLLEY.within);
    if (arrived.push(now) <= VOLLEY.most) layered.depths.arrives({ type: 'cast', family: source, x: x - dirX, z: z - dirZ, to: { x, z } }, now);
  };

  const act = (skill: string, stage: number, { x, z }: Point, to: Point, source?: DamageSource): Effect => {
    const e: Effect = { type: 'act', skill, amount: stage, x, z, to };
    layered.tell(e, source);
    return e;
  };
  const skill = (e: GameEvent) => {
    switch (e.type) {
      case 'thrust':
      case 'thrustLeave':
        act('thrust', e.type === 'thrust' ? thrust.begins : thrust.leaves, e, { x: e.x + e.dirX * THRUST.length, z: e.z + e.dirZ * THRUST.length }, 'thrust');
        break;
      case 'thrustArrive':
        act('thrust', thrust.arrives, { x: e.fromX, z: e.fromZ }, e, 'thrust');
        break;
      case 'issen':
        from = { x: e.x, z: e.z };
        act('issen', issen.begins, e, { x: e.toX, z: e.toZ });
        break;
      case 'issenLand':
        act('issen', issen.opens, from, { x: e.x, z: e.z }, 'issen');
        break;
      case 'wheelForm':
        turns = act('wheel', wheel.begins, e, e);
        break;
      case 'wheelRelease':
        turns = undefined;
        act('wheel', wheel.flies, e, e);
        break;
      case 'myriad':
        hangs = false;
        layered.ends('myriad');
        act('myriad', myriad.begins, e, e);
        break;
      case 'myriadGather':
        act('myriad', myriad.gathers, anchors.root, e);
        break;
      case 'myriadFall':
        act('myriad', myriad.falls, e, { x: e.x, z: e.z }, 'myriad');
        break;
      default:
    }
  };

  return {
    name: 'vfx.layers',
    onEvent(event, sim) {
      if (!cuts(sim)) return;
      layered.hear(event, sim);
      if (event.type === 'hit') arrives(event, sim);
      else skill(event);
    },
    update(_frame, sim) {
      if (!cuts(sim)) return;
      const { now } = kit.clock;
      const told = layered.due(sim);
      // The one he draws and the one from below have nothing but the threads of their own arcs, see slashes.ts.
      if (told && !told.drawn && !told.rises) layered.blows.swing(told, now);
      if (told?.rises)
        for (const side of [-0.3, 0, 0.3]) {
          const face = toward(told, told.to!);
          const foot = offset(offset(told, face, 1.4), face + Math.PI / 2, side);
          bundle(deep.glints, foot, 0, foot, 3.1 - 2 * Math.abs(side), 0.2, 0.42, COLORS.soul, 0.9, 0.5, now + told.lands!);
        }
      if (turns) Object.assign(turns, { x: sim.wheel.x, z: sim.wheel.z });
      if (!hangs && sim.myriad.active && sim.myriad.time >= MYRIAD.settles) {
        hangs = true;
        act('myriad', myriad.hangs, anchors.root, sim.myriad);
      }
      layered.land();
    },
    dispose() {},
  };
}
