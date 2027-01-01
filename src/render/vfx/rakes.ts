/**
 * The arm with which Vạn Cốt goes round like the hand of a clock. His forearm lies on the ground as a brush does: one broad stroke
 * grows with it, a dry one nearer to him, ink and dust are driven before it, and where it ends all of that flies on. It follows the
 * arm itself and not a time of its own, so an arm that a sword stops leaves half a stroke. What his fingers tear open is in scars.ts.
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
import { COLORS, INK } from './shading';
import type { ShardRecipe } from './shards';
import type { SparkRecipe } from './sparks';
import { STROKE } from './strokes';

const { home: HOME, sweep: SWEEP } = GIANT;
/** Metres from where the arm turns to the middle of a stroke, half its width, and seconds until it has worn away. */
const PALM = { at: 9.5, half: 1.55, dries: 1.25 };
const WRIST = { at: 6.3, half: 0.75, dries: 0.95 };
/** Radians between two sheaves of ink that fly before the arm, and where along it they leave. */
const SHEAVES = { every: 0.17, from: 6.4, to: 11 };
/** A stroke is laid out for a longer way than the arm has, so that there is still ink in the brush where it lifts off. */
const LONGER = 1.35;
/** Clouds, chips and drops of ink a second. */
const RATES = { clouds: 55, chips: 80, drops: 190 };

const BANK: SparkRecipe = { kind: 'puff', life: [0.6, 1.15], size: [0.8, 1.6], speed: [4, 9], spread: 0.18, lift: [0.1, 0.8], scatter: 0.35, drag: 2.4, gravity: -0.05, glow: 0.9, cover: 0.4 };
/** Ink lies under the field that warns, but what flies is seen before it. */
const DROPS: SparkRecipe = { kind: 'blot', life: [0.35, 0.75], size: [0.05, 0.17], speed: [6, 15], spread: 0.25, lift: [1, 4.5], scatter: 0.4, drag: 1, gravity: 12, glow: 1, cover: 0.95 };
const CHIPS: ShardRecipe = { life: [0.5, 1], size: [0.05, 0.16], stretch: [0.8, 1.6], speed: [5, 12], spread: 0.3, lift: [1.6, 4.4], scatter: 0.3, gravity: 15, tumble: true, glow: 0 };
const DUST_COLOR = new Color('#b9b2a6');
const STONE = new Color('#6b7076');
const BONE = new Color('#cfc4a4');

/** Whether his arm goes round just now. */
export const rakes = ({ enemies, giant }: Readonly<SimState>): boolean =>
  !!giant && enemies.some(({ anim, attack, id }) => id === giant.enemyId && anim === 'attack' && attack === 'sweep');

export function createRakes(kit: Kit): SceneSystem {
  const { clock, ctx, shards, sparks, stamps } = kit;
  const { env } = ctx;
  const hand = createHand(kit);
  /** The strokes that still grow, and the heading at which they began. */
  let growing: Line[] = [];
  let from = 0;
  /** Share of his way that the arm has behind it. */
  let gone = 0;
  let sheaf = 0;
  let clouds = 0;
  let chips = 0;
  let drops = 0;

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
    const stroke = (style: number, { at, dries, half }: typeof PALM, strength: number) =>
      hand.write(style, HOME.x, SWEEP.z, half, SWEEP.time, SWEEP.time + dries, { radius: at, from, to: from * (1 - 2 * LONGER), gone: 0, strength, cools: 3.5 });
    growing = [stroke(STROKE.sweep, PALM, 0.55), stroke(STROKE.hairs, WRIST, 0.3)];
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
      const away = rand(PALM.at - 0.6, SWEEP.reach - 0.3);
      const [x, z] = [HOME.x + Math.sin(heading) * away, SWEEP.z + Math.cos(heading) * away];
      if (!isWet(x, z)) shards.burst(CHIPS, 1, x, 0.1, z, dx, 0.2, dz, STONE);
    }
    drops += RATES.drops * dt;
    for (; drops >= 1; drops--) {
      const away = rand(SHEAVES.from, SWEEP.reach);
      sparks.burst(DROPS, 1, HOME.x + Math.sin(heading) * away, rand(0.1, 0.5), SWEEP.z + Math.cos(heading) * away, dx, 0.15, dz, INK);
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
      hand.draw();
    },
    dispose() {
      growing.length = 0;
    },
  };
}
