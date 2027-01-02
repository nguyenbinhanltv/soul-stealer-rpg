/** Kiếm Luân: the ring of strokes that the blade wheel writes on the pond, one for each blade, what it stirs up, and how it breaks apart. */
import { Vector3 } from 'three';
import { MAX_BLADES, WHEEL } from '../../game/config';
import type { GameEvent } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { arrived } from '../callings';
import type { Kit } from './kit';
import { clamp01, easeOut, lerp, rand } from './math';
import { COLORS } from './shading';
import type { SparkRecipe } from './sparks';
import { Discs } from './discs';
import { Phantoms } from './phantoms';
import { ONLY } from './swordRain';
import { bundle, RIM, Spin } from './threads';

type Event<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

/** The drum of light that turns under him: its size, brightness, and how much slower than the blades it goes round, the other way. */
const DRUM = { radius: WHEEL.radius * 0.82, power: 0.2, cover: 0.1, turn: -0.35 };

const DROPS: SparkRecipe = { kind: 'drop', life: [0.3, 0.6], size: [0.025, 0.055], speed: [2.4, 5], spread: 0.25, lift: [0.9, 2.6], scatter: 0.25, drag: 0.8, gravity: 11, glow: 1, cover: 0.4 };
const MOTES: SparkRecipe = { kind: 'mote', life: [0.5, 1.1], size: [0.03, 0.06], speed: [0.4, 1.4], spread: 0.6, lift: [0.8, 2.2], scatter: 0.4, drag: 1.2, gravity: -0.4, glow: 2, cover: 0.35 };
const BURST: SparkRecipe = { kind: 'spark', life: [0.2, 0.42], size: [0.05, 0.1], speed: [7, 15], spread: 0.35, lift: [0, 2], scatter: 0.3, drag: 4, gravity: 6, glow: 2.3, cover: 0.5 };

/**
 * As long as he has only two or three of his own it would be no wheel, so in layers there are some of light between those, as many after
 * each. They strike nobody. `away`: seconds in which they fly out when it breaks apart. The rest is how the real ones ride, see
 * game/wheel.ts.
 */
const LIGHT = { size: 1.15, power: 1.5, cover: 0.75, away: 0.4, high: 1.05, tilt: 0.1, sweep: 0.85 };

/** Drops thrown off the rim per second at full speed. */
const SPRAY = 46;
/** Sparks that rise from him per second while the wheel only waits to be called. */
const PROMISE = 9;

export function createWheel(kit: Kit): SceneSystem {
  const { brush, ctx, clock, deep, uniforms, walls, marks, glints, seals, sparks, debris } = kit;
  const { anchors, env } = ctx;
  const discs = new Discs(ctx, uniforms, brush, 1);
  const spin = new Spin();
  let owed = 0;
  /** Blades counted when it formed or last had any, so the strokes do not jump as they leave one by one. */
  let arms = 1;
  let flash = 0;
  /** How many swords there are to each of his own, with that one. The strokes on the ground stay his own alone: they are broad. */
  let each = 1;
  const broke = { at: -Infinity, x: 0, z: 0, angle: 0 };
  /** They look like the one great sword, whose shape comes after the title. */
  let swords: Phantoms | undefined;
  const grip = new Vector3();
  const along = new Vector3();
  const side = new Vector3();

  /** The swords of light between his own. `out`: how far they have flown already. */
  const between = (x: number, z: number, angle: number, out: number, here: number) => {
    const many = arms * each;
    const far = lerp(WHEEL.radius * Math.min(1, here), WHEEL.draw, easeOut(out, 2));
    const sweep = LIGHT.sweep * (1 - clamp01(out * 4));
    for (let i = 0; i < many; i++) {
      if (i % each === 0) continue;
      const a = angle + (i / many) * Math.PI * 2;
      grip.set(x + Math.sin(a) * far, LIGHT.high - Math.cos(a) * far * LIGHT.tilt, z + Math.cos(a) * far);
      along.set(Math.sin(a - sweep), -Math.cos(a - sweep) * LIGHT.tilt, Math.cos(a - sweep)).normalize();
      side.crossVectors(along, side.subVectors(ctx.camera.position, grip)).normalize();
      swords?.show(ONLY, grip, along, side, LIGHT.size, COLORS.soul, LIGHT.power * here * (1 - out), LIGHT.cover * here * (1 - out), Math.max(0, 1 - here) + out * 0.5);
    }
  };

  const groundRing = (x: number, z: number, from: number, to: number, life: number, line: number, power: number) => {
    // In layers no ring is a blade's, see threads.ts.
    if (deep) return;
    const ring = marks.add('ring', clock.now, life, x, z, to);
    ring.from = from;
    ring.line = line;
    ring.tint.copy(COLORS.soul);
    ring.power = power;
    ring.cover = 0.35;
  };

  const swell = (x: number, z: number, from: number, to: number, height: number, life: number, power: number) => {
    if (deep) return;
    const wall = walls.add('ripple', clock.now, life, x, 0, z);
    wall.from = from;
    wall.to = to;
    wall.width = 1.1;
    wall.height = height;
    wall.tint.copy(COLORS.soul);
    wall.power = power;
    wall.cover = 0.4;
  };

  const circle = (radius: number, start: number, life: number, line: number, power: number) => {
    if (deep) return;
    const ring = glints.add('ring', clock.now, life, 0, 0, 0, radius);
    ring.follow = anchors.chest;
    ring.start = start;
    ring.line = line;
    ring.stroke = 0.45;
    ring.tint.copy(COLORS.soul);
    ring.power = power;
    ring.cover = 0.4;
  };

  const promise = () => {
    circle(1.05, 0.5, 0.5, 0.08, 0.95);
    if (deep)
      for (let i = 0; i < 5; i++) {
        const { x, y, z } = anchors.back;
        bundle(deep.glints, { x: x + Math.sin(i * 1.257) * 1.2, z: z + Math.cos(i * 1.257) * 1.2 }, 0.2, { x, z }, y + 0.3, 0.2, 0.45, COLORS.soul, 0.8, 0.95, clock.now + 0.02 * i);
      }
    sparks.burst(MOTES, 10, anchors.back.x, anchors.back.y, anchors.back.z, 0, 0.5, 0, COLORS.soul);
  };

  const form = (e: Event<'wheelForm'>) => {
    arms = Math.max(1, e.count);
    flash = 1;
    groundRing(e.x, e.z, 0.5, WHEEL.reach * 1.25, 0.6, 0.24, 0.9);
    swell(e.x, e.z, 0.6, WHEEL.reach * 1.2, 0.55, 0.6, 0.9);
    debris.burst(16, e.x, e.z, 2.2, 5);
    env.flash(e.x, 1.4, e.z, COLORS.soul, 1.3, 0.6, 7);
  };

  const release = (e: Event<'wheelRelease'>) => {
    flash = 1;
    Object.assign(broke, { at: clock.now, x: e.x, z: e.z });
    groundRing(e.x, e.z, WHEEL.reach * 0.9, WHEEL.draw * 1.05, 0.55, 0.3, 1);
    swell(e.x, e.z, WHEEL.reach * 0.8, WHEEL.draw, 0.7, 0.6, 1);
    circle(2.1, 0.8, 0.4, 0.13, 1.1);
    const start = rand(0, 6.28);
    for (let i = 0; i < 18; i++) {
      const angle = start + (i / 18) * Math.PI * 2;
      const dx = Math.sin(angle);
      const dz = Math.cos(angle);
      sparks.burst(BURST, 1, e.x + dx * WHEEL.radius, 1, e.z + dz * WHEEL.radius, dx, 0.1, dz, COLORS.soul);
    }
    debris.burst(18, e.x, e.z, 3, 6.5);
    env.flash(e.x, 1.4, e.z, COLORS.soul, 1.7, 0.45, 8);
  };

  /** Water off the rim, flying the way the blades go. */
  const spray = (x: number, z: number) => {
    const angle = rand(0, Math.PI * 2);
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);
    const r = WHEEL.reach * rand(0.8, 1);
    sparks.burst(DROPS, 1, x + sin * r, 0.1, z + cos * r, cos + sin * 0.35, 0.2, -sin + cos * 0.35, COLORS.slash);
    if (Math.random() < 0.3) sparks.burst(MOTES, 1, x + sin * r * 0.7, 0.5, z + cos * r * 0.7, cos, 0.4, -sin, COLORS.soul);
  };

  return {
    name: 'vfx.wheel',
    onEvent(event) {
      switch (event.type) {
        case 'wheelReady':
          promise();
          break;
        case 'wheelForm':
          form(event);
          break;
        case 'wheelTurn':
          debris.burst(3, event.x, event.z, WHEEL.reach, 3.4);
          env.flash(event.x, 1.2, event.z, COLORS.soul, 0.55, 0.5, 6);
          break;
        case 'wheelRelease':
          release(event);
          break;
        default:
      }
    },
    update(frame, { wheel, blades, calling, volley, phase }) {
      if (deep && !swords && calling === 'sword' && arrived(ctx, ['onesword'])) swords = new Phantoms(ctx, uniforms, { name: 'wheelLight', model: 'onesword', left: 1, shown: MAX_BLADES });
      const { dt } = clock;
      flash *= Math.exp(-5 * dt);
      const turning = volley.phase === 'wheel';
      if (turning) {
        arms = Math.max(1, blades.length);
        each = deep ? Math.max(1, Math.floor(MAX_BLADES / arms)) : 1;
        for (const { archetype, slot } of blades) discs.wear(0, slot, archetype);
      }
      const x = lerp(wheel.px, wheel.x, frame.alpha);
      const z = lerp(wheel.pz, wheel.z, frame.alpha);
      if (wheel.presence > 0) {
        const angle = lerp(wheel.pangle, wheel.angle, frame.alpha);
        if (!deep) seals.show(x, 0.052, z, DRUM.radius, 0, Math.PI / 2, angle * DRUM.turn, wheel.presence, COLORS.soul, DRUM.power * wheel.presence * (1 + flash), DRUM.cover * wheel.presence);
        discs.show(0, x, z, 1, wheel.presence, angle, arms, (1 + 0.9 * flash) * (deep ? RIM : 1));
        broke.angle = angle;
        if (turning && each > 1) between(x, z, angle, 0, wheel.presence);
        if (deep && turning && env.glareScale) spin.draw(deep.arcs, clock.now, { x, z }, angle, arms, COLORS.soul, 0.8 * wheel.presence, ctx.quality.level === 'low');
      }
      discs.flush();
      const out = (clock.now - broke.at) / LIGHT.away;
      if (!turning && each > 1 && out < 1) between(broke.x, broke.z, broke.angle, out, 1);
      swords?.flush(clock.now);

      const promising = wheel.ready && phase === 'playing';
      owed = turning || promising ? owed + dt * (turning ? SPRAY * wheel.presence : PROMISE) : 0;
      for (; owed >= 1; owed--) {
        if (turning) spray(x, z);
        else sparks.burst(MOTES, 1, anchors.back.x, anchors.back.y - 0.4, anchors.back.z, 0, 0.6, 0, COLORS.soul, 0.8);
      }
    },
    dispose() {
      discs.dispose();
      swords?.dispose();
    },
  };
}
