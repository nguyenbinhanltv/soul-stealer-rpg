/**
 * The nine tails of the fox. Each is a brush of five bones that hang from her hips. They are spread like a fan, over whatever is left of
 * them, and laid link by link where the pose wants them; every link gives in a little later than the one before it.
 */
import { Euler, MathUtils, Matrix4, Quaternion, Vector3, type Object3D } from 'three';
import { FOX } from '../../game/config';
import type { FoxAnchors, TailFire } from '../contracts';

const COUNT = FOX.tails;
const LINKS = 5;
/** In which order they go out: from the outside in, and the one in the middle last. */
const GOES = [0, 8, 1, 7, 2, 6, 3, 5, 4] as const;
/** How many have to be left for each of them to be there. */
const RANKS = GOES.map((_, tail) => COUNT - GOES.indexOf(tail as (typeof GOES)[number]));
/** Seconds in which one goes out. */
const WITHERS = 0.55;
/** What pulls a link to its place, how little of that the last link has, and how much of a swing is lost. */
const PULL = 210;
const LOOSE = 0.62;
const DAMPED = 0.62;
/** The share of a turn of the body in which the root stays behind, and how much more each link does. */
const DRAG = { root: 0.3, link: 0.14 };
/** How low the middle of a tail may lie over the pond, in metres. */
const FLOOR = 0.09;
/** A blow with one: seconds in which it comes over her head, lies there, and is drawn in again; and how much longer it is by then. */
const WHIP = { comes: 0.17, lies: 0.2, back: 0.32, longer: 3.55 };
/** Angles of its links once it has come down: up out of her rump, over her head, and flat on the ground. */
const DOWN = [2.62, 3.12, 3.5, 3.66, 3.34] as const;

const smooth = MathUtils.smoothstep;
const lerp = MathUtils.lerp;

/** Room for the fires of everybody who has such tails. Whoever wears them says where they are. */
export function foxAnchors(): FoxAnchors {
  const fires = (foxes: number): TailFire[] => Array.from({ length: foxes * COUNT }, () => ({ at: new Vector3(), size: 0 }));
  return { present: false, angry: 1, own: fires(1), shades: fires(Math.max(...FOX.maze.counts) - 1), soul: fires(1) };
}

/** Which of them goes out when so many are left. */
export const tailThatLeaves = (left: number): number => GOES[Math.min(COUNT - 1, COUNT - 1 - left)];

/** How they are held, in radians. */
export interface Fan {
  /** From the middle to the outermost of nine, and how far they lie round her instead of away from her. */
  spread: number;
  wrap: number;
  /** Above the ground at the root, how much further up each link points, and how much lower the outer ones are held. */
  lift: number;
  curl: number;
  droop: number;
  /** How far they swing by themselves, and how fast. */
  sway: number;
  beat: number;
}

/** One that comes down over her head: which way, as seen by her, and seconds until it does. */
export interface Blow {
  aside: number;
  left: number;
}

const turnTo = new Euler(0, 0, 0, 'YXZ');
/** The way back and up, `aside` to her left. */
const headed = (aside: number, up: number, out: Quaternion) => out.setFromEuler(turnTo.set(up, -aside, 0));

class Link {
  aside = 0;
  up = 0;
  asideSpeed = 0;
  upSpeed = 0;
  /** Out of the direction it has in the file. */
  readonly unturned = new Quaternion();
  readonly home = new Vector3();

  constructor(readonly bone: Object3D) {
    this.home.copy(bone.position);
  }

  ease(aside: number, up: number, dt: number, pull: number): void {
    const loss = 2 * DAMPED * Math.sqrt(pull);
    this.asideSpeed += ((aside - this.aside) * pull - this.asideSpeed * loss) * dt;
    this.upSpeed += ((up - this.up) * pull - this.upSpeed * loss) * dt;
    this.aside += this.asideSpeed * dt;
    this.up += this.upSpeed * dt;
  }

  put(aside: number, up: number): void {
    this.aside = aside;
    this.up = up;
    this.asideSpeed = this.upSpeed = 0;
  }
}

const inverse = new Matrix4();
const hipsAt = new Matrix4();
const parent = new Quaternion();
const wanted = new Quaternion();
const spot = new Vector3();
const way = new Vector3();

export class Tails {
  /** Where their fires burn, in the world, and how large each of them is, 0 to 1. */
  readonly tips = Array.from({ length: COUNT }, () => new Vector3());
  readonly sizes = new Float32Array(COUNT).fill(1);
  private readonly hips: Object3D;
  private readonly tails: Link[][];
  /** Place in the fan, -1 to 1. */
  private readonly places = Array.from({ length: COUNT }, (_, tail) => (tail / (COUNT - 1)) * 2 - 1);
  private readonly length: number;
  private facing = 0;

  /** `model` stands as it does in the file. */
  constructor(private readonly model: Object3D) {
    const part = (name: string) => {
      const found = model.getObjectByName(name);
      if (!found) throw new Error(`The fox has nothing called "${name}"`);
      return found;
    };
    this.hips = part('hips');
    model.updateMatrixWorld(true);
    const from = new Vector3();
    const to = new Vector3();
    this.tails = this.places.map((_, tail) => {
      const links = Array.from({ length: LINKS }, (_, i) => new Link(part(`tail_${tail}_${i}`)));
      links[0].bone.getWorldPosition(from);
      links[1].bone.getWorldPosition(to);
      to.sub(from).normalize();
      // They are straight in the file, so one look at each will do.
      headed(Math.atan2(to.x, -to.z), Math.asin(to.y), wanted).invert();
      for (const link of links) link.unturned.copy(wanted).multiply(link.bone.getWorldQuaternion(new Quaternion()));
      return links;
    });
    this.length = this.tails[0][1].home.length();
  }

  /** All of them are where they belong at once. */
  settle(fan: Readonly<Fan>, facing: number, left: number): void {
    this.facing = facing;
    this.tails.forEach((links, tail) => {
      this.sizes[tail] = left >= RANKS[tail] ? 1 : 0;
      this.places[tail] = this.placeOf(tail, left);
      links.forEach((link, i) => link.put(this.asideOf(fan, tail, i, 0, left), this.upOf(fan, tail, i, 0)));
    });
  }

  /**
   * After the body has taken its pose. `left` of them are still there, and `grown` says how many have come up by now, 0 to 1.
   * `floor` is the height of the pond as seen from her feet.
   */
  update(dt: number, time: number, fan: Readonly<Fan>, facing: number, left: number, grown: number, floor: number, blows: readonly Blow[]): void {
    const { model, sizes, tails, tips } = this;
    const turned = Math.atan2(Math.sin(facing - this.facing), Math.cos(facing - this.facing));
    this.facing = facing;
    const step = Math.min(dt, 1 / 20);
    this.hips.updateWorldMatrix(true, false);
    hipsAt.multiplyMatrices(inverse.copy(model.matrixWorld).invert(), this.hips.matrixWorld);
    tails.forEach((links, tail) => {
      const rank = RANKS[tail];
      const there = left >= rank ? smooth(grown * 1.35, ((rank - 1) / COUNT) * 0.95, ((rank - 1) / COUNT) * 0.95 + 0.38) : 0;
      sizes[tail] = there < sizes[tail] ? Math.max(there, sizes[tail] - dt / WITHERS) : there;
      this.places[tail] += (this.placeOf(tail, left) - this.places[tail]) * (1 - Math.exp(-4 * dt));
      const blow = this.blowOf(tail, left, blows);
      const since = blow ? -blow.left : 0;
      const drawn = blow ? 1 - smooth(since, WHIP.lies, WHIP.lies + WHIP.back) : 0;
      let longer = 1;
      parent.setFromRotationMatrix(hipsAt);
      spot.copy(links[0].home).applyMatrix4(hipsAt);
      links.forEach((link, i) => {
        link.aside += turned * (DRAG.root + DRAG.link * i);
        link.ease(this.asideOf(fan, tail, i, time, left), this.upOf(fan, tail, i, time), step, PULL / (1 + LOOSE * i));
        if (blow && since > -WHIP.comes && drawn > 0) {
          // The root goes first, and the tip cracks.
          const over = smooth(since, -WHIP.comes + 0.014 * i, 0) ** 1.4 * drawn;
          link.put(lerp(link.aside, -blow.aside, Math.min(1, over * 1.6)), lerp(link.up, DOWN[i], over));
          longer = 1 + WHIP.longer * over;
        }
        const reach = this.length * longer * sizes[tail];
        headed(link.aside, link.up, wanted);
        way.set(0, 0, -reach).applyQuaternion(wanted);
        if (spot.y + way.y < floor + FLOOR) {
          // It lies on the water rather than in it.
          const up = Math.asin(MathUtils.clamp((floor + FLOOR - spot.y) / Math.max(1e-3, reach), -1, 1));
          headed(link.aside, Math.cos(link.up) < 0 ? Math.PI - up : up, wanted);
          way.set(0, 0, -reach).applyQuaternion(wanted);
        }
        spot.add(way);
        wanted.multiply(link.unturned);
        link.bone.quaternion.copy(parent.invert()).multiply(wanted);
        if (i > 0) link.bone.position.copy(link.home).multiplyScalar(longer);
        parent.copy(wanted);
      });
      links[0].bone.scale.setScalar(Math.max(1e-3, sizes[tail]));
      tips[tail].copy(spot).applyMatrix4(model.matrixWorld);
    });
  }

  /** Sends a jolt through one of them. */
  flick(tail: number, up: number): void {
    this.tails[tail].forEach((link, i) => (link.upSpeed += up * (0.4 + 0.3 * i)));
  }

  /** One of those that are left, by its number from one side to the other. */
  standing(number: number, left: number): number {
    const standing = RANKS.flatMap((rank, tail) => (rank <= left ? [tail] : []));
    return standing.length > 0 ? standing[number % standing.length] : COUNT >> 1;
  }

  private placeOf(tail: number, left: number): number {
    const before = RANKS.filter((rank, other) => other < tail && rank <= left).length;
    if (RANKS[tail] > left) return this.places[tail];
    return left > 1 ? (before / (left - 1)) * 2 - 1 : 0;
  }

  private blowOf(tail: number, left: number, blows: readonly Blow[]): Blow | null {
    let next: Blow | null = null;
    blows.forEach((blow, i) => {
      // From one side to the other, whichever side the blows begin on.
      const share = blows.length > 1 ? i / (blows.length - 1) : 0.5;
      const across = blows[0].aside > blows[blows.length - 1].aside ? share : 1 - share;
      if (this.standing(Math.round(across * (left - 1)), left) !== tail) return;
      if (-blow.left > WHIP.lies + WHIP.back) return;
      // Whoever has to strike twice does it one after the other.
      if (!next || -next.left > WHIP.lies * 0.5) next = blow;
    });
    return next;
  }

  private asideOf({ beat, spread, sway, wrap }: Fan, tail: number, link: number, time: number, left: number): number {
    const u = this.places[tail];
    const room = lerp(0.3, 1, (left - 1) / (COUNT - 1));
    return u * spread * room * (1 + 0.1 * link) + u * wrap * (link / (LINKS - 1)) + sway * Math.sin(time * beat * 0.83 + tail * 1.7 - link * 0.85) * (0.35 + 0.22 * link);
  }

  private upOf({ beat, curl, droop, lift, sway }: Fan, tail: number, link: number, time: number): number {
    const u = this.places[tail];
    return lift - droop * u * u + curl * link + sway * Math.sin(time * beat + tail * 2.3 - link * 0.95) * (0.3 + 0.2 * link);
  }
}
