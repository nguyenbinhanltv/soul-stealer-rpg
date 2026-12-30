/**
 * What the strokes of the brush may not hide: whoever is about to strike and stands behind them, and the ground at the
 * ronin's feet. While he is in danger himself, no stroke outshines the warning.
 */
import { MathUtils, Vector3, type PerspectiveCamera } from 'three';
import type { SimState } from '../../game/types';
import type { Print } from './inks';
import { lerp, smooth } from './math';
import { RUNG } from './ribbons';
import type { Sign } from './telegraphs';

/**
 * What is left of a stroke before somebody who winds up, by his radius in metres: a small one could vanish behind the head of a
 * dragon, of a large one that hides next to nothing. And metres beside him on the picture where all of it is back.
 */
const STAYS = { small: 0.35, large: 0.7, from: 0.5, to: 1.3 };
const BESIDE = 0.35;
/** Per second: how fast it gives way, and how fast it returns once the blow has fallen. */
const YIELDS = 14;
const RETURNS = 6;
/** So many can wind up at once and be seen to. */
const MOST = 8;
/** Metres from the ronin between which a stroke comes to its strength. */
const NEAR = { from: 0.7, to: 2.2 };
/** The most light a stroke may have, and what is left of that in danger. */
const LIGHT = { free: 3, danger: 1 };
/** Seconds before its end in which a red field has the light to itself, and metres beside it that count as inside. */
const LAST = 0.6;
const ROOM = 0.5;
/** Per second: how fast danger is minded, and how fast it is forgotten. */
const MINDS = 30;
const FORGETS = 4;

interface Foe {
  id: number;
  seen: boolean;
  /** How much room he needs, 0 to 1, and what is left of a stroke before him if he needs all of it. */
  need: number;
  stays: number;
  readonly middle: Vector3;
  /** From the eye to him. */
  readonly sight: Vector3;
  radius: number;
  half: number;
}

/** Whether somebody stands inside a red field, or so close to it that he may well think so. */
export function threatens({ facing, halfAngle, radius, shape, width, x, z }: Sign, at: { x: number; z: number }): boolean {
  const dx = at.x - x;
  const dz = at.z - z;
  const ahead = dx * Math.sin(facing) + dz * Math.cos(facing);
  const aside = Math.abs(dx * Math.cos(facing) - dz * Math.sin(facing));
  if (shape === 'line') return ahead > -ROOM && ahead < radius + ROOM && aside < width / 2 + ROOM;
  const distance = Math.hypot(dx, dz);
  if (shape === 'band') {
    const round = Math.min(halfAngle, Math.atan2(aside, ahead));
    return Math.hypot(aside - radius * Math.sin(round), ahead - radius * Math.cos(round)) < width / 2 + ROOM;
  }
  if (distance > radius + ROOM) return false;
  // Outside a sector it is the way to its nearer side that counts.
  const beyond = Math.atan2(aside, ahead) - halfAngle;
  return shape === 'circle' || beyond <= 0 || (beyond < Math.PI / 2 && distance * Math.sin(beyond) < ROOM);
}

const spot = new Vector3();
const centre = new Vector3();
/** For single pictures: a rung of their own. */
const one = new Float64Array(RUNG.floats);

export class Clear {
  /** The most light a stroke may have now. */
  light: number = LIGHT.free;
  /** What is there only for its looks goes by this: 1 as long as nothing threatens him, 0 in danger. */
  calm = 1;
  private readonly foes: readonly Foe[] = Array.from({ length: MOST }, () => ({ id: 0, seen: false, need: 0, stays: 1, middle: new Vector3(), sight: new Vector3(), radius: 0, half: 0 }));
  private readonly right = new Vector3();
  private readonly up = new Vector3();
  private readonly root = new Vector3();

  /** Once a frame, before anybody draws a stroke. `alpha` is that of the enemies. */
  update(dt: number, alpha: number, { enemies, player, telegraphs }: Readonly<SimState>, camera: PerspectiveCamera, root: Vector3): void {
    this.right.setFromMatrixColumn(camera.matrixWorld, 0);
    this.up.setFromMatrixColumn(camera.matrixWorld, 1);
    for (const foe of this.foes) foe.seen = false;
    for (const enemy of enemies) {
      // Those who leap or run at him are on their way for as long as their field is there.
      const strikes = enemy.anim === 'windup' || (enemy.anim === 'attack' && telegraphs.some(({ ownerId }) => ownerId === enemy.id));
      if (!strikes || enemy.hp <= 0) continue;
      const foe = this.foes.find(({ id }) => id === enemy.id) ?? this.foes.find(({ need, seen }) => need === 0 && !seen);
      if (!foe) continue;
      foe.id = enemy.id;
      foe.seen = true;
      foe.radius = enemy.radius;
      foe.stays = lerp(STAYS.small, STAYS.large, smooth(STAYS.from, STAYS.to, enemy.radius));
      foe.half = (enemy.height / 2) * this.up.y;
      foe.middle.set(lerp(enemy.px, enemy.x, alpha), lerp(enemy.py, enemy.y, alpha) + enemy.height / 2, lerp(enemy.pz, enemy.z, alpha));
      foe.sight.copy(foe.middle).sub(camera.position).normalize();
    }
    for (const foe of this.foes) {
      foe.need = MathUtils.damp(foe.need, foe.seen ? 1 : 0, foe.seen ? YIELDS : RETURNS, dt);
      if (!foe.seen && foe.need < 0.01) foe.need = foe.id = 0;
    }
    this.ground(dt, root, player, telegraphs);
  }

  /** The open world has the same attack geometry but no local enemy simulation. */
  ground(dt: number, root: Vector3, player: { x: number; z: number; threatId: number }, telegraphs: readonly Sign[]): void {
    this.root.copy(root);
    const danger = player.threatId !== 0 || telegraphs.some((field) => field.duration - field.time < LAST && threatens(field, player));
    this.calm = MathUtils.damp(this.calm, danger ? 0 : 1, danger ? MINDS : FORGETS, dt);
    this.light = lerp(LIGHT.danger, LIGHT.free, this.calm);
  }

  /** Thins the ink of a rung. `near` is what stays of it right beside him, `reach` how many metres it sticks out from its middle. */
  veil(rung: Float64Array, near: number, reach = 0): void {
    spot.set((rung[1] + rung[4]) / 2, (rung[2] + rung[5]) / 2, (rung[3] + rung[6]) / 2);
    let stays = lerp(near, 1, smooth(NEAR.from, NEAR.to, Math.hypot(spot.x - this.root.x, spot.z - this.root.z)));
    for (const { half, middle, need, radius, sight, stays: left } of this.foes) {
      if (need === 0) continue;
      const x = rung[1] / 2 + rung[4] / 2 - middle.x;
      const y = rung[2] / 2 + rung[5] / 2 - middle.y;
      const z = rung[3] / 2 + rung[6] / 2 - middle.z;
      const behind = x * sight.x + y * sight.y + z * sight.z;
      if (behind > radius) continue;
      spot.set(x - sight.x * behind, y - sight.y * behind, z - sight.z * behind);
      const beside = Math.max(0, Math.abs(spot.dot(this.right)) - radius - reach);
      const above = Math.max(0, Math.abs(spot.dot(this.up)) - half - reach);
      stays = Math.min(stays, 1 - need * (1 - left) * (1 - smooth(0, BESIDE, Math.hypot(beside, above))));
    }
    rung[RUNG.ink] *= stays;
  }

  /** The same for a picture that is about to be drawn, and no more light than there may be. */
  dim(print: Print, near: number): void {
    one[RUNG.ink] = 1;
    centre.copy(print.at).addScaledVector(print.way, (0.5 - print.root) * print.size);
    centre.toArray(one, 1);
    centre.toArray(one, 4);
    this.veil(one, near, print.size * 0.35);
    print.cover *= one[RUNG.ink];
    print.fill = Math.min(this.light, print.fill * one[RUNG.ink]);
    print.seams = Math.min(this.light, print.seams * one[RUNG.ink]);
  }
}
