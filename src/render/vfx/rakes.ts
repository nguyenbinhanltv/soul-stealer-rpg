/**
 * The arm with which Vạn Cốt goes round like the hand of a clock. His forearm lies on the ground as a brush does: one broad stroke
 * grows with it, a dry one nearer to him, and a line of bone under the tips of his fingers, over the red that warned, for where the arm has been there is nothing left to fear. It
 * follows the arm itself and not a time of its own, so an arm that a sword stops leaves half a stroke, and where it ends ink flies on.
 * What his fingers tear open is in scars.ts.
 */
import { Color } from 'three';
import { GIANT } from '../../game/config';
import type { GiantState, SimState } from '../../game/types';
import type { FrameInfo, SceneSystem } from '../contracts';
import { createHand, type Line } from './crafts/lines';
import { groundAt } from './ground';
import type { Kit } from './kit';
import { lerp, rand } from './math';
import { whose } from './pool';
import { COLORS } from './shading';
import type { ShardRecipe } from './shards';
import type { SparkRecipe } from './sparks';
import { STROKE } from './strokes';

const { home: HOME, sweep: SWEEP } = GIANT;
/** Metres from where the arm turns to the middle of a stroke, half its width, and seconds until it has worn away. */
const PALM = { at: 9.3, half: 1.75, dries: 1.25 };
const WRIST = { at: 6.3, half: 0.75, dries: 0.95 };
/** What the tips of his fingers draw at its outer rim. */
const TIPS = { at: 11.1, half: 0.16, dries: 0.6 };
/** A stroke is laid out for a longer way than the arm has, so that there is still ink in the brush where it lifts off. */
const LONGER = 1.35;
/** Radians between two sheaves of ink that fly before the arm, and where along it they leave. */
const SHEAVES = { every: 0.17, from: 6.4, to: 11 };
/** Clouds and chips a second. */
const RATES = { clouds: 10, chips: 24 };

const BANK: SparkRecipe = { kind: 'puff', life: [0.6, 1.15], size: [0.8, 1.6], speed: [4, 9], spread: 0.18, lift: [0.1, 0.8], scatter: 0.35, drag: 2.4, gravity: -0.05, glow: 0.9, cover: 0.4 };
const CHIPS: ShardRecipe = { life: [0.5, 1], size: [0.05, 0.16], stretch: [0.8, 1.6], speed: [5, 12], spread: 0.3, lift: [1.6, 4.4], scatter: 0.3, gravity: 15, tumble: true, glow: 0 };
const DUST_COLOR = new Color('#b9b2a6');
const STONE = new Color('#6b7076');
const BONE = new Color('#cfc4a4');
const BONE_LIGHT = new Color(0.86, 0.79, 0.62);

/** Whether his arm goes round just now. */
export const rakes = ({ enemies, giant }: Readonly<SimState>): boolean =>
  !!giant && enemies.some(({ anim, attack, id }) => id === giant.enemyId && anim === 'attack' && attack === 'sweep');

export function createRakes(kit: Kit): SceneSystem {
  const { clock, ctx, shards, sparks, stamps } = kit;
  const { env } = ctx;
  const hand = createHand(kit, 8);
  /** The strokes that still grow, and the heading at which they began. */
  let growing: Line[] = [];
  let from = 0;
  /** Share of his way that the arm has behind it. */
  let gone = 0;
  let sheaf = 0;
  let clouds = 0;
  let chips = 0;

  const isWet = (x: number, z: number) => groundAt(x, z, env.biome) !== 'stone';

  /** Ink that leaves the brush ahead of it: it stands up like the crest of a wave. */
  const throwInk = (heading: number, way: number, away: number, size: number, delay = 0) => {
    const turn = heading + (way * Math.PI) / 2;
    const stamp = stamps.add('spray', clock.now + delay, rand(0.34, 0.5), HOME.x + Math.sin(heading) * away, rand(0.15, 0.4), SWEEP.z + Math.cos(heading) * away, size);
    stamp.faces = false;
    stamp.print.root = 0.03;
    stamp.print.hand = way;
    stamp.print.way.set(Math.sin(turn), rand(0.25, 0.6), Math.cos(turn)).normalize();
    stamp.print.tint.copy(COLORS.hostile);
    stamp.drift.set(Math.sin(turn) * 5, 0.6, Math.cos(turn) * 5);
    stamp.drag = 3;
    stamp.starts = 0.35;
    stamp.grows = 0.12;
    stamp.wears = 0.35;
    stamp.seams = 1;
    stamp.cools = 5;
    stamp.near = 0.35;
  };

  const begin = ({ bearing }: Readonly<GiantState>) => {
    from = sheaf = Math.sign(bearing) * SWEEP.halfAngle;
    gone = 0;
    const stroke = (style: number, { at, dries, half }: typeof PALM, look: Partial<Line>) =>
      hand.write(style, HOME.x, SWEEP.z, half, SWEEP.time, SWEEP.time + dries, { radius: at, from, to: from * (1 - 2 * LONGER), gone: 0, ...look });
    growing = [
      stroke(STROKE.sweep, PALM, { strength: 0.2, cools: 9 }),
      stroke(STROKE.hairs, WRIST, { strength: 0.15, cools: 9 }),
      stroke(STROKE.line, TIPS, { tint: BONE_LIGHT, strength: 1.3, cools: 0.8 }),
    ];
  };

  /** As far as the arm has come. */
  const drive = (heading: number, way: number, dt: number) => {
    gone = Math.min(1, Math.max(gone, (from - heading) / (2 * from)));
    for (const line of growing) line.gone = gone / LONGER;
    const ahead = heading + (way * Math.PI) / 2;
    const [dx, dz] = [Math.sin(ahead), Math.cos(ahead)];
    for (; (heading - sheaf) * way >= SHEAVES.every; sheaf += SHEAVES.every * way) throwInk(sheaf, way, rand(SHEAVES.from, SHEAVES.to), rand(1.7, 2.9));
    clouds += RATES.clouds * dt;
    for (; clouds >= 1; clouds--) {
      const away = lerp(4, SWEEP.reach, Math.sqrt(Math.random()));
      const [x, z] = [HOME.x + Math.sin(heading) * away, SWEEP.z + Math.cos(heading) * away];
      if (!isWet(x, z)) sparks.burst(BANK, 1, x, rand(0.15, 0.6), z, dx, 0.08, dz, DUST_COLOR);
    }
    chips += RATES.chips * dt;
    for (; chips >= 1; chips--) {
      const away = rand(PALM.at, SWEEP.reach - 0.3);
      const [x, z] = [HOME.x + Math.sin(heading) * away, SWEEP.z + Math.cos(heading) * away];
      if (!isWet(x, z)) shards.burst(CHIPS, 1, x, 0.1, z, dx, 0.2, dz, STONE);
    }
  };

  /** It is round, or something has stopped it: what it drove before it goes on. */
  const end = (heading: number, way: number, stopped: boolean) => {
    const ahead = heading + (way * Math.PI) / 2;
    for (let i = 0; i < 4; i++) throwInk(heading + way * 0.05 * i, way, lerp(SHEAVES.from, SHEAVES.to, i / 3), rand(2.2, 3.3), 0.02 * i);
    const [x, z] = [HOME.x + Math.sin(heading) * PALM.at, SWEEP.z + Math.cos(heading) * PALM.at];
    if (stopped) shards.burst(CHIPS, 14, x, 0.7, z, Math.sin(ahead), 0.5, Math.cos(ahead), BONE);
    growing.length = 0;
  };

  return {
    name: 'vfx.rakes',
    onEvent(event, { giant }) {
      if (event.type === 'runStart') growing.length = 0;
      else if (event.type === 'enemyAttack' && event.attack === 'sweep' && giant && event.enemyId === giant.enemyId) begin(giant);
    },
    update({ foeAlpha, foeDt }: FrameInfo, sim) {
      const { giant } = sim;
      if (growing.length > 0) {
        whose.own = false;
        const way = -Math.sign(from) || 1;
        if (giant && rakes(sim)) drive(lerp(giant.pbearing, giant.bearing, foeAlpha), way, foeDt);
        else end(lerp(from, -from, gone), way, gone < 0.9);
        whose.own = true;
      }
      // Beneath the warning of his next blow, or it would hide it.
      const warns = sim.enemies.some(({ anim, id }) => id === giant?.enemyId && anim === 'windup');
      hand.draw(warns ? kit.strokes : kit.spent);
    },
    dispose() {
      growing.length = 0;
    },
  };
}
