/**
 * How those who leap come down. Each of them leaves its own writing on the ground: the fox as many strokes as she has tails, in a
 * fan behind her, the toad a blot that is thrown out all round, and the spider eight legs. What it cuts into the stone is in scars.ts.
 */
import type { EnemyState, GameEvent, SimState } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { createHand } from './crafts/lines';
import { calm } from './crowd';
import type { Shown } from './inks';
import type { Kit } from './kit';
import { rand } from './math';
import { splashed, waysOut } from './reaps';
import { COLORS } from './shading';
import { scaledCount } from './sparks';

type Event<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

/** Above the stone, and above what the ronin's own swords write there. */
const LIFTS = 0.06;
/** Radians: the whole fan of her tails, and the legs of a spider to either side of where she looks. */
const FAN = 2.5;
const LEGS = [0.5, 1.15, 1.85, 2.5] as const;
const SPRAYS = 7;
const SIDES = [1, -1] as const;

/** Whoever comes down here out of a leap, if anybody does. The ronin may already have pushed it aside in the same tick. */
export const leaperAt = ({ x, z }: Readonly<{ x: number; z: number }>, sim: Readonly<SimState>): EnemyState | undefined =>
  sim.enemies.find((foe) => foe.attack === 'pounce' && foe.anim === 'recover' && Math.hypot(foe.x - x, foe.z - z) < 1);

/** Where the legs of a spider stand, in radians from straight ahead. */
export const legsOf = (facing: number, each: (angle: number, leg: number) => void): void =>
  LEGS.forEach((turn, i) => {
    each(facing + turn, 2 * i);
    each(facing - turn, 2 * i + 1);
  });

/** Writes on the ground: one mark that lies there and runs outwards from `from` metres beside the middle. */
export const writer = ({ clock, stamps }: Kit) =>
(mark: Shown, x: number, z: number, angle: number, from: number, size: number, life: number, delay = 0) => {
  const [dx, dz] = [Math.sin(angle), Math.cos(angle)];
  const stamp = stamps.add(mark, clock.now + delay, life, x + dx * from, LIFTS, z + dz * from, size);
  stamp.faces = false;
  stamp.print.flat = true;
  stamp.print.root = 0.03;
  stamp.print.hand = Math.random() < 0.5 ? 1 : -1;
  stamp.print.way.set(dx, 0, dz);
  stamp.print.tint.copy(COLORS.hostile);
  stamp.starts = 0.3;
  stamp.grows = 0.1;
  stamp.wears = 0.4;
  stamp.seams = 1.1;
  stamp.cools = 4;
  // It lies beneath everybody's feet and hides nobody.
  stamp.near = 0.8;
  return stamp;
};

export function createPounces(kit: Kit): SceneSystem {
  const { clock, ctx, walls } = kit;
  const lay = writer(kit);
  const hand = createHand(kit, 64);

  /** Her tails come down after her, those in the middle first. */
  const fox = ({ x, z, radius }: Event<'groundImpact'>, { facing }: EnemyState) => {
    const tails = ctx.fox.own.filter(({ size }) => size > 0.5).length;
    for (let i = 0; i < tails; i++) {
      const side = tails > 1 ? i / (tails - 1) - 0.5 : 0;
      const long = radius * (1.12 - 0.9 * side * side);
      lay('plume', x, z, facing + Math.PI + side * FAN, 0.3, long, 0.85, 0.02 + 0.12 * Math.abs(side)).seams = 1.5;
    }
  };

  /** All of its belly at once, and it is wet. */
  const toad = ({ x, z, radius }: Event<'groundImpact'>, sim: Readonly<SimState>) => {
    const turn = rand(0, Math.PI * 2), share = calm(sim), sprays = scaledCount(SPRAYS, share);
    splashed(hand, x, z, radius, waysOut(7, turn), 2);
    for (let i = 0; i < sprays; i++) lay('spray', x, z, turn + ((i + rand(-0.25, 0.25)) / sprays) * Math.PI * 2, radius * 0.62, radius * rand(0.7, 1.05), 0.9, 0.03);
    const crown = walls.add('crown', clock.now, 0.45, x, 0, z);
    crown.from = radius * 0.5;
    crown.to = radius * 1.15;
    crown.height = 0.65;
    crown.lean = 0.8;
    crown.tint.copy(COLORS.slash);
    crown.power = 0.6 * share;
    crown.cover = 0.4 * share;
  };

  /** Eight sharp legs, two and two. */
  const spider = ({ x, z, radius }: Event<'groundImpact'>, { facing }: EnemyState) =>
    splashed(hand, x, z, radius, SIDES.flatMap((side) => LEGS.map((turn) => facing + side * turn)), 1.6);

  return {
    name: 'vfx.pounces',
    onEvent(event, sim) {
      if (event.type !== 'groundImpact' || !event.hostile) return;
      const foe = leaperAt(event, sim);
      if (foe?.kind === 'fox') fox(event, foe);
      else if (foe?.kind === 'toad') toad(event, sim);
      else if (foe?.kind === 'spider') spider(event, foe);
    },
    update() {
      hand.draw();
    },
    dispose() {},
  };
}
