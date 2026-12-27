/** Jointed travel animals, in actor space. All parts share one instanced draw per rider. */
import * as T from 'three';
import type { Body } from './actors/body';
import type { AnimalRow } from '../world/animals';

const q = new T.Quaternion(),
  bent = new T.Quaternion(),
  up = new T.Vector3(0, 1, 0),
  across = new T.Vector3(1, 0, 0),
  a = new T.Vector3(),
  b = new T.Vector3();
const matrix = new T.Matrix4(),
  pos = new T.Vector3(),
  size = new T.Vector3(),
  color = new T.Color();
const ink = 0x241e27,
  silk = 0xf1dfbb,
  vermilion = 0x992d23,
  gold = 0xedb964;
/** Width and length of the soft shade under a horse or deer, in metres. It runs along the animal. */
const underMount = [2.5, 4.4];
export class WorldCompanions {
  private readonly mesh = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 1),
    new T.MeshStandardMaterial({ flatShading: true, roughness: 1 }),
    110,
  );
  private readonly restore = new Map<T.Object3D, T.Quaternion>();
  private stride = 0;
  private gait = 0;
  private lift = 0;
  private index = 0;
  private trail = 0;
  private baseY = 0;
  /** The animal he was last seen on. It has to outlast its row, or it would be gone before he is down. */
  private last?: AnimalRow;
  private fade = 1;
  private idle = 0;
  private rest = 0;
  /** How far the head hangs, about the withers. */
  private droop = 0;
  private withers = 0;
  private readonly afoot = new T.Vector3();
  /** `shade` is the soft one the swordsman already has on the ground. */
  constructor(
    root: T.Group,
    private readonly shade?: T.Object3D,
  ) {
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    if (shade) this.afoot.copy(shade.scale);
    root.add(this.mesh);
  }
  private spread() {
    if (!this.shade) return;
    const { x, y } = this.afoot,
      [width, length] = underMount;
    this.shade.scale.set(T.MathUtils.lerp(x, width, this.lift), T.MathUtils.lerp(y, length, this.lift), 1);
    this.shade.rotation.z = this.lift ? this.mesh.rotation.y : 0;
  }
  reset(body: Body) {
    for (const [part, rotation] of this.restore) part.quaternion.copy(rotation);
    if (this.lift > 0) body.model.position.y = this.baseY;
  }
  private aim(body: Body, part: string, end: string, x: number, y: number, z: number, blend: number) {
    const bone = body.model.getObjectByName(part),
      tip = body.model.getObjectByName(end);
    if (!bone?.parent || !tip) return;
    if (!this.restore.has(bone)) this.restore.set(bone, new T.Quaternion());
    this.restore.get(bone)!.copy(bone.quaternion);
    bone.parent.updateWorldMatrix(true, false);
    tip.getWorldPosition(a);
    bone.parent.worldToLocal(a).sub(bone.position).normalize();
    b.set(x, y, z).normalize();
    body.model.getWorldQuaternion(q);
    b.applyQuaternion(q);
    bone.parent.getWorldQuaternion(q);
    b.applyQuaternion(q.invert());
    q.setFromUnitVectors(a, b);
    q.multiply(bone.quaternion);
    bone.quaternion.slerp(q, blend);
  }
  private oval(tint: number, x: number, y: number, z: number, w: number, h: number, d: number, lean = 0, roll = 0) {
    if (!lean && !roll) q.identity();
    else q.setFromEuler(rot.set(lean, 0, roll));
    this.put(tint, x, y, z, w, h, d);
  }
  private lower(p: T.Vector3) {
    p.y -= this.withers;
    p.z -= 0.52;
    p.applyAxisAngle(across, this.droop);
    p.y += this.withers;
    p.z += 0.52;
    return p;
  }
  private put(tint: number, x: number, y: number, z: number, w: number, h: number, d: number) {
    pos.set(x, y, z - this.trail);
    if (this.droop) {
      q.premultiply(bent.setFromAxisAngle(across, this.droop));
      this.lower(pos);
    }
    matrix.compose(pos, q, size.set(w, h, d).multiplyScalar(this.fade));
    this.mesh.setMatrixAt(this.index, matrix);
    this.mesh.setColorAt(this.index++, color.setHex(tint));
  }
  private joint(tint: number, x: number, y: number, z: number, u: number, v: number, w: number, r: number) {
    a.set(u - x, v - y, w - z);
    const half = a.length() * 0.5;
    q.setFromUnitVectors(up, a.normalize());
    this.put(tint, (x + u) * 0.5, (y + v) * 0.5, (z + w) * 0.5, r, half + r * 0.45, r);
  }
  private legs(
    x: number,
    z: number,
    y: number,
    phase: number,
    r: number,
    coat: number,
    scale: number,
    front: boolean,
    paw = 0,
  ) {
    // Diagonal footfalls with a flat planted phase. The knee follows a two-link chain.
    const t = this.stride + phase;
    const lift = Math.max(0, Math.sin(t)) * this.gait;
    const hoofY = (0.08 + 0.25 * lift + 0.2 * paw) * scale;
    // Forward through the air, and back while it stands on the ground.
    const hoofZ = z - Math.cos(t) * this.gait * 0.39 * scale + 0.15 * paw;
    const kneeZ = (z + hoofZ) * 0.5 + (front ? 1 : -1) * (0.04 + 0.25 * lift + 0.2 * paw) * scale,
      kneeY = (y + hoofY) * 0.5;
    this.joint(coat, x, y, z, x, kneeY, kneeZ, r * 1.14);
    this.joint(ink, x, kneeY, kneeZ, x, hoofY, hoofZ, r * 0.68);
    this.oval(ink, x, hoofY, hoofZ + 0.02 * scale, r, scale * 0.08, scale * 0.12);
    this.oval(silk, x, hoofY + 0.13 * scale, hoofZ, r * 0.8, scale * 0.065, r * 0.8);
  }
  private ride(deer: boolean, t: number, rank: number, trim: number) {
    const red = trim > 0;
    const coat = deer ? 0xc3c1bb : 0x784436,
      underside = deer ? 0x9e9e99 : 0x54292b;
    const cloth = trim & 4 ? 0xcf3824 : rank >= 2 ? (red ? vermilion : 0x348079) : 0x41313c;
    const y = 1.03 + Math.cos(this.stride * 2) * this.gait * 0.052 + Math.sin(t * 2) * 0.013;
    const nod = Math.sin(t * 1.58) * 0.045 + Math.cos(this.stride * 2) * this.gait * 0.07;
    const head = y + 0.82 + nod;
    // From the first rank on it knows how to wait: the head sinks, and now and then a hoof scrapes the ground.
    const droop = this.rest * (0.52 + 0.07 * Math.sin(t * 1.1)),
      paw = this.rest * Math.max(0, Math.sin(t * 5)) * Math.max(0, Math.sin(t * 0.8));
    this.withers = y + 0.22;
    this.oval(coat, 0, y, 0, 0.365, 0.39, 0.86);
    this.oval(underside, 0, y - 0.06, -0.4, 0.37, 0.38, 0.44);
    this.oval(coat, 0, y + 0.05, 0.42, 0.355, 0.39, 0.44);
    this.droop = droop;
    this.oval(coat, 0, y + 0.44, 0.69, 0.236, 0.59, 0.255, 0.48);
    this.oval(deer ? silk : ink, 0, y + 0.49, 0.53, 0.12, 0.56, 0.18, 0.55);
    this.oval(coat, 0, head, 0.98, 0.2, 0.24, 0.35, 0.3);
    this.oval(underside, 0, head - 0.13, 1.23, 0.16, 0.16, 0.21, 0.46);
    this.oval(ink, 0, head - 0.19, 1.33, 0.145, 0.115, 0.12);
    if (rank >= 3) this.oval(vermilion, 0, head + 0.13, 1.18, 0.066, 0.12, 0.044, 0.62);
    this.droop = 0;
    this.oval(cloth, 0, y + 0.27, -0.18, 0.401, 0.18, 0.5);
    this.oval(ink, 0, y + 0.365, -0.105, 0.336, 0.135, 0.375);
    if (trim & 2)
      for (const side of [-1, 1]) {
        const x = side * 0.395;
        this.oval(gold, x, y + 0.22, -0.17, 0.05, 0.056, 0.056);
        for (let i = 0; i < 3; i++)
          this.joint(
            vermilion,
            x,
            y + 0.18,
            -0.17,
            side * 0.423,
            y - 0.12,
            -0.18 - i * 0.05 + Math.cos(t * 5) * 0.04,
            0.029,
          );
      }
    const swish = Math.sin(t * 2.8) * 0.09;
    this.joint(deer ? silk : ink, 0, y + 0.14, -0.71, swish, y - (deer ? 0.14 : 0.48), -0.99, 0.125);
    if (!deer) this.joint(ink, swish, y - 0.4, -0.98, swish * 1.9, y - 0.76, -1.12, 0.085);
    for (const side of [-1, 1]) {
      const right = side === 1;
      const shift = right ? 0 : Math.PI;
      this.legs(side * 0.22, 0.46, y, shift, 0.108, coat, 1, true, right ? paw : 0);
      this.legs(side * 0.22, -0.49, y, shift + Math.PI, 0.117, coat, 1, false);
      this.oval(cloth, side * 0.338, y - 0.035, -0.17, 0.075, 0.29, 0.405);
      this.oval(gold, side * 0.395, y - 0.07, -0.23, 0.02, 0.087, 0.087);
      // The reins follow the head at one end and stay in his hands at the other.
      this.droop = droop;
      const { y: bitY, z: bitZ } = this.lower(b.set(0, head - 0.12, 1.21));
      this.droop = 0;
      this.joint(ink, side * 0.16, bitY, bitZ, side * 0.24, y + 0.58, 0.35, 0.019);
      this.droop = droop;
      this.oval(coat, side * 0.16, head + 0.207, 0.895, 0.052, 0.165, 0.072, -0.26, -side * 0.41);
      this.oval(ink, side * 0.173, head + 0.015, 1.09, 0.033, 0.05, 0.043);
      this.oval(gold, side * 0.18, head + 0.024, 1.105, 0.025, 0.021, 0.021);
      this.joint(cloth, side * 0.165, head - 0.15, 1.18, side * 0.165, head + 0.132, 0.81, 0.034);
      this.oval(gold, side * 0.18, head - 0.13, 1.18, 0.04, 0.05, 0.038);
      if (deer) {
        this.joint(silk, side * 0.117, head + 0.12, 0.87, side * 0.38, head + 0.49, 0.74, 0.043);
        this.joint(silk, side * 0.32, head + 0.4, 0.79, side * 0.345, head + 0.68, 0.92, 0.025);
        this.joint(silk, side * 0.35, head + 0.47, 0.75, side * 0.54, head + 0.58, 0.62, 0.027);
      }
      this.droop = 0;
    }
    return y + 0.49;
  }
  private bird(time: number) {
    const y = 1.68 + Math.sin(time * 3.2) * 0.13;
    const flap = Math.sin(time * 12);
    this.oval(0xd07735, -1.03, y, -0.38, 0.142, 0.14, 0.27, 0.3);
    this.oval(ink, -1.03, y + 0.13, -0.21, 0.13, 0.133, 0.138);
    this.oval(gold, -1.03, y + 0.12, -0.07, 0.066, 0.035, 0.11);
    this.oval(ink, -1.03, y - 0.06, -0.71, 0.087, 0.063, 0.26, 0.27);
    this.oval(gold, -1.03, y - 0.18, -0.36, 0.075, 0.12, 0.075);
    for (const s of [-1, 1]) {
      this.joint(silk, -1.03 + s * 0.06, y, -0.36, -1.03 + s * 0.35, y + 0.19 * flap, -0.45, 0.083);
      this.joint(0x3d4245, -1.03 + s * 0.32, y + 0.18 * flap, -0.44, -1.03 + s * 0.54, y + 0.25 * flap, -0.63, 0.07);
    }
  }
  private fox(time: number) {
    const y = 0.38 + Math.cos(this.stride * 2) * this.gait * 0.03,
      o = -1.04,
      fur = 0xc55b2b;
    this.oval(fur, o, y, -0.55, 0.147, 0.18, 0.361);
    this.oval(silk, o, y - 0.015, -0.315, 0.121, 0.168, 0.17);
    this.oval(fur, o, y + 0.171, -0.22, 0.183, 0.16, 0.185);
    this.oval(silk, o, y + 0.131, -0.072, 0.09, 0.065, 0.118);
    this.oval(ink, o, y + 0.145, 0.025, 0.042, 0.038, 0.043);
    for (const side of [-1, 1]) {
      this.oval(ink, o + side * 0.083, y + 0.2, -0.087, 0.022, 0.026, 0.027);
      this.oval(fur, o + side * 0.125, y + 0.29, -0.253, 0.067, 0.137, 0.063, -0.12, -side * 0.33);
      for (const front of [true, false])
        this.legs(o + side * 0.08, front ? -0.34 : -0.739, y, (side === 1) === front ? 0 : Math.PI, 0.045, fur, 0.37, front);
    }
    const flick = Math.sin(time * 3) * 0.15;
    this.joint(fur, o, y, -0.83, o + flick, y + 0.18, -1.2, 0.15);
    this.joint(silk, o + flick, y + 0.18, -1.19, o + flick * 1.4, y + 0.36, -1.35, 0.115);
  }
  /** Returns the side of the fore hoof that a deer has just set down, or 0. */
  draw(body: Body, row: AnimalRow | undefined, dt: number, time: number, moved: number) {
    const mount = row?.[1],
      pet = row?.[2],
      going = moved > dt * 0.6;
    if (mount) this.last = row;
    const steps = Math.floor(this.stride / Math.PI);
    this.index = 0;
    this.gait = T.MathUtils.damp(this.gait, going ? 1 : 0, 12, dt);
    this.stride += Math.min(0.6, moved * (mount === 'deer' ? 2.8 : 2.25));
    this.idle = going || !mount ? 0 : this.idle + dt;
    this.rest = T.MathUtils.damp(this.rest, this.idle > 1.4 && row![3] > 0 ? 1 : 0, this.idle ? 3 : 14, dt);
    this.mesh.rotation.y = body.model.rotation.y;
    this.baseY = body.model.position.y;
    this.lift = T.MathUtils.clamp(this.lift + (mount ? 1 : -1) * dt * 5, 0, 1);
    if (this.last && this.lift > 0) {
      const f = this.lift,
        [, kind, , rank, trim] = this.last;
      this.fade = Math.sqrt(f);
      const saddle = this.ride(kind === 'deer', time, rank, trim);
      this.fade = 1;
      body.model.position.y = this.baseY + (saddle - 0.91) * f;
      for (const s of [-1, 1]) {
        const side = s === 1 ? '_L' : '_R';
        this.aim(body, 'thigh' + side, 'shin' + side, s * 0.67, -0.56, 0.68, f);
        this.aim(body, 'shin' + side, 'foot' + side, s * 0.05, -1, -0.39, f);
        this.aim(body, 'upper_arm' + side, 'lower_arm' + side, s * 0.13, -0.83, 0.48, f * 0.78);
        this.aim(body, 'lower_arm' + side, 'hand' + side, -s * 0.18, 0.025, 0.97, f * 0.74);
      }
    }
    if (!this.lift) this.restore.clear();
    this.spread();
    this.trail = (mount ? 1.54 : 0.48) * Math.abs(Math.sin(this.mesh.rotation.y));
    if (pet === 'bird') this.bird(time);
    if (pet === 'fox') this.fox(time);
    this.trail = 0;
    this.mesh.count = this.index;
    this.mesh.visible = !!this.index;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    const step = Math.floor(this.stride / Math.PI);
    return mount === 'deer' && this.lift === 1 && this.gait > 0.3 && step > steps ? (step % 2 ? 1 : -1) : 0;
  }
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
  }
}
const rot = new T.Euler();
