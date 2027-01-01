/**
 * The head of a river dragon that shoots forward to bite parts the water like the bow of a ship, and where its jaws shut the pond
 * keeps the marks of its teeth for a while, two rows of foam that point at each other. Foam is white, and so nobody takes it for a warning.
 */
import { Vector3 } from 'three';
import type { EnemyState } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { createHand, type Line } from './crafts/lines';
import { groundAt } from './ground';
import type { Kit } from './kit';
import { rand } from './math';
import { whose } from './pool';
import { COLORS } from './shading';
import type { SparkRecipe } from './sparks';
import { STROKE } from './strokes';

/** Share of the blow in which the jaws are shut, and half of the strip that they can reach. */
const SHUT = 0.55;
const HALF = 1.15;
/** Teeth of a row, metres from one to the next, how long the longest are, and half their width at the root and at the tip. */
const TEETH = { row: 6, apart: 0.55, long: 1.4, root: 0.34, tip: 0.07, runs: 0.07, dries: 1.6 };
/** The two waves at its bow: metres that they fall off to either side, half their width, and seconds until they have run out. */
const BOW = { opens: 1.5, half: 0.3, dries: 1.1 };
/** Sheets of water a second that stand up beside its head, and drops. */
const RATES = { sheets: 46, drops: 300 };

const DROPS: SparkRecipe = { kind: 'drop', life: [0.35, 0.75], size: [0.035, 0.09], speed: [2.5, 6.5], spread: 0.35, lift: [2, 5.5], scatter: 0.3, drag: 0.7, gravity: 13, glow: 0.9, cover: 0.45 };

export function createFangs(kit: Kit): SceneSystem {
  const { clock, ctx, sparks, stamps } = kit;
  const { dragon: body, env } = ctx;
  const hand = createHand(kit);
  /** Where its head was when it set out, and the waves that still grow with its way. */
  const from = new Vector3();
  let waves: Line[] = [];
  let bitten = true;
  let sheets = 0;
  let drops = 0;

  const isStone = (x: number, z: number) => groundAt(x, z, env.biome, env.uniforms.uWaterLevel.value > 0) === 'stone';

  const foam = (style: number, x: number, z: number, half: number, runs: number, life: number, rest: Partial<Line>) =>
    hand.write(style, x, z, half, runs, life, { tint: COLORS.slash, strength: 0.75, cools: 1.6, ...rest });

  const setOut = () => {
    bitten = false;
    sheets = drops = 0;
    from.copy(body.mouth);
    waves = isStone(from.x, from.z) ? [] : [1, -1].map(() => foam(STROKE.line, from.x, from.z, BOW.half, 1, BOW.dries, { tx: from.x, tz: from.z, back: true }));
  };

  /** As far as its head has come. */
  const part = ({ facing }: EnemyState, dt: number) => {
    const { mouth } = body;
    const [dx, dz] = [Math.sin(facing), Math.cos(facing)];
    for (let i = 0; i < waves.length; i++) {
      const side = i ? -1 : 1, wave = waves[i];
      wave.gone = 1;
      wave.x = from.x + dz * side * BOW.opens;
      wave.z = from.z - dx * side * BOW.opens;
      wave.tx = mouth.x + dz * side * 0.35;
      wave.tz = mouth.z - dx * side * 0.35;
    }
    sheets += RATES.sheets * dt;
    for (; sheets >= 1; sheets--) {
      const side = Math.random() < 0.5 ? 1 : -1;
      const stamp = stamps.add('spray', clock.now, rand(0.3, 0.46), mouth.x + dz * side * 0.4, 0.05, mouth.z - dx * side * 0.4, rand(1, 1.8));
      stamp.faces = false;
      stamp.print.root = 0.03;
      stamp.print.hand = side;
      stamp.print.way.set(dz * side - dx * 0.5, rand(0.7, 1.1), -dx * side - dz * 0.5).normalize();
      stamp.print.tint.copy(COLORS.slash);
      stamp.drift.set(dz * side * 2, 0.8, -dx * side * 2);
      stamp.drag = 2;
      stamp.starts = 0.35;
      stamp.grows = 0.1;
      stamp.wears = 0.4;
      stamp.cools = 1.5;
    }
    drops += RATES.drops * dt;
    for (; drops >= 1; drops--) {
      const side = Math.random() < 0.5 ? 1 : -1;
      sparks.burst(DROPS, 1, mouth.x + dz * side * 0.4, 0.1, mouth.z - dx * side * 0.4, dz * side, 0.3, -dx * side, COLORS.slash);
    }
  };

  /** Two rows of teeth point at each other across the strip, the longest of them in front. */
  const print = ({ facing }: EnemyState) => {
    const { mouth } = body;
    const [dx, dz] = [Math.sin(facing), Math.cos(facing)];
    for (const side of [1, -1])
      for (let i = 0; i < TEETH.row; i++) {
        // The row is bent like a jaw: in front it comes round.
        const along = 0.75 - i * TEETH.apart, share = i / (TEETH.row - 1);
        const wide = HALF * (0.62 + 0.5 * Math.sin(Math.min(1, share * 1.5) * (Math.PI / 2)));
        const long = TEETH.long * (1 - 0.5 * share) * rand(0.9, 1.1);
        const [x, z] = [mouth.x + dx * along + dz * side * wide, mouth.z + dz * along - dx * side * wide];
        const lean = 0.35 * (1 - share);
        foam(STROKE.line, x, z, TEETH.tip, TEETH.runs, TEETH.dries * rand(0.85, 1.1), { tx: x - dz * side * long - dx * lean, tz: z + dx * side * long - dz * lean, opens: (TEETH.root / TEETH.tip) * (1 - 0.35 * share), born: clock.now + 0.012 * i });
      }
  };

  return {
    name: 'vfx.fangs',
    update({ foeDt }, { dragon, enemies }) {
      const foe = body.present && dragon ? enemies.find(({ id }) => id === dragon.enemyId) : undefined, bites = foe?.attack === 'bite' && foe.anim === 'attack';
      whose.own = false;
      if (foe && bites) {
        const shut = foe.animTime >= SHUT * foe.animDuration;
        if (bitten && !shut) setOut();
        if (!bitten) part(foe, foeDt);
        if (!bitten && shut) {
          bitten = true;
          print(foe);
        }
      } else bitten = true;
      whose.own = true;
      hand.draw();
    },
    dispose() {
      waves.length = 0;
    },
  };
}
