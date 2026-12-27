import * as T from 'three';
import { LAYER_REFLECT } from './contracts';

/** Fit the jade nodes to the same local scabbard curve as scripts/ronin/skeleton.mjs.
 * One instanced draw follows the existing hip socket, including while bowing and riding. */
export class BambooInlay {
  readonly mesh = new T.InstancedMesh(new T.CylinderGeometry(1, 1, 1, 10), new T.MeshBasicMaterial(), 9);
  constructor(socket: T.Object3D) {
    const curve = new T.QuadraticBezierCurve3(
      new T.Vector3(),
      new T.Vector3(0.119, -0.31, -0.173),
      new T.Vector3(0.219, -0.681, -0.273),
    );
    const up = new T.Vector3(0, 1, 0);
    let i = 0;
    for (const t of [0.22, 0.48, 0.75]) {
      for (const edge of [-1, 0, 1]) {
        const k = t + edge * 0.027,
          r = edge ? 0.036 : 0.034;
        const q = new T.Quaternion().setFromUnitVectors(up, curve.getTangent(k));
        this.mesh.setMatrixAt(i, new T.Matrix4().compose(curve.getPoint(k), q, new T.Vector3(r, edge ? 0.011 : 0.032, r)));
        this.mesh.setColorAt(i++, new T.Color(edge ? 0xffd48a : 0x5cb697));
      }
    }
    this.mesh.name = 'Nét trúc';
    this.mesh.layers.enable(LAYER_REFLECT);
    socket.add(this.mesh);
  }
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
  }
}

/** The banner is private to this dock. The top hem stays on the crossbar. */
export class CraneBanner {
  readonly root = new T.Group();
  private readonly cloth = new T.PlaneGeometry(0.94, 1.51, 8, 10);
  private readonly cane = new T.CylinderGeometry(0.023, 0.037, 1, 8);
  private readonly wood = new T.MeshStandardMaterial({ color: 0x734333 });
  private readonly dye: T.MeshBasicMaterial;
  constructor() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 416;
    const g = c.getContext('2d')!;
    g.fillStyle = '#6c2023';
    g.fillRect(0, 0, 256, 416);
    g.strokeStyle = '#dfac66';
    g.lineWidth = 6;
    g.strokeRect(12, 12, 232, 392);
    g.lineWidth = 2;
    g.strokeRect(21, 21, 214, 374);
    g.fillStyle = '#d9904c';
    g.beginPath();
    g.arc(148, 150, 55, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#fae9ca';
    g.fill(
      new Path2D(
        'M38 144 Q88 146 114 188 Q142 97 217 66 L170 126 L201 104 L143 186 Q184 146 212 174 L227 186 L203 182 Q185 172 164 201 Q134 233 94 214 L39 247 L75 207 L52 209 Q96 195 38 144Z',
      ),
    );
    g.lineWidth = 5;
    g.lineCap = 'round';
    for (const y of [268, 302, 336]) {
      g.beginPath();
      g.moveTo(45, y);
      g.bezierCurveTo(89, y + 24, 134, y - 33, 209, y);
      g.stroke();
    }
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    this.dye = new T.MeshBasicMaterial({ map, side: T.DoubleSide });
    const banner = new T.Mesh(this.cloth, this.dye),
      pole = new T.Mesh(this.cane, this.wood),
      bar = new T.Mesh(this.cane, this.wood);
    pole.position.set(-0.56, 1.21, 0);
    pole.scale.y = 2.5;
    bar.position.set(-0.03, 2.32, 0);
    bar.rotation.z = Math.PI / 2;
    bar.scale.set(0.7, 1.25, 0.7);
    banner.position.y = 2.32 - 1.51 / 2;
    this.root.add(pole, bar, banner);
  }
  update(show: boolean, time: number) {
    this.root.visible = show;
    if (!show) return;
    const p = this.cloth.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const free = 0.5 - p.getY(i) / 1.51;
      p.setZ(i, free * (0.37 + 0.12 * Math.sin(3 * time + p.getX(i) * 5 - free * 3)));
    }
    p.needsUpdate = true;
  }
  dispose() {
    this.root.removeFromParent();
    this.cloth.dispose();
    this.cane.dispose();
    this.wood.dispose();
    this.dye.map?.dispose();
    this.dye.dispose();
  }
}
