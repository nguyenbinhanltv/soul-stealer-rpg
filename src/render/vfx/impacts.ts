/** What happens where something is struck: sparks and ink, crossed flashes, cracked ground, and the end of an enemy. */
import { Color } from 'three';
import { flags } from '../../flags';
import { BLADES, ENEMIES, isBoss } from '../../game/config';
import type { GameEvent } from '../../game/types';
import { cuts } from '../bladed';
import type { SceneSystem } from '../contracts';
import { FAMILY_COLORS, TIER_GLOW } from '../palette';
import { groundAt } from './ground';
import type { Kit } from './kit';
import { landerAt } from './lanterns';
import { isDeep } from './layered';
import { rand } from './math';
import { COLORS, INK } from './shading';
import type { ShardRecipe } from './shards';
import { layerAt } from './handprints';
import { slammerAt } from './slabs';
import type { SparkRecipe } from './sparks';

type Event<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

const SPARKS: SparkRecipe = { kind: 'spark', life: [0.12, 0.3], size: [0.05, 0.1], speed: [5, 13], spread: 0.42, lift: [0, 2.5], scatter: 0.08, drag: 5, gravity: 10, glow: 2.4, cover: 0.5 };
const NEEDLES: SparkRecipe = { ...SPARKS, life: [0.12, 0.24], speed: [9, 20], spread: 0.16, lift: [-0.5, 1], drag: 6, gravity: 3 };
const RADIAL: SparkRecipe = { ...SPARKS, speed: [6, 14], spread: 0.95, lift: [0.5, 3] };
const BLOTS: SparkRecipe = { kind: 'blot', life: [0.3, 0.55], size: [0.035, 0.075], speed: [2.5, 7], spread: 0.55, lift: [0.5, 2.5], scatter: 0.08, drag: 1.4, gravity: 13, glow: 1, cover: 0.9 };
const DROPS: SparkRecipe = { kind: 'drop', life: [0.4, 0.8], size: [0.03, 0.07], speed: [1.5, 4.5], spread: 0.6, lift: [2.5, 6], scatter: 0.3, drag: 0.5, gravity: 13, glow: 0.85, cover: 0.45 };
const DUST: SparkRecipe = { kind: 'puff', life: [0.45, 0.85], size: [0.35, 0.65], speed: [0.8, 2.4], spread: 0.9, lift: [0.2, 0.8], scatter: 0.25, drag: 3.2, gravity: -0.2, glow: 1, cover: 0.5 };
const SKIRT: SparkRecipe = { kind: 'puff', life: [0.4, 0.8], size: [0.42, 0.7], speed: [2.6, 4.4], spread: 0.12, lift: [0.1, 0.7], scatter: 0.1, drag: 3.4, gravity: -0.1, glow: 1, cover: 0.75 };
const WISPS: SparkRecipe = { kind: 'wisp', life: [0.7, 1.25], size: [0.26, 0.42], speed: [0.3, 1.1], spread: 0.9, lift: [0.7, 1.7], scatter: 0.28, drag: 1.4, gravity: -0.7, glow: 0.85, cover: 0.3 };
const EMBERS: SparkRecipe = { kind: 'mote', life: [0.5, 1.1], size: [0.03, 0.06], speed: [0.6, 2.6], spread: 1, lift: [0.8, 2.6], scatter: 0.3, drag: 1.8, gravity: -0.4, glow: 1.9, cover: 0.4 };
const SLIVERS: ShardRecipe = { life: [0.28, 0.55], size: [0.016, 0.034], stretch: [4, 8], speed: [4, 10], spread: 0.45, lift: [0.5, 3], scatter: 0.1, gravity: 14, tumble: false, glow: 0 };
const CHIPS: ShardRecipe = { life: [0.7, 1.3], size: [0.035, 0.1], stretch: [0.8, 1.5], speed: [1.6, 5], spread: 0.85, lift: [2.4, 6.2], scatter: 0.4, gravity: 16, tumble: true, glow: 0 };

const STONE = new Color('#6b7076');
const ICE = new Color('#a9c4d6');
const SLIVER = new Color('#10151d');
const DUST_COLOR = new Color('#c9c3b8');

export function createImpacts(kit: Kit): SceneSystem {
  const { ctx, clock, arcs, walls, marks, glints, sparks, shards, debris, blades } = kit;
  const { env, anchors } = ctx;
  let crushedAt = -1;

  /** Blood is ink here: what flies off is dark, and the light is the blade's. */
  const spill = (e: Event<'hit'>, amount: number) => {
    sparks.burst(BLOTS, 3 * amount, e.x, e.y, e.z, e.dirX, 0.25, e.dirZ, INK);
    shards.burst(SLIVERS, 3 * amount, e.x, e.y, e.z, e.dirX, 0.2, e.dirZ, SLIVER);
  };

  /** Sparks run along the edge that cut, which is across the blow, and a little with it. */
  const strike = (e: Event<'hit'>, recipe: SparkRecipe, count: number, color: Color) => {
    const way = Math.random() < 0.5 ? -1 : 1;
    sparks.burst(recipe, count, e.x, e.y, e.z, e.dirX * 0.45 - e.dirZ * 0.85 * way, 0.3, e.dirZ * 0.45 + e.dirX * 0.85 * way, color);
  };

  /** A stroke through the point struck. `along` lines it up with the blow; otherwise it crosses it. */
  const cut = (e: Event<'hit'>, half: number, width: number, along: boolean, power: number) => {
    const slope = rand(-0.5, 0.5);
    const dx = along ? e.dirX : -e.dirZ;
    const dz = along ? e.dirZ : e.dirX;
    const way = Math.random() < 0.5 && !along ? -1 : 1;
    const stroke = glints.add('cut', clock.now, 0.17, e.x - dx * half * way, e.y - slope * half, e.z - dz * half * way, width);
    stroke.to.set(e.x + dx * half * way, e.y + slope * half, e.z + dz * half * way);
    stroke.tint.copy(COLORS.soul);
    stroke.power = power;
    stroke.cover = 0.5;
    stroke.pull = 0.9;
  };

  /** Bare hands do not cut. What they strike rings, and gives off light and ink the way it is driven. */
  const blunt = (e: Event<'hit'>, amount: number) => {
    const ring = glints.add('ring', clock.now, 0.2, e.x, e.y, e.z, 0.42 + 0.2 * amount);
    ring.start = 0.3;
    ring.line = 0.08;
    ring.tint.copy(COLORS.slash);
    ring.power = 0.85;
    ring.cover = 0.4;
    ring.pull = 1;
    sparks.burst(SPARKS, 7 * amount, e.x, e.y, e.z, e.dirX, 0.25, e.dirZ, COLORS.slash);
    spill(e, amount);
  };

  const critical = (e: Event<'hit'>) => {
    const star = glints.add('star', clock.now, 0.24, e.x, e.y, e.z, 1.35);
    star.turn = rand(0.25, 0.75);
    star.tint.copy(COLORS.soul);
    star.power = 1.25;
    star.pull = 1.1;
    star.cover = 0.45;
    const ring = glints.add('ring', clock.now, 0.22, e.x, e.y, e.z, 0.85);
    ring.start = 0.35;
    ring.line = 0.07;
    ring.tint.copy(COLORS.soul);
    ring.power = 0.8;
    ring.pull = 1;
    sparks.burst(RADIAL, 7, e.x, e.y, e.z, 0, 0, 0, COLORS.slash);
  };

  const hit = (e: Event<'hit'>, armed: boolean) => {
    if (blades.striker) {
      // The rest is written in thrusts.ts.
      sparks.burst(NEEDLES, 6, e.x, e.y, e.z, e.dirX, 0.05, e.dirZ, FAMILY_COLORS.pierce);
      // No dragon bites through a shield, so there a marked blow keeps its star.
      if (e.crit && e.warded) critical(e);
      return spill(e, 0.6);
    }
    if (isDeep(kit, e)) return;
    switch (e.source) {
      case 'katana':
        if (!armed) {
          blunt(e, 0.8);
          break;
        }
        cut(e, 0.72, 0.085, false, 1);
        strike(e, SPARKS, 9, COLORS.slash);
        spill(e, 1);
        break;
      case 'rumble':
      case 'burst':
      case 'quake':
      case 'chain':
        // The shape of the blow is drawn by worldFists.ts, worldFistSkills.ts and worldStills.ts.
        blunt(e, 1);
        break;
      case 'star':
      case 'grand':
      case 'unseal':
        // Their shape is drawn by worldStills.ts and worldSealSkills.ts, and a beat of a circle by worldSeals.ts.
        blunt(e, 0.8);
        break;
      case 'circle':
        spill(e, 0.5);
        break;
      case 'slash':
        // Its stroke, and the feathers that come loose, are written in sweeps.ts.
        cut(e, 0.8, 0.055, false, 0.7);
        strike(e, SPARKS, 5, FAMILY_COLORS.slash);
        spill(e, 0.9);
        break;
      case 'crush':
        sparks.burst(SPARKS, 5, e.x, e.y, e.z, e.dirX, 0.5, e.dirZ, COLORS.soul);
        spill(e, 0.7);
        break;
      case 'crescent':
        cut(e, 1.35, 0.1, false, 1.2);
        strike(e, SPARKS, 9, COLORS.soul);
        sparks.burst(NEEDLES, 6, e.x, e.y, e.z, e.dirX, 0.1, e.dirZ, COLORS.soul);
        spill(e, 1);
        break;
      case 'guard':
        cut(e, 1.7, 0.1, false, 1.25);
        sparks.burst(NEEDLES, 7, e.x, e.y, e.z, e.dirX, 0.1, e.dirZ, COLORS.soul);
        spill(e, 1);
        break;
      case 'hurl':
      case 'issen':
      case 'halfmoon':
      case 'parry':
      case 'heaven':
      case 'myriad':
        // The collision, the cut, the lightning and the swords are seen to elsewhere.
        spill(e, 0.7);
        break;
      case 'peaks':
        strike(e, SPARKS, 6, FAMILY_COLORS.crush);
        spill(e, 1);
        break;
      case 'wheel':
      case 'moon':
        // Many a second, so each stays small.
        cut(e, 0.7, 0.055, true, 0.75);
        strike(e, SPARKS, 3, COLORS.soul);
        spill(e, 0.35);
        break;
      default:
        cut(e, 0.95, 0.07, e.source !== 'cleave', 0.9);
        strike(e, SPARKS, 6, COLORS.soul);
        spill(e, 0.7);
    }
    if (e.crit) critical(e);
  };

  /** When somebody last fell in a light of his own. */
  let lamp = -1;
  const kill = (e: Event<'kill'>) => {
    if (isBoss(e)) return;
    const size = Math.sqrt(ENEMIES[e.kind].radius / ENEMIES.husk.radius) * (e.trait ? 1.25 : 1);
    sparks.burst(DUST, 4, e.x, e.y * 0.6, e.z, 0, 0.2, 0, DUST_COLOR, size);
    sparks.burst(WISPS, 6, e.x, e.y, e.z, 0, 0.4, 0, COLORS.soul, size);
    sparks.burst(BLOTS, 6, e.x, e.y, e.z, 0, 0.3, 0, INK, size);
    sparks.burst(EMBERS, 4, e.x, e.y, e.z, 0, 0.3, 0, COLORS.soul, size);
    if (e.kind === 'brute') shards.burst(CHIPS, 9, e.x, e.y, e.z, 0, 0.3, 0, STONE);
    const ring = marks.add('ring', clock.now, 0.42, e.x, e.z, 1.25 * size);
    ring.from = 0.25;
    ring.line = 0.17;
    ring.tint.copy(COLORS.soul);
    ring.power = 0.55;
    ring.cover = 0.25;
    debris.burst(5, e.x, e.z, 0.6, 3.6);
    // One lamp is enough for all who fall in the same moment.
    if (e.trait && lamp !== clock.now) env.flash(e.x, e.y, e.z, COLORS.soul, 1.4, 0.35, 4.5);
    if (e.trait) lamp = clock.now;
  };

  /** The same particle all the way round a circle, each flying outwards. */
  const around = (recipe: SparkRecipe, count: number, x: number, y: number, z: number, radius: number, color: Color, scale: number) => {
    const start = rand(0, Math.PI * 2);
    for (let i = 0; i < count; i++) {
      const angle = start + ((i + rand(-0.35, 0.35)) / count) * Math.PI * 2;
      const dx = Math.sin(angle);
      const dz = Math.cos(angle);
      sparks.burst(recipe, 1, x + dx * radius, y, z + dz * radius, dx, 0, dz, color, scale);
    }
  };

  const splash = (x: number, z: number, radius: number, color: Color) => {
    const { now } = clock;
    const crown = walls.add('crown', now, 0.55, x, 0, z);
    crown.from = radius * 0.3;
    crown.to = radius * 0.72;
    crown.height = 0.7 + radius * 0.34;
    crown.lean = 0.55;
    crown.tint.copy(COLORS.slash).lerp(color, 0.2);
    crown.power = 0.7;
    crown.cover = 0.45;
    const ripple = marks.add('ring', now, 0.8, x, z, radius * 1.5);
    ripple.from = radius * 0.4;
    ripple.line = 0.2;
    ripple.tint.copy(COLORS.slash);
    ripple.power = 0.22;
    ripple.cover = 0.12;
  };

  /**
   * The ground gives way: stone cracks and throws dust and chips, the open pond leaps up in a crown. With `written` the crown,
   * the ring and the cracks are strokes of the brush, see sweeps.ts, and only what flies about is left to do here.
   */
  const quake = (x: number, z: number, radius: number, color: Color, glow: number, amount: number, written = false, dark = false) => {
    const { now } = clock;
    const ground = groundAt(x, z, env.biome, env.uniforms.uWaterLevel.value > 0);
    if (!written) {
      const wave = marks.add('ring', now, 0.4, x, z, radius * 1.12);
      wave.from = 0.3;
      wave.line = 0.26;
      wave.tint.copy(color);
      wave.power = 0.75;
      if (ground === 'water') splash(x, z, radius, color);
      else {
        const crack = marks.add('crack', now, 1.7, x, z, radius);
        crack.line = 0.035 + radius * 0.009;
        crack.tint.copy(color);
        crack.power = glow;
        crack.cover = 0.85;
      }
    }
    const heavy = dark && kit.deep?.heavy?.ready;
    if (ground !== 'water' && !heavy) {
      around(SKIRT, 9 + 3 * amount, x, 0.25, z, radius * 0.42, DUST_COLOR, 0.7 + radius * 0.16);
      shards.burst(CHIPS, 12 * amount, x, 0.1, z, 0, 0.5, 0, ground === 'ice' ? ICE : STONE);
    }
    if (ground === 'water' || !heavy) sparks.burst(DROPS, (ground === 'water' ? 20 : 9) * amount, x, 0.1, z, 0, 0.6, 0, COLORS.slash);
    if (!dark) sparks.burst(EMBERS, 7 * amount, x, 0.2, z, 0, 0.4, 0, color);
    debris.burst(9 * amount, x, z, radius * 0.6, 4.6);
  };

  const landed = ({ archetype, bladeId, radius, x, y, z }: Event<'bladeImpact'>) => {
    const tint = FAMILY_COLORS[archetype];
    if (archetype === 'crush') {
      crushedAt = clock.now;
      const glow = 1.2 + TIER_GLOW[blades.find(bladeId)?.tier ?? 1] * 0.16;
      quake(x, z, (radius || BLADES.crush.impactRadius) * 0.95, tint, glow, 1, true);
      env.flash(x, 0.9, z, tint, 1.3, 0.35, 5);
    } else if (archetype === 'pierce') sparks.burst(NEEDLES, 5, x, y, z, 0, 1, 0, tint, 0.6);
    else sparks.burst(RADIAL, 5, x, y, z, 0, 0.3, 0, tint, 0.8);
  };

  const cleave = (e: Event<'recallCleave'>) => {
    const { now } = clock;
    for (let i = 0; i < 2; i++) {
      const arc = arcs.add(now, 0.17, 0.3);
      arc.born += i * 0.03;
      arc.follow = anchors.root;
      arc.lift = 0.95 + i * 0.3;
      arc.facing = sweepStart(e);
      arc.from = i ? Math.PI * 2 : 0;
      arc.to = i ? 0 : Math.PI * 2;
      arc.roll = i ? -0.13 : 0.09;
      arc.reach = e.radius * (i ? 0.72 : 1);
      arc.width = e.radius * (i ? 0.13 : 0.24);
      arc.thick = 0.12;
      arc.power = i ? 0.7 : 1.15;
      arc.tint.copy(COLORS.soul);
    }
    const ring = marks.add('ring', now, 0.45, e.x, e.z, e.radius);
    ring.from = 0.7;
    ring.line = 0.22;
    ring.tint.copy(COLORS.soul);
    ring.power = 0.7;
    sparks.burst(DROPS, 14, e.x, 0.1, e.z, 0, 0.25, 0, COLORS.slash, 1.1);
    sparks.burst(RADIAL, 12, e.x, 1, e.z, 0, 0, 0, COLORS.soul, 1.1);
    debris.burst(14, e.x, e.z, 1.6, 5.4);
    env.flash(e.x, 1.2, e.z, COLORS.soul, 1.3, 0.4, 6.5);
  };
  const sweepStart = (e: Event<'recallCleave'>) => (e.x * 3.1 + e.z * 1.7) % (Math.PI * 2);

  /** The simulation reports a landing crush blade as ground impact too; `landed` has already seen to that one. */
  const strikeGround = (e: Event<'groundImpact'>, armed: boolean, pounded: boolean) => {
    if (!e.hostile && crushedAt === clock.now) return;
    // In layers a fist and a drum give hardly any light of their own.
    const dark = !!kit.deep && !e.hostile && !armed;
    // The cracks of Địa Chấn have a shape of their own, and stay.
    quake(e.x, e.z, e.radius, e.hostile ? COLORS.hostile : COLORS.soul, 1.4, Math.min(2, 0.7 + e.radius * 0.22), (!e.hostile && !armed) || pounded, dark);
    env.flash(e.x, 0.8, e.z, e.hostile ? COLORS.hostile : COLORS.soul, dark ? 0.6 : 1.6, 0.4, 3 + e.radius);
  };

  return {
    name: 'vfx.impacts',
    onEvent(event: GameEvent, sim) {
      switch (event.type) {
        case 'hit':
          return hit(event, cuts(sim));
        case 'kill':
          return kill(event);
        case 'bladeImpact':
          return landed(event);
        case 'recallCleave':
          return cleave(event);
        case 'groundImpact':
          // What the fists of a brute leave is raised in slabs.ts, what a lantern prints in lanterns.ts, and the hands of a giant in handprints.ts.
          return strikeGround(event, cuts(sim), flags.savage && event.hostile && groundAt(event.x, event.z, env.biome, env.uniforms.uWaterLevel.value > 0) !== 'water' && !!(slammerAt(event, sim) ?? landerAt(event, sim) ?? layerAt(event, sim)));
        default:
      }
    },
    update() {},
    dispose() {},
  };
}
