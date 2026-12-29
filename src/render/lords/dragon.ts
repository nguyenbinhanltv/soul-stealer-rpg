/** Giao Long in the open world. The body is the one of the Tower, which lies wherever its head has been. What the server
 * says without a height is given one here: under water, on it, and in the leap out of it. */
import { Color, Vector3 } from 'three';
import type { EnemyState } from '../../game/types';
import { HZ, type Pose } from '../../world/protocol';
import { court } from '../../world/runs';
import type { Point } from '../../world/shore';
import { swell, thick, type LordView, type Stroke } from '../../world/lords';
import { createDragon, DRAGON_RIMS } from '../actors/bosses';
import { Shape } from '../actors/body';
import { Billows } from '../vfx/billows';
import { hash } from '../vfx/math';
import { whose } from '../vfx/pool';
import { COLORS } from '../vfx/shading';
import type { SparkRecipe } from '../vfx/sparks';
import { Tide } from './tide';
import { borrowed, drawn, eased, foe, Followed, place, Struck, type Look, type Show, type Staging } from './show';

const deep = -3;
const SPRAY: SparkRecipe = {
  ...{ kind: 'drop', life: [0.45, 0.95], size: [0.035, 0.085], speed: [1.5, 4.5], spread: 0.6, lift: [3, 7.5], scatter: 0.6 },
  ...{ drag: 0.5, gravity: 13, glow: 0.85, cover: 0.45 },
};
const DRIPS: SparkRecipe = {
  ...{ kind: 'drop', life: [0.25, 0.5], size: [0.025, 0.05], speed: [0.3, 1.2], spread: 0.8, lift: [0.8, 2.2], scatter: 0.4 },
  ...{ drag: 0.6, gravity: 11, glow: 0.8, cover: 0.35 },
};
const MIST: SparkRecipe = {
  ...{ kind: 'puff', life: [0.6, 1.2], size: [0.6, 1.2], speed: [0.6, 2.2], spread: 0.8, lift: [0.4, 1.6], scatter: 0.6 },
  ...{ drag: 2.4, gravity: -0.1, glow: 1, cover: 0.28 },
};
const pale = new Color('#9fc0c8');
/** What the blows of the open world are called in the Tower, whose drawing knows them by that. */
const names: Record<string, string> = { bite: 'bite', roll: 'coil', breach: 'breach', art: 'art' };

/** Metres above the water at which its head is held. */
export function depth({ motion, act, since, until }: LordView, tick: number) {
  const gone = tick - since;
  if (motion === 'spawn') return deep * (1 - eased(24, 66, gone));
  if (motion === 'windup' && act === 'breach') return deep * eased(0, swell.sinks, gone);
  if (motion === 'windup' && act === 'art') return deep * (eased(0, swell.sinks, gone) - eased(until - swell.rises, until, tick));
  // It shoots out of the water at once and comes down on it.
  if (motion === 'attack' && act === 'breach') return deep * (1 - eased(0, 7, gone)) + 2.5 * Math.sin(Math.PI * Math.min(1, gone / (until - since)));
  return 0;
}

export class DragonShow implements Show {
  private readonly shape;
  private readonly system;
  private readonly waters;
  private readonly tide;
  private readonly spine = { spine: [] as Vector3[], mouth: new Vector3(), present: false };
  private readonly body: EnemyState = foe('dragon', 1);
  private readonly head = new Followed();
  private readonly struck = new Struck();
  private from = 0;
  private height = 0;
  private torn = 0;
  constructor(private readonly staging: Staging) {
    const { assets, stage, kit } = staging;
    this.shape = new Shape(assets, 'dragon', DRAGON_RIMS);
    this.system = createDragon(borrowed(staging, { dragon: this.spine }), this.shape);
    this.waters = new Billows({ scene: stage }, kit.uniforms);
    this.tide = new Tide(stage, kit.uniforms);
  }
  draw(look: Look) {
    const { view, lords, tick, dt } = look,
      [lord] = lords;
    if (!lord) return;
    const { body, head } = this,
      { motion, act, since, until } = view,
      height = depth(view, tick);
    head.to({ x: lord.x - court.x, z: lord.z - court.z }, dt);
    place(body, head.x, height, head.z, lord.face);
    Object.assign(body, {
      anim: motion === 'move' ? 'move' : motion === 'roar' ? 'attack' : motion === 'recover' && act === 'breach' ? 'idle' : motion,
      attack: motion === 'roar' ? 'roar' : (names[act] ?? null),
      animTime: Math.max(0, tick - since) / HZ,
      animDuration: Math.max(1, until - since) / HZ,
      kneels: motion === 'recover' && act === 'breach' ? Math.max(0, until - tick) / HZ : 0,
      flash: this.struck.by(lord.hp, dt),
    });
    drawn(
      this.system,
      {
        enemies: [body],
        dragon: { enemyId: 1, coilX: 0, coilZ: 0, grip: 0 },
        player: { x: look.self.x - court.x, z: look.self.z - court.z },
        boss: { phase: view.roused ? 2 : 1 },
      } as never,
      look,
    );
    this.tide.rise(dt);
    whose.own = false;
    this.water(look, lord, height);
    whose.own = true;
    this.height = height;
  }
  private water({ view, strokes, tick, dt }: Look, { face }: Pose, height: number) {
    const { kit } = this.staging,
      { now } = kit,
      at = { x: this.head.x + court.x, z: this.head.z + court.z };
    // It breaks through the surface, one way or the other.
    if (this.height < -0.4 !== height < -0.4) this.splash(at, height > this.height ? 1.35 : 0.85);
    if (view.since !== this.from) {
      this.from = view.since;
      if (view.motion === 'attack' && view.act === 'roll') this.slap();
    }
    this.foam(dt);
    // Under water it is only seen by what it tears up above it.
    if (view.away) {
      kit.marks.glow(at.x, at.z, 1.25, COLORS.hostile, 0.34, 0.1);
      kit.marks.glow(at.x, at.z, 0.7, COLORS.slash, 0.5, 0.12);
      if ((this.torn += dt) > 0.11) {
        this.torn = 0;
        const ring = kit.marks.add('ring', now, 0.85, at.x, at.z, 1.7);
        Object.assign(ring, { from: 0.25, line: 0.12, power: 0.5, cover: 0.2 });
        ring.tint.copy(COLORS.slash);
        kit.sparks.burst(DRIPS, 5, at.x, 0.1, at.z, Math.sin(face), 0.6, Math.cos(face), COLORS.slash, 1.5);
        if (!kit.plain) kit.sparks.burst(MIST, 1, at.x, 0.2, at.z, 0, 0.3, 0, pale, 0.8);
      }
    }
    this.flood(strokes, tick);
  }
  private splash({ x, z }: Point, size: number) {
    const { kit } = this.staging,
      { now } = kit;
    for (const [from, to, height, life, power] of [
      [0.6, 1.5, 2.2, 0.75, 0.95],
      [0.9, 2.5, 1.1, 0.6, 0.7],
    ]) {
      const wall = kit.walls.add('crown', now, life, x, 0, z);
      Object.assign(wall, { from: from * size, to: to * size, height: height * size, lean: 0.45, power, cover: 0.45 });
      wall.tint.copy(COLORS.slash);
    }
    kit.sparks.burst(SPRAY, Math.round((kit.plain ? 12 : 26) * size), x, 0.1, z, 0, 0.6, 0, COLORS.slash, size);
    if (!kit.plain) kit.sparks.burst(MIST, Math.round(6 * size), x, 0.3, z, 0, 0.3, 0, pale, size);
    const ring = kit.marks.add('ring', now, 0.8, x, z, 3.4 * size);
    Object.assign(ring, { from: 0.5, line: 0.16, power: 0.45, cover: 0.2 });
    ring.tint.copy(COLORS.slash);
  }
  /** Its whole length comes down on the water, along the strip that was shown. */
  private slap() {
    const { kit } = this.staging,
      { spine } = this.spine;
    for (let i = 2; i < spine.length; i += kit.plain ? 5 : 3) {
      const { x, z } = spine[i];
      const wall = kit.walls.add('crown', kit.now, 0.55, x + court.x, 0, z + court.z);
      Object.assign(wall, { from: 0.5, to: 1.3, height: 1.2, lean: 0.4, power: 0.8, cover: 0.4 });
      wall.tint.copy(COLORS.slash);
      kit.sparks.burst(SPRAY, 4, x + court.x, 0.15, z + court.z, 0, 0.6, 0, COLORS.slash, 0.8);
    }
  }
  /** Drops fly wherever its back or its flanks part the water. */
  private foam(dt: number) {
    const { kit } = this.staging,
      { spine } = this.spine;
    for (let i = 1; i < spine.length; i += 2) {
      const { x, y, z } = spine[i],
        near = 1 - Math.abs(y - 0.05) / 0.55;
      if (near <= 0) continue;
      kit.marks.glow(x + court.x, z + court.z, 0.85 * (1.1 - i / (spine.length * 1.8)), COLORS.slash, 0.16 * near, 0.05);
      if (Math.random() < (26 * near * dt) / 6) kit.sparks.burst(DRIPS, 2, x + court.x, 0.12, z + court.z, 0, 0.5, 0, COLORS.slash);
    }
  }
  /** Every wave is two strips that are flooded together. It stands where their fronts are, and is open between them. */
  private flood(strokes: readonly Stroke[], tick: number) {
    const { kit } = this.staging,
      waves = new Map<number, Stroke[]>();
    for (const s of strokes) if (s.run === 'on') waves.set(s.lands, [...(waves.get(s.lands) ?? []), s]);
    for (const [lands, pair] of waves) {
      if (pair.length < 2) continue;
      const [s] = pair,
        dir = { x: Math.sin(s.face), z: Math.cos(s.face) },
        left = { x: dir.z, z: -dir.x },
        // How far to the left of the middle each of them lies, and its edge towards the other.
        sides = pair.map((p) => ({ at: (p.x - court.x) * left.x + (p.z - court.z) * left.z, half: p.width! / 2 })).sort((a, b) => a.at - b.at),
        gap = (sides[0].at + sides[0].half + sides[1].at - sides[1].half) / 2,
        starts = (s.x - court.x) * dir.x + (s.z - court.z) * dir.z,
        part = Math.min(1, Math.max(0, (tick - lands) / (s.ends - lands))),
        along = starts + s.reach * part,
        // It rears up at the bank while it is still to come, and sinks at the other one.
        risen = eased(lands - 40, lands + 6, tick) * (1 - eased(s.ends - 14, s.ends, tick));
      if (risen <= 0) continue;
      this.waters.wall(dir.x * along, dir.z * along, dir.x, dir.z, gap, risen, hash(s.id), Math.max(0, tick - lands) / HZ);
      if (kit.plain && Math.random() < 0.6) continue;
      const chord = Math.sqrt(Math.max(0, 12 ** 2 - along ** 2)),
        aside = (Math.random() * 2 - 1) * chord;
      if (Math.abs(aside - gap) < 2) continue;
      const lip = along + thick / 2,
        x = court.x + dir.x * lip + left.x * aside,
        z = court.z + dir.z * lip + left.z * aside;
      kit.sparks.burst(SPRAY, 1, x, 1.7 * risen, z, dir.x, 0.5, dir.z, COLORS.slash, 0.7);
    }
    this.waters.flush(kit.now);
  }
  dispose() {
    this.system.dispose();
    this.waters.dispose();
    this.tide.dispose();
  }
}
