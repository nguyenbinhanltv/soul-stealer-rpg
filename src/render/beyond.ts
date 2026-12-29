/**
 * Sát Khí, what he feels coming from beyond the edge of the picture: who is about to strike from there, who is left of a
 * wave, and where an arrow has to stand to point at them without anything lying over it.
 */
import { Matrix4, Vector4, type PerspectiveCamera, type Vector2, type Vector3 } from 'three';
import { TICK } from '../game/config';
import type { AttackId, SimState } from '../game/types';

/** As many arrows at once, and as many of a wave when it is time to say where they are. */
export const MOST = 5;
export const LAST_FEW = 3;
/** Whoever has an arrow keeps it until this much of the half picture lies between him and the edge, so nobody flickers on it. */
const SLACK = 0.06;
/** The same for whoever comes out from under a panel, in pixels. */
const MARGIN = 14;
/** Eyes are drawn to the middle of a body, or to this height of a tall one. */
const CHEST = 1.2;
/** A bolt that will pass him by more than this many metres is none of his business. */
const MISSES = 2.2;
/** These hurt nobody: a web that is being spun, the mist that comes down round the fox, her leap aside. */
const HARMLESS: ReadonlySet<AttackId | null> = new Set(['spin', 'veil', 'flit']);
/** Pixels between two arrows, as a share of their size, and how often they make room for each other. */
const APART = 1.15;
const ROUNDS = 4;

export interface Point {
  x: number;
  y: number;
}

/** Part of the interface, in pixels from the upper left corner of the picture. */
export interface Panel {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Somebody beyond the edge. `due` runs from 0 to 1, which is when the blow falls; `left` are the seconds until then. */
export interface Threat {
  id: number;
  x: number;
  y: number;
  z: number;
  /** Nothing to fear yet: one of the last of a wave. */
  faint: boolean;
  due: number;
  left: number;
}

/** The picture as the camera has it, for asking whether something is in it and which way it lies if not. */
export class Sight {
  private readonly lens = new Matrix4();
  private readonly home = new Vector4();
  private readonly there = new Vector4();
  private aspect = 1;
  private width = 1;
  private height = 1;
  private panels: readonly Panel[] = [];

  /** Once a frame. `root`: where the ronin stands; `size`: of the picture, in pixels; `panels`: what lies over it. */
  look(camera: PerspectiveCamera, root: Vector3, size: Vector2, panels: readonly Panel[]): void {
    this.width = size.x;
    this.height = size.y;
    this.panels = panels;
    this.lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.home.set(root.x, root.y + 1, root.z, 1).applyMatrix4(this.lens);
    this.aspect = camera.aspect;
  }

  /** Beyond the edge, or under a panel or a thumb. `known`: it has an arrow already, and keeps it until it is well inside. */
  isBeyond(x: number, y: number, z: number, known = false): boolean {
    const { there } = this;
    there.set(x, y, z, 1).applyMatrix4(this.lens);
    const edge = known ? 1 - SLACK : 1;
    if (there.w <= 0 || Math.abs(there.x) > there.w * edge || Math.abs(there.y) > there.w * edge) return true;
    const px = (there.x / there.w + 1) * 0.5 * this.width;
    const py = (1 - there.y / there.w) * 0.5 * this.height;
    const margin = known ? MARGIN : 0;
    return this.panels.some(({ left, top, right, bottom }) => px > left - margin && px < right + margin && py > top - margin && py < bottom + margin);
  }

  /**
   * Which way it lies from the ronin in the picture, clockwise from straight up. A straight line over the water is a
   * straight line in the picture, so this holds for whoever stands behind the camera as well.
   */
  wayTo(x: number, y: number, z: number): number {
    const { home, there } = this;
    there.set(x, y, z, 1).applyMatrix4(this.lens);
    return Math.atan2((there.x * home.w - home.x * there.w) * this.aspect, there.y * home.w - home.y * there.w);
  }

  /** Where he is himself, in pixels from the upper left corner. */
  whereHeIs(out: Point): Point {
    const { height, home, width } = this;
    out.x = (home.x / home.w + 1) * 0.5 * width;
    out.y = (1 - home.y / home.w) * 0.5 * height;
    return out;
  }
}

/**
 * Everybody beyond the edge who has to be pointed at, the most urgent first. `beyond` says who that is; `share` is how much of the
 * present tick has passed for the enemies.
 */
export function threatsOf(sim: Readonly<SimState>, share: number, beyond: (x: number, y: number, z: number, id: number) => boolean, found: Threat[] = []): Threat[] {
  const { duel, enemies, phase, player, projectiles, wave } = sim;
  found.length = 0;
  if (phase !== 'playing') return found;
  const alive = duel ? enemies.reduce((sum, { anim }) => sum + (anim === 'death' ? 0 : 1), 0) : 0;
  const few = duel ? alive <= LAST_FEW : wave.phase === 'fighting' && wave.remaining <= LAST_FEW;
  for (const enemy of enemies) {
    const { anim, animDuration, animTime, attack, bornOf, height, id, kneels, px, pz, py } = enemy;
    const strikes = (anim === 'windup' || anim === 'attack') && !HARMLESS.has(attack);
    if (anim === 'death' || kneels > 0 || !(strikes || (few && bornOf === 0))) continue;
    // An arrow would tell which of the foxes is real.
    if (anim === 'attack' && attack === 'maze') continue;
    const x = px + (enemy.x - px) * share;
    const y = py + (enemy.y - py) * share + Math.min(height / 2, CHEST);
    const z = pz + (enemy.z - pz) * share;
    if (!beyond(x, y, z, id)) continue;
    const left = anim === 'windup' ? Math.max(0, animDuration - animTime + TICK * (1 - share)) : 0;
    found.push({ id, x, y, z, faint: !strikes, due: strikes && animDuration > 0 ? 1 - left / animDuration : 0, left: strikes ? left : Infinity });
  }
  // What has left the hand of its owner goes on under his name until it can be seen.
  for (const { ownerId, vx, vz, x, y, z } of projectiles) {
    const dx = player.x - x;
    const dz = player.z - z;
    const speed = Math.hypot(vx, vz);
    if (speed === 0 || dx * vx + dz * vz <= 0 || Math.abs(dx * vz - dz * vx) > MISSES * speed || !beyond(x, y, z, ownerId)) continue;
    const bolt: Threat = { id: ownerId, x, y, z, faint: false, due: 1, left: 0 };
    const known = found.findIndex(({ id }) => id === ownerId);
    if (known < 0) found.push(bolt);
    else if (found[known].left > 0) found[known] = bolt;
  }
  if (found.length > 1) found.sort((a, b) => a.left - b.left);
  if (found.length > MOST) found.length = MOST;
  return found;
}

/** He is told of this many who are out of sight. */
const NEAREST = 3;

/** Which way the nearest of those lie whom he cannot see, in sixteenths of a turn clockwise from the top of the picture. */
export function waysTo({ enemies, player }: Pick<Readonly<SimState>, 'enemies' | 'player'>, sight: Pick<Sight, 'isBeyond' | 'wayTo'>): number[] {
  const hidden = enemies
    // Nor is he told which of the foxes is real.
    .filter(({ anim, attack, height, x, y, z }) => anim !== 'death' && !(anim === 'attack' && attack === 'maze') && sight.isBeyond(x, y + Math.min(height / 2, CHEST), z))
    .map(({ height, x, y, z }) => ({ far: Math.hypot(x - player.x, z - player.z), way: sight.wayTo(x, y + Math.min(height / 2, CHEST), z) }))
    .sort((a, b) => a.far - b.far)
    .slice(0, NEAREST);
  return [...new Set(hidden.map(({ way }) => (Math.round((way * 8) / Math.PI) + 16) % 16))];
}

/** How far from `from`, going along (dirX, dirY) on the screen, an arrow of this radius may go before it leaves the picture or gets under a panel. */
export function reachOf(from: Point, dirX: number, dirY: number, width: number, height: number, radius: number, panels: readonly Panel[]): number {
  const towards = (at: number, dir: number, low: number, high: number) => (Math.abs(dir) < 1e-6 ? Infinity : ((dir > 0 ? high : low) - at) / dir);
  let reach = Math.min(towards(from.x, dirX, radius, width - radius), towards(from.y, dirY, radius, height - radius));
  for (const { left, top, right, bottom } of panels) {
    if (right <= left || bottom <= top) continue;
    // Enters a side when it goes in, leaves at the other.
    const span = (at: number, dir: number, low: number, high: number): readonly [number, number] => {
      if (Math.abs(dir) < 1e-6) return at > low && at < high ? [-Infinity, Infinity] : [Infinity, -Infinity];
      const a = (low - at) / dir;
      const b = (high - at) / dir;
      return a < b ? [a, b] : [b, a];
    };
    const [inX, outX] = span(from.x, dirX, left - radius, right + radius);
    const [inY, outY] = span(from.y, dirY, top - radius, bottom + radius);
    const enters = Math.max(inX, inY);
    // One he stands under himself cannot be avoided.
    if (enters > 0 && enters < Math.min(outX, outY)) reach = Math.min(reach, enters);
  }
  return Math.max(0, reach);
}

/** Turns arrows of this size that would lie on top of each other apart. `angles` is changed in place; `reachAt` says how many pixels away one stands. */
export function spread(angles: number[], size: number, reachAt: (angle: number) => number, order: number[] = []): void {
  if (angles.length < 2) return;
  const widest = Math.PI / angles.length;
  order.length = angles.length;
  for (let i = 0; i < angles.length; i++) order[i] = i;
  order.sort((a, b) => angles[a] - angles[b]);
  for (let round = 0; round < ROUNDS; round++) {
    for (let i = 0; i < order.length; i++) {
      const a = order[i];
      const b = order[(i + 1) % order.length];
      if (a === b) return;
      // The closer they stand to him, the further they have to turn.
      const gap = Math.min((size * APART) / Math.max(1, Math.min(reachAt(angles[a]), reachAt(angles[b]))), widest);
      const between = angles[b] - angles[a] + (i + 1 === order.length ? Math.PI * 2 : 0);
      if (between >= gap) continue;
      angles[a] -= (gap - between) / 2;
      angles[b] += (gap - between) / 2;
    }
  }
}
