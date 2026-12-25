/**
 * How the sabres and the heavy swords write. A sabre draws one stroke like a crescent, and feathers come loose from it where it
 * strikes and where it ends: as many as its tier. A heavy sword goes up on a dry brush and comes down in a column of ink; stone
 * and water leap up round it, ink runs round the place, and light breaks out of the cracks. All of it lies beneath the warnings.
 */
import { Vector3 } from 'three';
import { BLADES, TIER_SCALE } from '../../game/config';
import type { BladeTier, GameEvent } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { FAMILY_COLORS, TIER_GLOW } from '../palette';
import type { BladePose } from './blades';
import type { Kit } from './kit';
import { rand } from './math';
import { Pen } from './pens';
import { mirror } from './stamps';
import { STROKE } from './strokes';

type Event<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

/** Half the width of a stroke, the seconds it stays, and the metres for which its mark is made. */
const SWEEP = { width: 0.36, life: 0.4, long: 7.5 };
const FALL = { width: 0.42, life: 0.5, long: 5.5 };
/** On its way up a heavy sword only scratches the air. */
const CLIMB = { width: 0.12, life: 0.24, steep: 0.12 };
/** What is left of a stroke right beside the ronin. */
const BESIDE = 0.2;

/** A feather: its length, how fast it flies off and how far beside that, and how long it stays. */
const FEATHERS = ['plume', 'curl', 'quill'] as const;
const FEATHER = { size: [0.4, 0.62], speed: [1.6, 4.2], strays: 1.6, life: [0.5, 0.85] } as const;
/** Where a sabre strikes somebody one comes loose, but not more often than this. */
const LOOSE = 0.12;

/** Of a heavy blow, for the radius it has: how wide the crown is and how high for that, how wide the ink runs round it, and how far the light. */
const BLOW = { crown: 1.3, high: 0.605, ring: 1.45, veins: [0.62, 1.0], lifts: 0.05 } as const;
/** Seconds. */
const LASTS = { crown: 0.62, ring: 0.95, veins: 0.9 };

export function createSweeps(kit: Kit): SceneSystem {
  const { blades, clear, clock, ctx, stamps, strokes } = kit;
  const { camera } = ctx;
  const swords = blades.list.map((pose, i) => ({
    pose,
    id: 0,
    /** How it wrote in the last frame. */
    mode: '' as '' | 'sweep' | 'climb' | 'fall',
    pens: {
      sweep: new Pen(clear, { style: STROKE.sweep, tint: FAMILY_COLORS.slash, strength: 1, life: SWEEP.life, facing: SWEEP.width, front: 0.7, seed: i * 0.173 }, BESIDE),
      climb: new Pen(clear, { style: STROKE.line, tint: FAMILY_COLORS.crush, strength: 1, life: CLIMB.life, facing: CLIMB.width, front: 0.3, seed: i * 0.271 }, BESIDE),
      fall: new Pen(clear, { style: STROKE.fall, tint: FAMILY_COLORS.crush, strength: 1, life: FALL.life, facing: FALL.width, front: 0.3, seed: i * 0.317 }, BESIDE),
    },
    was: new Vector3(),
    way: new Vector3(),
  }));
  let shed = 0;

  /** Feathers come loose at a place and are carried on by the air. */
  const loosen = (count: number, { x, y, z }: { x: number; y: number; z: number }, way: Vector3, tier: BladeTier): void => {
    const { now } = clock;
    for (let i = 0; i < count; i++) {
      const stamp = stamps.add(FEATHERS[Math.floor(rand(0, 3))], now, rand(FEATHER.life[0], FEATHER.life[1]), x + rand(-0.3, 0.3), Math.max(0.4, y + rand(-0.2, 0.3)), z + rand(-0.3, 0.3), rand(FEATHER.size[0], FEATHER.size[1]) * TIER_SCALE[tier]);
      const speed = rand(FEATHER.speed[0], FEATHER.speed[1]);
      stamp.drift.copy(way).multiplyScalar(speed);
      stamp.drift.x += rand(-1, 1) * FEATHER.strays;
      stamp.drift.y = rand(0.2, 1.4);
      stamp.drift.z += rand(-1, 1) * FEATHER.strays;
      stamp.drag = 3;
      stamp.sinks = rand(0.5, 1.1);
      stamp.turn = rand(0, Math.PI * 2);
      stamp.spin = rand(-4, 4);
      stamp.starts = 0.5;
      stamp.grows = 0.14;
      stamp.wears = 0.45;
      stamp.seams = 1.3;
      stamp.fill = 1.2;
      stamp.cools = 7;
      stamp.print.tint.copy(FAMILY_COLORS.slash);
    }
  };

  const blow = ({ bladeId, radius, x, z }: Event<'bladeImpact'>): void => {
    const { now } = clock;
    const tier = blades.find(bladeId)?.tier ?? 1;
    const reach = (radius || BLADES.crush.impactRadius) * 0.92;
    const light = 0.8 + TIER_GLOW[tier] * 0.2;
    const ring = stamps.add('swirl', now, LASTS.ring, x, BLOW.lifts, z, reach * BLOW.ring);
    const turn = rand(0, Math.PI * 2);
    ring.faces = false;
    ring.print.flat = true;
    ring.print.way.set(Math.cos(turn), 0, Math.sin(turn));
    ring.starts = 0.45;
    ring.grows = 0.16;
    ring.wears = 0.35;
    ring.cover = 0.8;
    ring.seams = 0.5;
    ring.near = 0.35;
    const count = 3 + tier;
    for (let i = 0; i < count; i++) {
      const angle = turn + ((i + rand(-0.28, 0.28)) / count) * Math.PI * 2;
      const vein = stamps.add('vein', now, LASTS.veins, x, BLOW.lifts + 0.004, z, reach * rand(BLOW.veins[0], BLOW.veins[1]));
      vein.faces = false;
      vein.print.flat = true;
      vein.print.root = 0.03;
      vein.print.hand = i % 2 ? 1 : -1;
      vein.print.way.set(Math.cos(angle), 0, Math.sin(angle));
      vein.starts = 0.35;
      vein.grows = 0.1;
      vein.wears = 0.45;
      vein.cover = 0.55;
      vein.fill = light * 1.3;
      vein.cools = 2.4;
      vein.near = 0.6;
      vein.print.tint.copy(FAMILY_COLORS.crush);
    }
    const crown = stamps.add('crown', now, LASTS.crown, x, 0.02, z, reach * BLOW.crown);
    crown.stands = BLOW.high;
    crown.print.hand = -1;
    crown.starts = 0.3;
    crown.grows = 0.13;
    crown.wears = 0.3;
    crown.seams = light;
    crown.fill = 0.25;
    crown.cools = 6;
    crown.near = 0.3;
    // Seen from the other side, but never upside down.
    if (Math.random() < 0.5) mirror(crown);
    ring.print.tint.copy(FAMILY_COLORS.crush);
    crown.print.tint.copy(FAMILY_COLORS.crush);
  };

  /** How it writes now, if it does. */
  const modeOf = ({ archetype, direction, phase, present }: BladePose): '' | 'sweep' | 'climb' | 'fall' => {
    if (!present || archetype === 'pierce' || (phase !== 'flight' && phase !== 'dart')) return '';
    return archetype === 'slash' ? 'sweep' : direction.y > CLIMB.steep ? 'climb' : 'fall';
  };

  return {
    name: 'vfx.sweeps',
    onEvent(event) {
      if (event.type === 'bladeImpact') {
        if (event.archetype === 'crush') blow(event);
        else if (event.archetype === 'slash') {
          const sword = swords.find(({ pose }) => pose.id === event.bladeId);
          if (sword) loosen(1 + sword.pose.tier, event, sword.way, sword.pose.tier);
        }
      } else if (event.type === 'hit' && event.source === 'slash' && clock.now - shed > LOOSE) {
        shed = clock.now;
        loosen(2, event, spot.set(event.dirX, 0, event.dirZ), 2);
      } else if (event.type === 'runStart') {
        for (const sword of swords) sword.id = 0;
        shed = 0;
      }
    },
    update() {
      const { now, dt } = clock;
      for (const sword of swords) {
        const { pens, pose, was, way } = sword;
        if (sword.id !== pose.id) {
          sword.id = pose.id;
          sword.mode = '';
          for (const pen of Object.values(pens)) pen.trail.clear();
        }
        const mode = modeOf(pose);
        if (mode !== '') {
          const { long } = mode === 'fall' ? FALL : SWEEP;
          if (sword.mode !== mode) pens[mode].begin(long);
          pens[mode].trail.record(now, pose.middle, pose.middle);
          if (dt > 1e-4) way.copy(pose.middle).sub(was).setY(0).normalize();
        }
        sword.mode = mode;
        was.copy(pose.middle);
        const power = Math.min(clear.light / 2, 0.6 + TIER_GLOW[pose.tier] * 0.15);
        for (const [name, wide] of WIDTHS) {
          const pen = pens[name];
          pen.look.facing = wide * TIER_SCALE[pose.tier];
          pen.look.strength = power;
          pen.draw(strokes, now, camera.position);
        }
      }
    },
    dispose() {},
  };
}

const WIDTHS = [['sweep', SWEEP.width], ['climb', CLIMB.width], ['fall', FALL.width]] as const;
const spot = new Vector3();
