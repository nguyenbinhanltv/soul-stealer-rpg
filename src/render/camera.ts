/** Follow camera: a fixed three-quarter view with gentle lead, boss framing and a low title shot. */
import { MathUtils, Vector3, type PerspectiveCamera } from 'three';
import { placeOf } from '../game/army';
import type { Site } from '../game/workshops/types';
import { firstLesson } from '../game/workshops/minds';
import { ARMY, GIANT, ZONE_PAUSE } from '../game/config';
import type { EnemyKind, EnemyState, SimState } from '../game/types';
import type { FrameInfo, PlayerAnchors } from './contracts';
import { Entrance, hasEntrance, stage, towards } from './entrance';
import { Finale } from './finale';
import { stepBack } from './recoil';
import type { Shot } from './shot';

const PLAY: Shot = { distance: 18.5, pitch: 0.82, yaw: 0, lift: 0.9, aside: 0, fov: 30 };
const BOSS: Shot = { distance: 22, pitch: 0.78, yaw: 0, lift: 1.3, aside: 0, fov: 31 };
/** The giant stands as tall as a gatehouse at the end of the pond: further back and lower, so that his skull is in the picture as well as whoever is under his hands. */
const COLOSSUS: Shot = { distance: 24.5, pitch: 0.58, yaw: 0, lift: 1.7, aside: 0, fov: 33 };
/** Nobody is left, and he puts his sword away: close enough to see his hands. */
const HUSH: Shot = { distance: 11.5, pitch: 0.52, yaw: 0, lift: 1.05, aside: 0, fov: 30 };
/** The same with his crane above him, which wants to be in the picture. */
const HUSH_WINGED: Shot = { distance: 14.2, pitch: 0.55, yaw: 0, lift: 1.6, aside: 0, fov: 30 };
/** A ghost gate stands at the rim and is as tall as a house, so a little of that. */
const GATE: Shot = { distance: 20, pitch: 0.76, yaw: 0, lift: 1.2, aside: 0, fov: 31 };
const TITLE: Shot = { distance: 8.2, pitch: 0.075, yaw: 0.42, lift: 1.62, aside: 0.26, fov: 32 };
/** A new season is seen from further back and lower down, trees and all. */
const SEASON: Shot = { distance: 27, pitch: 0.56, yaw: 0, lift: 1.4, aside: 0, fov: 33 };
/** How far it follows the ronin meanwhile, on an upright phone and on a wide screen. */
const SEASON_SHARE = { narrow: 0.8, wide: 0.4 };
const CRAFT: Record<Site, Shot> = {
  paper: { distance: 10.75, pitch: 0.25, yaw: -0.652, lift: 1.92, aside: 0, fov: 32 },
  kiln: { distance: 7.52, pitch: 0.42, yaw: 0.37, lift: 1.17, aside: 0, fov: 30 },
  puppet: { distance: 10.53, pitch: 0.41, yaw: 0.115, lift: 1.12, aside: 0, fov: 30 },
  drum: { distance: 15.9, pitch: 0.94, yaw: -0.19, lift: 0.28, aside: 0, fov: 33 },
};
/** The ten thousand swords: further back and lower, so that the one they become has room to fall. */
const CALL: Shot = { distance: 26, pitch: 0.55, yaw: 0, lift: 3.5, aside: 0, fov: 33 };
/** How far it looks towards the place where that comes down, and how much faster it moves than usual. */
const CALL_SHARE = 0.55;
const CALL_HURRY = 1.5;
/** The maze of the fox: all who sit round the dais, and what is mirrored beneath them. */
const MAZE: Shot = { distance: 31, pitch: 0.74, yaw: 0, lift: 0.6, aside: 0, fov: 33 };
/** How far the view stays behind the ronin then, and how much faster than usual it gets there. */
export const MAZE_SHARE = 0.3;
const MAZE_HURRY = 1.7;
export const arenaShots = { play: PLAY, boss: BOSS, quiet: HUSH, gate: GATE, maze: MAZE } as const;
/** An ordeal: further back and lower, so that the eye of the storm is mirrored where he stands. */
const ORDEAL: Shot = { distance: 23, pitch: 0.66, yaw: 0, lift: 1.5, aside: 0, fov: 32 };
/** The soldiers of the night: lower, so that there are faces under the hats, and as many of them as will go into the picture. */
const MARCH: Shot = { distance: 23, pitch: 0.62, yaw: 0, lift: 1.3, aside: 0, fov: 32 };
/** How far it looks from him towards whoever of them is closest, and while they look at him; in metres at the most. */
const MARCH_SHARE = { walks: 0.34, looks: 0.5, most: 3.6 };
const MARCHERS = Math.max(...ARMY.column.map(({ behind }) => behind));
/** A page of the record: whoever is on it fills the picture. While it shows what it can do, the ground has to be seen as well. */
const PORTRAIT: Shot = { distance: 6, pitch: 0.17, yaw: 0.5, lift: 0.9, aside: 0, fov: 32 };
const DISPLAY: Shot = { distance: 13, pitch: 0.52, yaw: 0.85, lift: 0.8, aside: 0, fov: 32 };
/** Height in metres of what is on the page, where that is not the height of its body, and how wide it is for its height. */
const STATURES: Partial<Record<EnemyKind, { height: number; room: number; yaw?: number }>> = {
  wisp: { height: 2.2, room: 1.08 },
  mada: { height: 1.6, room: 1.18 },
  toad: { height: 1.3, room: 1.55 },
  spider: { height: 1.5, room: 1.7 },
  gate: { height: 5, room: 1.05 },
  dragon: { height: 3, room: 1.2, yaw: 1.05 },
  giant: { height: 7.6, room: 1, yaw: 0.2 },
  rival: { height: 2.3, room: 1.15 },
  fox: { height: 2.5, room: 1.25, yaw: 0.75 },
};
const BLADE_STATURE = { height: 2.1, room: 0.95 };
/** On an upright screen the words take the lower half, so whoever is on the page moves up by this share of the height. */
const RAISED = 0.17;
/** How far it can be turned and tilted by hand, how near and how far it goes, and how it sways by itself until then. */
const ORBIT = { low: 0.03, high: 1.15, near: 0.62, far: 1.6, sways: 0.32, every: 0.24 };
/** Metres from which a portrait is seen at the most: it is taken from low down, and further out stand the trees. */
const FARTHEST = 16;
const DEAD: Shot = { distance: 11, pitch: 0.6, yaw: 0.25, lift: 0.5, aside: 0, fov: 30 };

/** Where the ronin and the boss must stay on screen, as fractions of the half frame; the rest belongs to the HUD. */
const SAFE = { side: 0.8, top: 0.78, bottom: 0.6 };
/** Height kept in frame above the boss's feet, and how far back the camera may go to manage it. */
const BOSS_HEIGHT = 4;
const BOSS_REACH = 30;
/** The same for a gate. There is a crowd to be seen as well, so it stays closer. */
const GATE_HEIGHT = 4.4;
const GATE_REACH = 24.5;
/** The same for the giant, wherever his hands are. */
const COLOSSUS_HEIGHT = 7;
const COLOSSUS_REACH = 35;
/** The three together, for the open world. */
export const colossus = { shot: COLOSSUS, height: COLOSSUS_HEIGHT, reach: COLOSSUS_REACH } as const;
/** A leap goes this high and lands on the ronin. The camera steps back while it is wound up, so it is there in time. */
const LEAP_HEIGHT = 4.6;
const LEAP_REACH = 38;
/** How fast it follows a leap, against its usual rate. */
const LEAP_HURRY = 1.9;
/** How much further back it stands while the blade wheel turns, so that all of it and its prey can be seen. */
const WHEEL_ROOM = 0.12;
/** The same while a boss performs its art, which reaches far. */
const ART_ROOM = 0.1;
/** The same while three lotuses are open, and how far it leans towards them. */
const OFFER_ROOM = 0.08;
/** Room in front of one who rides, and how far ahead the view runs, in seconds of his way. */
const RIDE_ROOM = 0.07;
const RIDE_AHEAD = 0.2;
const OFFER_SHARE = 0.5;
/** Candidate points to look at, from close to the ronin to past the middle. */
const SHARES = [0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6];

/** The shots are composed for this shape of screen or wider; narrower ones get a wider lens and more distance. */
const COMPOSED_ASPECT = 1.45;
const NARROWEST = 0.46;

/** The last look at the last of a wave: seconds in all, until it is there and until it goes; share of the way, but no more metres than that; and how much nearer. */
const PARTING = { lasts: 1.15, comes: 0.2, goes: 0.55, share: 0.32, farthest: 1.7, nearer: 0.11 };
/** How near and how far a hand may take the camera, how far from the middle and how high it may look, and how softly it follows. */
const ROAM = { near: 1.5, far: 24, field: 12, low: 0.15, high: 5, above: 0.3, steepest: 1.5, ease: 12 };

interface Roaming {
  readonly at: Shot;
  /** Where the hand has put it. */
  readonly to: Shot;
  readonly focus: Vector3;
  readonly towards: Vector3;
}

/** He stands still with his sword on its way home or there already, and nothing else is going on. */
const isHushed = ({ enemies, offer, player, wheel }: Readonly<SimState>) =>
  (player.action === 'sheathe' || (player.home && player.action === 'idle')) && !offer && wheel.presence === 0 && !enemies.some(({ hp }) => hp > 0);

export class CameraRig {
  focusTarget = false;
  panels: readonly import('./beyond').Panel[] = [];
  private readonly subject = new Vector3();
  private avoidance = 0;
  /** Scales shake. The player says how much of it there is. */
  shakeScale = 1;
  /** Whether it may leave him, for an entrance, a last stroke or a new season. */
  looks = true;
  /** A share of its distance that it stands farther off for now, or below zero closer. */
  apart = 0;

  private readonly shot: Shot = { ...TITLE };
  private readonly focus = new Vector3(0, TITLE.lift, 0);
  private readonly target = new Vector3();
  private readonly punch = new Vector3();
  /** A share of its distance that it goes back for so many seconds after a blow, and how long ago that was. */
  private readonly recoil = { back: 0, seconds: 1, age: 1 };
  /** Eased offset from the ronin towards what he is running to or fighting. */
  private readonly lean = new Vector3();
  private readonly fit = { share: 0.35, distance: 0 };
  private readonly lens = { fov: 30, distance: 0 };
  private trauma = 0;
  private jolt = 0;
  private snapped = false;
  /** What a hand has done to the view of a page, and 1 as long as none has touched it. */
  private readonly orbit = { yaw: 0, pitch: 0, zoom: 1, sway: 1 };
  private readonly page: Shot = { ...PORTRAIT };
  /** Whoever is on the page shows what it does, which is seen from above. */
  private acting = false;
  private raised = 0;
  /** The last look at the last of a wave: where he fell, and for how long that has been so. */
  private readonly parting = { x: 0, z: 0, age: PARTING.lasts };
  /** Seconds left of the look at a new season. */
  private beheld = 0;
  /** The entrance a boss makes, and the shot of it. */
  private rising: Entrance | null = null;
  /** The last stroke against one, seen from the side. */
  private finale: Finale | null = null;
  private readonly scene: Shot = { ...TITLE };
  /** What is drawn in the end: the shot and the point looked at, mixed with those of an entrance. */
  private readonly view: Shot = { ...TITLE };
  private readonly eye = new Vector3();
  /** A hand has the camera, and he no longer. */
  private roaming: Roaming | null = null;

  constructor(private readonly camera: PerspectiveCamera) {}

  /** 0.2 is a tap, 0.6 a heavy impact. Adds up and saturates at 1. */
  shake(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount);
    this.jolt = Math.max(this.jolt, amount);
  }

  /** The hardest shake since this was last asked. */
  takeJolt(): number {
    const { jolt } = this;
    this.jolt = 0;
    return jolt;
  }

  /** Nudges the view along a direction on the ground. */
  kick(dirX: number, dirZ: number, amount: number): void {
    this.punch.x += dirX * amount;
    this.punch.z += dirZ * amount;
  }

  /** Goes back by a share of its distance, quickly, and comes forward again. */
  recede(back: number, seconds: number): void {
    Object.assign(this.recoil, { back, seconds, age: 0 });
  }

  /** Steps back for a while, unless motion is to be kept low. */
  behold(seconds: number): void {
    if (this.looks) this.beheld = seconds;
  }

  /** Goes a little way towards the last of a wave, and a little nearer, and lets go again. */
  linger(x: number, z: number): void {
    Object.assign(this.parting, { x, z, age: 0 });
  }

  /** Leaves the ronin for a moment and shows how a boss rises, unless motion is to be kept low. Says whether it does. */
  present(id: number, kind: EnemyKind): boolean {
    if (!this.looks || !hasEntrance(kind)) return false;
    this.rising = new Entrance(id);
    return true;
  }

  /** Cuts to the last stroke against a lord, unless motion is to be kept low. He comes to a stand at (x, z). Says whether it does. */
  conclude(lord: Readonly<EnemyState>, x: number, z: number): boolean {
    if (!this.looks) return false;
    this.rising = null;
    this.finale = new Finale(lord, { x, z }, Math.max(1.05, lord.height * 0.38), this.view.yaw);
    return true;
  }

  /** As long as this holds, he cannot be seen, or has nothing left to do, and should not have to act. */
  get presenting(): boolean {
    return (this.rising?.stays ?? false) || (this.finale?.stays ?? false);
  }

  /** Goes back to him at once. */
  dismiss(): void {
    this.rising?.leave();
    this.finale?.leave();
  }

  /** Gives the camera away, from where it stands, for as long as the game waits; and takes it back. */
  roam(on: boolean): void {
    const { eye, view } = this;
    this.roaming = on ? { at: { ...view }, to: { ...view }, focus: eye.clone(), towards: eye.clone() } : null;
  }

  /** How far it is to what the camera looks at. */
  get reach(): number {
    return this.roaming?.at.distance ?? this.view.distance;
  }

  /** Moves what is looked at, in shares of the height of the picture: to the right, and up or, seen from above, away. */
  drift(right: number, up: number): void {
    const { roaming } = this;
    if (!roaming) return;
    const { to, towards } = roaming;
    const size = 2 * to.distance * Math.tan(MathUtils.degToRad(to.fov / 2));
    const steep = Math.sin(Math.max(0, to.pitch));
    towards.x += (Math.cos(to.yaw) * right - Math.sin(to.yaw) * up * steep) * size;
    towards.z += (-Math.sin(to.yaw) * right - Math.cos(to.yaw) * up * steep) * size;
    towards.y = MathUtils.clamp(towards.y + up * Math.cos(to.pitch) * size, ROAM.low, ROAM.high);
    const away = Math.hypot(towards.x, towards.z);
    if (away > ROAM.field) {
      towards.x *= ROAM.field / away;
      towards.z *= ROAM.field / away;
    }
  }

  /** Turns the page about, in radians, or the camera about whatever it looks at. */
  turn(yaw: number, pitch: number): void {
    if (this.roaming) {
      this.roaming.to.yaw += yaw;
      this.roaming.to.pitch += pitch;
      return;
    }
    const { orbit } = this;
    orbit.yaw += yaw;
    orbit.pitch = MathUtils.clamp(orbit.pitch + pitch, -1, 1);
    orbit.sway = 0;
  }

  /** Goes nearer (below 1) or further away. */
  approach(factor: number): void {
    if (this.roaming) {
      this.roaming.to.distance = MathUtils.clamp(this.roaming.to.distance * factor, ROAM.near, ROAM.far);
      return;
    }
    this.orbit.zoom = MathUtils.clamp(this.orbit.zoom * factor, ORBIT.near, ORBIT.far);
  }

  /** A new page is seen from the front. */
  face(): void {
    Object.assign(this.orbit, { yaw: 0, pitch: 0, zoom: 1, sway: 1 });
  }

  /** Jumps to the current shot instead of easing into it. */
  snap(): void {
    this.snapped = false;
  }

  update(frame: FrameInfo, sim: Readonly<SimState>, anchors: PlayerAnchors, curtain?: Vector3): void {
    const { dt, time } = frame;
    if (this.roaming) {
      this.wander(this.roaming, dt);
      return;
    }
    this.beheld = sim.phase === 'playing' ? Math.max(0, this.beheld - frame.simDt) : 0;
    const boss = sim.boss ? sim.enemies.find((e) => e.id === sim.boss?.enemyId) : undefined;
    const gate = boss ? undefined : sim.enemies.find((e) => e.kind === 'gate');
    const strays = sim.phase === 'playing' && (sim.fox?.maze?.dens.some(({ gone }) => gone < 0) ?? false);
    const army = sim.phase === 'playing' && !boss && !gate && sim.army && sim.army.waits <= 0 && sim.army.wave === sim.wave.number ? sim.army : null;
    const want = sim.phase === 'gallery' ? this.open(sim, time) : sim.phase === 'title' ? TITLE : sim.phase === 'dead' ? DEAD : sim.myriad.active ? CALL : strays ? MAZE : boss ? (boss.kind === 'giant' ? COLOSSUS : BOSS) : gate ? GATE : sim.ordeal && sim.ordeal.phase !== 'passes' ? ORDEAL : army ? MARCH : this.beheld > 0 ? SEASON : this.looks && isHushed(sim) ? (sim.crane.phase === 'away' ? HUSH : HUSH_WINGED) : PLAY;
    const damp = (from: number, to: number, rate: number) => (this.snapped ? MathUtils.damp(from, to, rate, dt) : to);

    this.fitLens(want);
    const { fov } = this.lens;
    const drawing = boss?.attack === 'art' ? ART_ROOM : 0;
    let distance = this.lens.distance * (sim.phase === 'playing' ? 1 + Math.max(drawing, sim.offer ? OFFER_ROOM : 0, sim.player.action === 'ride' ? RIDE_ROOM : 0, WHEEL_ROOM * sim.wheel.presence) : 1);
    let leanX = 0;
    let leanZ = 0;
    const leaping = boss?.attack === 'leap' && (boss.anim === 'windup' || boss.anim === 'attack');
    if (sim.phase === 'playing') {
      // One Flash and Xuyên Vân are too fast to look ahead of.
      const ahead = sim.player.action === 'issen' || sim.player.action === 'thrust' ? 0 : sim.player.action === 'ride' ? RIDE_AHEAD : 0.16;
      leanX = sim.player.vx * ahead;
      leanZ = sim.player.vz * ahead;
      const { myriad } = sim;
      if (myriad.active) {
        leanX = (myriad.x - anchors.root.x) * CALL_SHARE;
        leanZ = (myriad.z - anchors.root.z) * CALL_SHARE;
      }
      if (sim.offer) {
        const { lotuses } = sim.offer;
        for (const { x, z } of lotuses) {
          leanX += ((x - anchors.root.x) / lotuses.length) * OFFER_SHARE;
          leanZ += ((z - anchors.root.z) / lotuses.length) * OFFER_SHARE;
        }
      }
      if (strays && !myriad.active) {
        leanX = -anchors.root.x * (1 - MAZE_SHARE);
        leanZ = -anchors.root.z * (1 - MAZE_SHARE);
      } else if (boss && !myriad.active) {
        const towers = boss.kind === 'giant';
        const { x: standsX, z: standsZ } = towers ? GIANT.home : boss;
        const dx = standsX - anchors.root.x;
        const dz = standsZ - anchors.root.z;
        // Halfway there it is highest. Past that point it is where it is.
        const ahead = boss.anim === 'windup' ? 0.5 : 1;
        const rising = boss.anim === 'windup' || boss.animTime < boss.animDuration / 2;
        if (towers) this.frameBoth(COLOSSUS, COLOSSUS_HEIGHT, COLOSSUS_REACH, dx, dz, distance, null);
        else this.frameBoth(BOSS, BOSS_HEIGHT, leaping ? LEAP_REACH : BOSS_REACH, dx, dz, distance, leaping ? { x: dx * ahead, z: dz * ahead, height: rising ? LEAP_HEIGHT : boss.y } : null);
        distance = this.fit.distance;
        leanX += dx * this.fit.share;
        leanZ += dz * this.fit.share;
      } else if (gate && !myriad.active) {
        const dx = gate.x - anchors.root.x;
        const dz = gate.z - anchors.root.z;
        this.frameBoth(GATE, GATE_HEIGHT, GATE_REACH, dx, dz, distance, null);
        distance = this.fit.distance;
        leanX += dx * this.fit.share;
        leanZ += dz * this.fit.share;
      } else if (army && !myriad.active) {
        const { x, z } = anchors.root;
        const behind = army.at - x * Math.sin(army.heading) - z * Math.cos(army.heading);
        const closest = placeOf(army, MathUtils.clamp(behind, 0, MARCHERS), 0);
        const dx = closest.x - x;
        const dz = closest.z - z;
        const share = Math.min(army.gazes >= 0 ? MARCH_SHARE.looks : MARCH_SHARE.walks, MARCH_SHARE.most / Math.max(1, Math.hypot(dx, dz)));
        leanX += dx * share;
        leanZ += dz * share;
      }
    }
    if (this.focusTarget && want === PLAY && !sim.offer) {
      const id = sim.player.threatId > 0 ? sim.player.threatId : sim.lockId;
      const target = id && sim.enemies.find(foe => foe.id === id);
      if (target) {
        const dx = target.x - anchors.root.x, dz = target.z - anchors.root.z;
        const gap = Math.hypot(dx, dz);
        const share = Math.min(this.camera.aspect < 1 ? 0.36 : 0.24, 2.6 / Math.max(1, gap));
        leanX += dx * share;
        leanZ += dz * share;
        distance *= 1 + MathUtils.smoothstep(gap, 4, 12) * 0.18;
      }
    }
    // Slower than the ronin himself, so a leaping boss does not yank the view along.
    this.lean.x = damp(this.lean.x, leanX, 3.2);
    this.lean.z = damp(this.lean.z, leanZ, 3.2);
    const calling = want === CALL ? CALL_HURRY : want === MAZE ? MAZE_HURRY : 1;
    const hurry = leaping ? LEAP_HURRY : calling;
    this.target.copy(anchors.root).add(this.lean);
    // Near the rim, look inwards a little so the pond stays in view, and much more when all of it is to be seen.
    if (sim.phase === 'playing') this.target.multiplyScalar(want === SEASON ? MathUtils.lerp(SEASON_SHARE.narrow, SEASON_SHARE.wide, MathUtils.clamp(this.camera.aspect - 0.6, 0, 1)) : 0.94);
    const shop = sim.workshop;
    // A glimpse of the opposite bank before the first lesson. It neither takes
    // input away nor runs its own clock. A cast immediately asks for PLAY.
    const landing = shop?.site && this.looks && this.shakeScale > 0 && want === PLAY &&
      sim.phase === 'playing' && firstLesson(sim.wave.number) && shop.casts.length === 0
      ? 1 - MathUtils.smootherstep(shop.clock, 29, 95) : 0;
    this.target.y = want.lift + landing * 1.08;
    this.target.z -= landing * 1.65;
    distance += landing * 6.6;
    // Keep the eight response positions above the action bar without
    // changing the aim every time a beat switches sectors. Outside the ring,
    // hand control back to the ordinary follow camera towards the bank.
    if ((want === PLAY || want === BOSS) && (shop?.site === 'drum' || shop?.site === 'puppet')) {
      const centre = (1 - MathUtils.smootherstep(Math.hypot(anchors.root.x, anchors.root.z), 4.5, 12.7)) * (1 - landing);
      const drum = shop.site === 'drum';
      const pull = centre * (want === BOSS ? .185 : .832);
      this.target.z = MathUtils.lerp(this.target.z, drum ? 1.89 : .934, pull);
      this.target.x *= 1 - pull * .62;
      const reach = (drum ? 24.83 : 21.23) * this.lens.distance / want.distance;
      distance += Math.max(0,reach-distance) * centre;
    }
    if (sim.phase === 'gallery') this.pointAt(sim);

    const yaw = sim.phase === 'title' ? want.yaw + Math.sin(time * 0.11) * 0.35 : want.yaw;
    const s = this.shot;
    s.distance = damp(s.distance, distance, 2.6 * hurry);
    s.pitch = damp(s.pitch, want.pitch - landing * .536, 2.6 * calling);
    s.yaw = damp(s.yaw, yaw, 2.6);
    s.fov = damp(s.fov, fov + landing * 5.4, 2.6 * calling);
    s.aside = damp(s.aside, this.camera.aspect > 1.2 ? want.aside : 0, 2.6);
    this.focus.x = damp(this.focus.x, this.target.x, 7);
    this.focus.y = damp(this.focus.y, this.target.y, 3);
    this.focus.z = damp(this.focus.z, this.target.z, 7);
    this.snapped = true;

    this.punch.multiplyScalar(Math.exp(-9 * dt));
    this.trauma = Math.max(0, this.trauma - dt * 1.7);
    const shake = this.trauma * this.trauma * this.shakeScale * this.enter(frame, sim);
    // Wait for the original finishing blow. Return to the ordinary follow
    // shot before the next season, without steering the player or stopping time.
    if (shop?.site && sim.phase === 'playing' && sim.wave.phase === 'cleared' && curtain && this.looks && this.shakeScale > 0) {
      const t = ZONE_PAUSE - sim.wave.timer;
      const share = MathUtils.smootherstep(t,1.58,2.68) * MathUtils.smootherstep(sim.wave.timer,.65,2);
      if (share > 0) {
        const along = shop.site === 'paper' ? (t - 1.45) * 1.14 : 0;
        this.mix(CRAFT[shop.site], share, curtain.x, curtain.z - along);
      }
    }
    const wobble = (seed: number) => Math.sin(time * 41 + seed * 17) * 0.6 + Math.sin(time * 67 + seed * 31) * 0.4;

    const { camera, eye: focus, punch, recoil, view } = this;
    recoil.age += dt;
    const far = view.distance * (1 + this.apart + stepBack(recoil.age, this.looks ? this.shakeScale : 0, recoil));
    const flat = Math.cos(view.pitch) * far;
    camera.position.set(focus.x + Math.sin(view.yaw) * flat, focus.y + Math.sin(view.pitch) * far, focus.z + Math.cos(view.yaw) * flat);
    camera.position.x += wobble(1) * shake * 0.45 + punch.x * this.shakeScale;
    camera.position.y += wobble(2) * shake * 0.35;
    camera.position.z += punch.z * this.shakeScale;
    camera.lookAt(focus.x + punch.x * this.shakeScale, focus.y, focus.z + punch.z * this.shakeScale);
    camera.rotateZ(wobble(3) * shake * 0.02);
    // Off-centre through the lens rather than by turning, so the horizon stays put.
    const width = camera.aspect * 1000;
    this.raised = damp(this.raised, sim.phase === 'gallery' && camera.aspect < 0.8 ? RAISED : 0, 2.6);
    camera.setViewOffset(width, 1000, -s.aside * width * 0.5, this.raised * 1000, width, 1000);
    if (Math.abs(camera.fov - view.fov) > 1e-3) {
      camera.fov = view.fov;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
    let shift = 0;
    if (this.focusTarget && want === PLAY && !sim.offer) {
      const id = sim.player.threatId || sim.lockId;
      const foe = id && sim.enemies.find(e => e.id === id);
      if (foe && this.panels.length) {
        const p = this.subject.set(foe.x,foe.height * .5,foe.z).project(camera);
        const x = (p.x + 1) * innerWidth * .5;
        const y = (1 - p.y) * innerHeight * .5;
        for (const box of this.panels) {
          if (x < box.left - 20 || x > box.right + 20 || y < box.top - 20 || y > box.bottom + 20) continue;
          const dy = box.top < innerHeight * .5 ? y - box.bottom - 24 : y - box.top + 24;
          if (Math.abs(dy) > Math.abs(shift)) shift = dy;
        }
        shift = MathUtils.clamp(shift / innerHeight, -.12, .12);
      }
    }
    this.avoidance = damp(this.avoidance, shift, 4);
    if (Math.abs(this.avoidance) > .0001) camera.setViewOffset(width, 1000, -s.aside * width * .5, (this.raised + this.avoidance) * 1000, width, 1000);
  }

  private wander({ at, to, focus, towards }: Roaming, dt: number): void {
    const { camera } = this;
    // Never under the water, and never quite overhead.
    to.pitch = MathUtils.clamp(to.pitch, Math.asin(MathUtils.clamp((ROAM.above - towards.y) / to.distance, -1, 1)), ROAM.steepest);
    const ease = (from: number, wanted: number) => MathUtils.damp(from, wanted, ROAM.ease, dt);
    at.yaw = ease(at.yaw, to.yaw);
    at.pitch = ease(at.pitch, to.pitch);
    at.distance = ease(at.distance, to.distance);
    focus.lerp(towards, 1 - Math.exp(-ROAM.ease * dt));
    const flat = Math.cos(at.pitch) * at.distance;
    camera.position.set(focus.x + Math.sin(at.yaw) * flat, Math.max(ROAM.above, focus.y + Math.sin(at.pitch) * at.distance), focus.z + Math.cos(at.yaw) * flat);
    camera.lookAt(focus);
    camera.clearViewOffset();
    camera.updateMatrixWorld();
  }

  /** Mixes the entrance of a boss, or its end, into the picture. Returns how much of a shake is left for the closer view. */
  private enter({ dt, simDt }: FrameInfo, { enemies, phase }: Readonly<SimState>): number {
    const { eye, focus, scene, shot, view } = this;
    Object.assign(view, shot);
    eye.copy(focus);
    const { finale, parting, rising } = this;
    parting.age = phase === 'playing' ? Math.min(PARTING.lasts, parting.age + dt) : PARTING.lasts;
    if (parting.age < PARTING.lasts) {
      const share = MathUtils.smoothstep(parting.age, 0, PARTING.comes) * (1 - MathUtils.smoothstep(parting.age, PARTING.goes, PARTING.lasts));
      const [dx, dz] = [parting.x - focus.x, parting.z - focus.z];
      const way = Math.min(PARTING.share, PARTING.farthest / Math.max(PARTING.farthest, Math.hypot(dx, dz)));
      eye.x += dx * way * share;
      eye.z += dz * way * share;
      view.distance *= 1 - PARTING.nearer * share;
    }
    if (finale) {
      finale.advance(simDt);
      if (phase === 'playing' && !finale.over) return this.mix(finale.stage(scene), finale.presence, finale.x, finale.z);
      this.finale = null;
    }
    if (!rising) return 1;
    rising.advance(simDt);
    const boss = enemies.find(({ id }) => id === rising.id);
    if (!boss || phase !== 'playing' || rising.over) {
      this.rising = null;
      return 1;
    }
    return this.mix(stage(boss.kind, boss.facing, rising.time, scene), rising.presence, boss.x, boss.z);
  }

  /** So much of a shot that looks at (x, z), and the rest as it would have been. */
  private mix(scene: Shot, share: number, x: number, z: number): number {
    const { eye, focus, shot, view } = this;
    this.fitLens(scene);
    view.distance = MathUtils.lerp(shot.distance, this.lens.distance, share);
    view.fov = MathUtils.lerp(shot.fov, this.lens.fov, share);
    view.pitch = MathUtils.lerp(shot.pitch, scene.pitch, share);
    view.yaw = towards(shot.yaw, scene.yaw, share);
    eye.set(MathUtils.lerp(focus.x, x, share), MathUtils.lerp(focus.y, scene.lift, share), MathUtils.lerp(focus.z, z, share));
    return 1 - 0.65 * share;
  }

  /** The shot for the page that is open. */
  private open({ gallery: { acting, exhibit }, enemies }: Readonly<SimState>, time: number): Shot {
    const { orbit, page } = this;
    const foe = exhibit?.sort === 'foe' ? enemies.find(({ kind }) => kind === exhibit.kind) : undefined;
    const { height, room, yaw = PORTRAIT.yaw } = (foe ? STATURES[foe.kind] : { ...BLADE_STATURE, yaw: undefined }) ?? { height: foe?.height ?? 2, room: 1 };
    const base = acting ? DISPLAY : PORTRAIT;
    this.acting = acting;
    // Never closer than an arm's length to something small.
    const distance = acting ? base.distance + Math.max(0, height - 1.6) * 1.9 : (1.7 + height * 2.35) * room;
    page.distance = distance * orbit.zoom;
    page.pitch = MathUtils.clamp(base.pitch + orbit.pitch, ORBIT.low, ORBIT.high);
    page.yaw = (acting ? base.yaw : yaw) + orbit.yaw + Math.sin(time * ORBIT.every) * ORBIT.sways * orbit.sway;
    page.lift = acting ? base.lift : height * 0.5 + 0.12;
    page.fov = base.fov;
    return page;
  }

  /** Looks at whoever is on the page, and at the ronin as well while the two face each other. */
  private pointAt({ gallery: { acting, exhibit }, enemies, player }: Readonly<SimState>): void {
    const foe = exhibit?.sort === 'foe' ? enemies.find(({ kind }) => kind === exhibit.kind) : undefined;
    this.target.x = foe?.x ?? 0;
    this.target.z = foe?.z ?? 0;
    if (!acting) return;
    this.target.x = (this.target.x + player.x) / 2;
    this.target.z = (this.target.z + player.z) / 2;
  }

  /** Adapts a shot to the shape of the screen, so an upright phone still sees most of the width. */
  private fitLens(shot: Shot): void {
    const aspect = Math.max(NARROWEST, this.camera.aspect);
    const narrow = MathUtils.clamp((COMPOSED_ASPECT - aspect) / (COMPOSED_ASPECT - NARROWEST), 0, 1);
    if (shot === TITLE) {
      // The title stands just inside the ring of lanterns: stepping back would put one in front of the lens.
      this.lens.fov = shot.fov + narrow * 20;
      this.lens.distance = shot.distance;
      return;
    }
    const slope = (degrees: number) => Math.tan(MathUtils.degToRad(degrees / 2));
    this.lens.fov = shot.fov * (1 + narrow * 0.35);
    const width = shot.distance * slope(shot.fov) * COMPOSED_ASPECT * (1 - narrow * 0.15);
    this.lens.distance = narrow > 0 ? width / (slope(this.lens.fov) * aspect) : shot.distance;
    if (shot !== this.page || this.acting || this.lens.distance <= FARTHEST) return;
    // What is missing comes from a wider lens.
    this.lens.fov = 2 * MathUtils.radToDeg(Math.atan((slope(this.lens.fov) * this.lens.distance) / FARTHEST));
    this.lens.distance = FARTHEST;
  }

  /** `leap` leads from him to the top of its leap, as (dx, dz) does to the other. */
  private frameBoth(shot: Shot, height: number, reach: number, dx: number, dz: number, shortest: number, leap: Leap | null): void {
    frameBoth(this.fit, { ...shot, fov: this.lens.fov }, this.camera.aspect, height, reach, dx, dz, shortest, leap);
  }
}

type Leap = { x: number; z: number; height: number };

/**
 * Finds the point between the ronin and somebody of this height from which both fit the
 * safe part of the frame at the shortest distance, up to `reach`. (dx, dz) leads from him
 * to the other.
 */
export function frameBoth(fit: { share: number; distance: number }, shot: Shot, aspect: number, height: number, reach: number, dx: number, dz: number, shortest: number, leap: Leap | null = null): void {
  const sin = Math.sin(shot.pitch);
  const cos = Math.cos(shot.pitch);
  const half = Math.tan(MathUtils.degToRad(shot.fov / 2));
  const side = half * aspect * SAFE.side;
  // Camera distance at which a point (x, y, z) away from the focus touches the safe frame.
  const needs = (x: number, y: number, z: number) => {
    const up = y * cos - z * sin;
    return Math.max(Math.abs(x) / side, up / (half * SAFE.top), -up / (half * SAFE.bottom)) + y * sin + z * cos;
  };
  let best = Infinity;
  for (const share of SHARES) {
    const rest = 1 - share;
    let distance = Math.max(shortest, needs(-dx * share, 0, -dz * share), needs(dx * rest, 0, dz * rest), needs(dx * rest, height, dz * rest));
    if (leap) distance = Math.max(distance, needs(leap.x - dx * share, leap.height + height, leap.z - dz * share));
    // Between equals, prefer to look nearer the ronin.
    const cost = distance + Math.abs(share - 0.35);
    if (cost >= best) continue;
    best = cost;
    fit.share = share;
    fit.distance = Math.min(distance, Math.max(shortest, reach * (shortest / shot.distance)));
  }
}
