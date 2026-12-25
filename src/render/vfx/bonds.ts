/**
 * Song Liên: the moment two gifts wake what they hold together, and what one
 * sees of it afterwards. Liên Giáp wears its petals here; the fire of Thủy Hỏa
 * runs in over the water; lightning.ts and the blades show the other two.
 */
import { Color, Vector3 } from 'three';
import { isBonded } from '../../game/bonds';
import { BONDS, BOUND } from '../../game/config';
import type { GameEvent, SimState } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { BLESSING_COLORS } from '../palette';
import { LiveBatch } from './batch';
import { petalShape } from './growths';
import type { Kit } from './kit';
import { petalLayout, petalMaterial } from './lotuses';
import { clamp01, hash, lerp, rand } from './math';
import { ORDER } from './shading';
import type { SparkRecipe } from './sparks';

/** The mail: rings of petals from his knees to his shoulders, each turning against the one below. */
const RINGS = [
  { count: 7, height: 0.26, radius: 0.76, size: 0.6, lean: 0.36, turn: 0.55 },
  { count: 7, height: 0.74, radius: 0.7, size: 0.52, lean: 0.16, turn: -0.42 },
] as const;
const PETALS = RINGS.reduce((sum, { count }) => sum + count, 0);
/** How far a blow drives them apart, and how quickly they gather again. */
const RECOIL = { reach: 0.55, calms: 7 };

const TORN: SparkRecipe = { kind: 'mote', life: [0.5, 1.1], size: [0.05, 0.12], speed: [2.5, 6], spread: 1, lift: [0.8, 3.2], scatter: 0.5, drag: 2.4, gravity: 2, glow: 1.7, cover: 0.55 };
const EMBERS: SparkRecipe = { kind: 'mote', life: [0.6, 1.2], size: [0.04, 0.09], speed: [0.3, 1.2], spread: 0.7, lift: [1.4, 3.4], scatter: 0.25, drag: 0.6, gravity: -0.6, glow: 2.2, cover: 0.45 };

export function createBonds(kit: Kit): SceneSystem {
  const { ctx, clock, uniforms, walls, marks, glints, sparks } = kit;
  const { env, anchors } = ctx;
  const material = petalMaterial(uniforms, 'vfx.mail');
  // Solid all the same. But drawn after his shade, which would otherwise shine through every petal in front of him.
  material.transparent = true;
  const petals = new LiveBatch(ctx.scene, { name: 'mail', shape: petalShape(), material, layout: petalLayout, capacity: PETALS, order: ORDER.wall, reflect: true });
  const tint = new Color().copy(BLESSING_COLORS.lotus).lerp(BLESSING_COLORS.bones, 0.35);
  const at = new Vector3();
  /** How many petals he wears, following what the mail is worth, and how far a blow has driven them out. */
  let worn = 0;
  let recoil = 0;

  /** Two strands of light wind up around him and close over his head. */
  const wake = ({ bond, x, z }: Extract<GameEvent, { type: 'bond' }>) => {
    const { now } = clock;
    BONDS[bond].pair.forEach((blessing, side) => {
      const own = BLESSING_COLORS[blessing];
      for (let i = 0; i < 7; i++) {
        const angle = (i / 7) * Math.PI * 2 + side * 0.45;
        const streak = glints.add('comet', now, rand(0.55, 0.8), Math.cos(angle) * 2.2, lerp(-0.8, 0.9, i / 6), Math.sin(angle) * 2.2, 0.075);
        streak.born += 0.3 + i * 0.045;
        streak.to.set(Math.cos(angle + 2.2) * 0.3, 1.1, Math.sin(angle + 2.2) * 0.3);
        streak.follow = anchors.chest;
        streak.tint.copy(own);
        streak.power = 1.3;
      }
      const ring = marks.add('ring', now, 1.1, x, z, 3.4 + side * 1.6);
      ring.born += 0.45 + side * 0.14;
      ring.from = 0.25;
      ring.line = 0.2;
      ring.tint.copy(own);
      ring.power = 1;
      ring.cover = 0.25;
      const wall = walls.add('pillar', now, 1.7, 0, 0, 0);
      wall.born += 0.4 + side * 0.12;
      wall.follow = anchors.root;
      wall.from = 0.5 + side * 0.35;
      wall.to = 1.1 + side * 0.5;
      wall.height = 5.4 - side * 1.6;
      wall.tint.copy(own);
      wall.power = 1.1;
      wall.cover = 0.3;
      sparks.burst(EMBERS, 22, x, 0.2, z, 0, 1, 0, own, 1.4, 0.4, 0.5);
    });
    env.flash(x, 1.6, z, BLESSING_COLORS[BONDS[bond].pair[0]], 2.4, 1.1, 9);
  };

  /** The still pond burns, and all of it runs in to him. */
  const kindle = ({ x, z }: Extract<GameEvent, { type: 'still' }>) => {
    const { now } = clock;
    const own = BLESSING_COLORS.ember;
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2 + rand(-0.1, 0.1);
      const reach = rand(2.6, 3.6);
      const flame = glints.add('comet', now, rand(0.5, 0.75), x + Math.sin(angle) * reach, 0.12, z + Math.cos(angle) * reach, 0.1);
      flame.born += 0.12 + (i % 4) * 0.07;
      flame.to.set(anchors.back.x, anchors.back.y, anchors.back.z);
      flame.tint.copy(own);
      flame.power = 1.5;
      sparks.burst(EMBERS, 3, x + Math.sin(angle) * reach, 0.08, z + Math.cos(angle) * reach, 0, 1, 0, own);
    }
    const ring = marks.add('ring', now, 0.9, x, z, 3.5);
    ring.from = 0.95;
    ring.line = 0.3;
    ring.tint.copy(own);
    ring.power = 1.1;
    ring.cover = 0.3;
    env.flash(x, 0.8, z, own, 1.6, 0.8, 7);
  };

  const ward = (kept: number, left: number) => {
    const { chest } = anchors;
    const { now } = clock;
    recoil = 1;
    sparks.burst(TORN, left > 0 ? 14 : 34, chest.x, chest.y - 0.1, chest.z, 0, 0.4, 0, tint);
    const ring = glints.add('ring', now, 0.32, 0, 0, 0, left > 0 ? 1.15 : 1.8);
    ring.follow = chest;
    ring.start = 0.45;
    ring.line = 0.05;
    ring.tint.copy(tint);
    ring.power = 0.9 + Math.min(0.6, kept / 40);
    ring.cover = 0.35;
    ring.pull = 0.6;
    env.flash(chest.x, chest.y, chest.z, tint, 1.3, 0.3, 5);
  };

  const wear = ({ player, phase }: Readonly<SimState>) => {
    const { dt, now } = clock;
    const share = phase === 'dead' ? 0 : clamp01(player.mail / (player.maxHp * BOUND.mail.most));
    // The first petal is there with the first point of armour.
    const goal = share > 0 ? lerp(1, PETALS, share) : 0;
    worn += (goal - worn) * (1 - Math.exp(-(goal < worn ? 9 : 5) * dt));
    recoil *= Math.exp(-RECOIL.calms * dt);
    if (worn < 0.02) return;
    const { root } = anchors;
    const { data } = petals;
    let first = 0;
    for (const [r, ring] of RINGS.entries()) {
      for (let n = 0; n < ring.count; n++) {
        // They come and go all round him, not one side after the other.
        const place = first + ((n * 3) % ring.count);
        const size = clamp01(worn - place);
        if (size <= 0) continue;
        const own = hash(r * 17 + n);
        const heading = (n / ring.count) * Math.PI * 2 + now * ring.turn + r;
        const out = ring.radius + Math.sin(now * 1.6 + own * 9) * 0.03 + recoil * RECOIL.reach * lerp(0.6, 1, own);
        at.set(root.x + Math.sin(heading) * out, root.y + ring.height + Math.sin(now * 1.3 + own * 12) * 0.04, root.z + Math.cos(heading) * out);
        let i = petals.next();
        data[i++] = at.x;
        data[i++] = at.y;
        data[i++] = at.z;
        data[i++] = heading;
        data[i++] = ring.lean + recoil * 0.9;
        data[i++] = ring.size * size;
        data[i++] = ring.size * 0.42 * size;
        data[i++] = 0;
        data[i++] = tint.r;
        data[i++] = tint.g;
        data[i++] = tint.b;
        data[i++] = 1.05 + recoil * 1.8;
      }
      first += ring.count;
    }
  };

  return {
    name: 'vfx.bonds',
    onEvent(event, sim) {
      if (event.type === 'bond') wake(event);
      else if (event.type === 'still' && isBonded(sim.blessings, 'tide')) kindle(event);
      else if (event.type === 'mailStruck') ward(event.kept, event.left);
      else if (event.type === 'runStart') worn = recoil = 0;
    },
    update(_, sim) {
      wear(sim);
      petals.flush();
    },
    dispose() {
      petals.dispose();
    },
  };
}
