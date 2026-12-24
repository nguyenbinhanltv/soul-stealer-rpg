/** Follow camera: a fixed three-quarter view with gentle lead, boss framing and a low title shot. */
import { MathUtils, Vector3, type PerspectiveCamera } from 'three';
import type { SimState } from '../game/types';
import type { FrameInfo, PlayerAnchors } from './contracts';

interface Shot {
  distance: number;
  pitch: number;
  yaw: number;
  /** Height of the point looked at. */
  lift: number;
  /** Moves the ronin right of centre, as a fraction of the half width, to leave room for text. */
  aside: number;
  fov: number;
}

const PLAY: Shot = { distance: 18.5, pitch: 0.82, yaw: 0, lift: 0.9, aside: 0, fov: 30 };
const BOSS: Shot = { distance: 22, pitch: 0.78, yaw: 0, lift: 1.3, aside: 0, fov: 31 };
/** A ghost gate stands at the rim and is as tall as a house, so a little of that. */
const GATE: Shot = { distance: 20, pitch: 0.76, yaw: 0, lift: 1.2, aside: 0, fov: 31 };
const TITLE: Shot = { distance: 8.2, pitch: 0.075, yaw: 0.42, lift: 1.62, aside: 0.26, fov: 32 };
/** A new season is seen from further back and lower down, trees and all. */
const SEASON: Shot = { distance: 27, pitch: 0.56, yaw: 0, lift: 1.4, aside: 0, fov: 33 };
/** How far it follows the ronin meanwhile, on an upright phone and on a wide screen. */
const SEASON_SHARE = { narrow: 0.8, wide: 0.4 };
/** The ten thousand swords: further back and lower, so that the one they become has room to fall. */
const CALL: Shot = { distance: 26, pitch: 0.55, yaw: 0, lift: 3.5, aside: 0, fov: 33 };
/** How far it looks towards the place where that comes down, and how much faster it moves than usual. */
const CALL_SHARE = 0.55;
const CALL_HURRY = 1.5;
const DEAD: Shot = { distance: 11, pitch: 0.6, yaw: 0.25, lift: 0.5, aside: 0, fov: 30 };

/** Where the ronin and the boss must stay on screen, as fractions of the half frame; the rest belongs to the HUD. */
const SAFE = { side: 0.8, top: 0.78, bottom: 0.6 };
/** Height kept in frame above the boss's feet, and how far back the camera may go to manage it. */
const BOSS_HEIGHT = 4;
const BOSS_REACH = 30;
/** The same for a gate. There is a crowd to be seen as well, so it stays closer. */
const GATE_HEIGHT = 4.4;
const GATE_REACH = 24.5;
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

export class CameraRig {
  /** Scales shake; the app lowers it for people who prefer reduced motion. */
  shakeScale = 1;

  private readonly shot: Shot = { ...TITLE };
  private readonly focus = new Vector3(0, TITLE.lift, 0);
  private readonly target = new Vector3();
  private readonly punch = new Vector3();
  /** Eased offset from the ronin towards what he is running to or fighting. */
  private readonly lean = new Vector3();
  private readonly fit = { share: 0.35, distance: 0 };
  private readonly lens = { fov: 30, distance: 0 };
  private trauma = 0;
  private snapped = false;
  /** Seconds left of the look at a new season. */
  private beheld = 0;

  constructor(private readonly camera: PerspectiveCamera) {}

  /** 0.2 is a tap, 0.6 a heavy impact. Adds up and saturates at 1. */
  shake(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  /** Nudges the view along a direction on the ground. */
  kick(dirX: number, dirZ: number, amount: number): void {
    this.punch.x += dirX * amount;
    this.punch.z += dirZ * amount;
  }

  /** Steps back for a while, unless motion is to be kept low. */
  behold(seconds: number): void {
    if (this.shakeScale === 1) this.beheld = seconds;
  }

  /** Jumps to the current shot instead of easing into it. */
  snap(): void {
    this.snapped = false;
  }

  update(frame: FrameInfo, sim: Readonly<SimState>, anchors: PlayerAnchors): void {
    const { dt, time } = frame;
    this.beheld = sim.phase === 'playing' ? Math.max(0, this.beheld - frame.simDt) : 0;
    const boss = sim.boss ? sim.enemies.find((e) => e.id === sim.boss?.enemyId) : undefined;
    const gate = boss ? undefined : sim.enemies.find((e) => e.kind === 'gate');
    const want = sim.phase === 'title' ? TITLE : sim.phase === 'dead' ? DEAD : sim.myriad.active ? CALL : boss ? BOSS : gate ? GATE : this.beheld > 0 ? SEASON : PLAY;
    const damp = (from: number, to: number, rate: number) => (this.snapped ? MathUtils.damp(from, to, rate, dt) : to);

    this.fitLens(want);
    const { fov } = this.lens;
    const drawing = boss?.attack === 'art' ? ART_ROOM : 0;
    let distance = this.lens.distance * (sim.phase === 'playing' ? 1 + Math.max(drawing, sim.offer ? OFFER_ROOM : 0, sim.player.action === 'ride' ? RIDE_ROOM : 0, WHEEL_ROOM * sim.wheel.presence) : 1);
    let leanX = 0;
    let leanZ = 0;
    const leaping = boss?.attack === 'leap' && (boss.anim === 'windup' || boss.anim === 'attack');
    if (sim.phase === 'playing') {
      // One Flash is too fast to look ahead of.
      const ahead = sim.player.action === 'issen' ? 0 : sim.player.action === 'ride' ? RIDE_AHEAD : 0.16;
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
      if (boss && !myriad.active) {
        const dx = boss.x - anchors.root.x;
        const dz = boss.z - anchors.root.z;
        // Halfway there it is highest. Past that point it is where it is.
        const ahead = boss.anim === 'windup' ? 0.5 : 1;
        const rising = boss.anim === 'windup' || boss.animTime < boss.animDuration / 2;
        this.frameBoth(BOSS, BOSS_HEIGHT, leaping ? LEAP_REACH : BOSS_REACH, dx, dz, distance, leaping ? { x: dx * ahead, z: dz * ahead, height: rising ? LEAP_HEIGHT : boss.y } : null);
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
      }
    }
    // Slower than the ronin himself, so a leaping boss does not yank the view along.
    this.lean.x = damp(this.lean.x, leanX, 3.2);
    this.lean.z = damp(this.lean.z, leanZ, 3.2);
    const calling = want === CALL ? CALL_HURRY : 1;
    const hurry = leaping ? LEAP_HURRY : calling;
    this.target.copy(anchors.root).add(this.lean);
    // Near the rim, look inwards a little so the pond stays in view, and much more when all of it is to be seen.
    if (sim.phase === 'playing') this.target.multiplyScalar(want === SEASON ? MathUtils.lerp(SEASON_SHARE.narrow, SEASON_SHARE.wide, MathUtils.clamp(this.camera.aspect - 0.6, 0, 1)) : 0.94);
    this.target.y = want.lift;

    const yaw = sim.phase === 'title' ? want.yaw + Math.sin(time * 0.11) * 0.35 : want.yaw;
    const s = this.shot;
    s.distance = damp(s.distance, distance, 2.6 * hurry);
    s.pitch = damp(s.pitch, want.pitch, 2.6 * calling);
    s.yaw = damp(s.yaw, yaw, 2.6);
    s.fov = damp(s.fov, fov, 2.6 * calling);
    s.aside = damp(s.aside, this.camera.aspect > 1.2 ? want.aside : 0, 2.6);
    this.focus.x = damp(this.focus.x, this.target.x, 7);
    this.focus.y = damp(this.focus.y, this.target.y, 3);
    this.focus.z = damp(this.focus.z, this.target.z, 7);
    this.snapped = true;

    this.punch.multiplyScalar(Math.exp(-9 * dt));
    this.trauma = Math.max(0, this.trauma - dt * 1.7);
    const shake = this.trauma * this.trauma * this.shakeScale;
    const wobble = (seed: number) => Math.sin(time * 41 + seed * 17) * 0.6 + Math.sin(time * 67 + seed * 31) * 0.4;

    const flat = Math.cos(s.pitch) * s.distance;
    const { camera, focus, punch } = this;
    camera.position.set(focus.x + Math.sin(s.yaw) * flat, focus.y + Math.sin(s.pitch) * s.distance, focus.z + Math.cos(s.yaw) * flat);
    camera.position.x += wobble(1) * shake * 0.45 + punch.x * this.shakeScale;
    camera.position.y += wobble(2) * shake * 0.35;
    camera.position.z += punch.z * this.shakeScale;
    camera.lookAt(focus.x + punch.x * this.shakeScale, focus.y, focus.z + punch.z * this.shakeScale);
    camera.rotateZ(wobble(3) * shake * 0.02);
    // Off-centre through the lens rather than by turning, so the horizon stays put.
    const width = camera.aspect * 1000;
    camera.setViewOffset(width, 1000, -s.aside * width * 0.5, 0, width, 1000);
    if (Math.abs(camera.fov - s.fov) > 1e-3) {
      camera.fov = s.fov;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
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
  }

  /**
   * Finds the point between the ronin and somebody of this height from which both fit the
   * safe part of the frame at the shortest distance, up to `reach`. (dx, dz) leads from him
   * to the other, and so does `leap` to the top of its leap.
   */
  private frameBoth(shot: Shot, height: number, reach: number, dx: number, dz: number, shortest: number, leap: { x: number; z: number; height: number } | null): void {
    const sin = Math.sin(shot.pitch);
    const cos = Math.cos(shot.pitch);
    const half = Math.tan(MathUtils.degToRad(this.lens.fov / 2));
    const side = half * this.camera.aspect * SAFE.side;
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
      this.fit.share = share;
      this.fit.distance = Math.min(distance, Math.max(shortest, reach * (shortest / shot.distance)));
    }
  }
}
