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
const TITLE: Shot = { distance: 8.2, pitch: 0.075, yaw: 0.42, lift: 1.62, aside: 0.26, fov: 32 };
const DEAD: Shot = { distance: 11, pitch: 0.6, yaw: 0.25, lift: 0.5, aside: 0, fov: 30 };

export class CameraRig {
  /** Scales shake; the app lowers it for people who prefer reduced motion. */
  shakeScale = 1;

  private readonly shot: Shot = { ...TITLE };
  private readonly focus = new Vector3(0, TITLE.lift, 0);
  private readonly target = new Vector3();
  private readonly punch = new Vector3();
  private trauma = 0;
  private snapped = false;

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

  /** Jumps to the current shot instead of easing into it. */
  snap(): void {
    this.snapped = false;
  }

  update(frame: FrameInfo, sim: Readonly<SimState>, anchors: PlayerAnchors): void {
    const { dt, time } = frame;
    const boss = sim.boss ? sim.enemies.find((e) => e.id === sim.boss?.enemyId) : undefined;
    const want = sim.phase === 'title' ? TITLE : sim.phase === 'dead' ? DEAD : boss ? BOSS : PLAY;

    this.target.copy(anchors.root);
    if (sim.phase === 'playing') {
      this.target.x += sim.player.vx * 0.16;
      this.target.z += sim.player.vz * 0.16;
      if (boss) {
        this.target.x += (boss.x - anchors.root.x) * 0.3;
        this.target.z += (boss.z - anchors.root.z) * 0.3;
      }
      // Near the rim, look inwards a little so the pond stays in view.
      this.target.multiplyScalar(0.94);
    }
    this.target.y = want.lift;

    // Narrow screens need more distance to show the same width of the pond.
    const widen = Math.max(1, 1.45 / Math.max(0.4, this.camera.aspect));
    const yaw = sim.phase === 'title' ? want.yaw + Math.sin(time * 0.11) * 0.35 : want.yaw;
    const damp = (from: number, to: number, rate: number) => (this.snapped ? MathUtils.damp(from, to, rate, dt) : to);
    const s = this.shot;
    s.distance = damp(s.distance, want.distance * (sim.phase === 'title' ? Math.sqrt(widen) : widen), 2.6);
    s.pitch = damp(s.pitch, want.pitch, 2.6);
    s.yaw = damp(s.yaw, yaw, 2.6);
    s.fov = damp(s.fov, want.fov, 2.6);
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
}
