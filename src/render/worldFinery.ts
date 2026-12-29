import * as T from 'three';
import { etchOf, looks } from '../world/looks';
import { patterns } from '../world/build';
import type { Pose } from '../world/protocol';
import { RONIN_ORDER } from './actors/shade';
import { LAYER_REFLECT } from './contracts';
import { ball, cube, Model, type Spot } from './worldModel';

type Mark = { at: T.Matrix4; tint: T.Color };
const up = new T.Vector3(0, 1, 0);
/** The same local curve of the scabbard as scripts/ronin/skeleton.mjs. */
const scabbard = new T.QuadraticBezierCurve3(
  new T.Vector3(),
  new T.Vector3(0.119, -0.31, -0.173),
  new T.Vector3(0.219, -0.681, -0.273),
);
/** A ring round the scabbard, `k` of the way to its tip. */
const band = (k: number, r: number, height: number, tint: T.ColorRepresentation): Mark => ({
  at: new T.Matrix4().compose(
    scabbard.getPoint(k),
    new T.Quaternion().setFromUnitVectors(up, scabbard.getTangent(k)),
    new T.Vector3(r, height, r),
  ),
  tint: new T.Color(tint),
});
/** The blade runs along this line from the middle of the fist, flat to the y of its socket and three cm wide. */
const steel = new T.Vector3(-0.401, 0, 0.916),
  aside = new T.Vector3(0.916, 0, 0.401),
  flat = new T.Quaternion().setFromAxisAngle(up, Math.atan2(steel.x, steel.z));
/** A plate through the blade, a little thicker than the steel, so that it lies in both of its sides. */
const inlay = (along: number, across: number, wide: number, long: number, tint: number): Mark => ({
  at: new T.Matrix4().compose(
    new T.Vector3().addScaledVector(steel, along).addScaledVector(aside, across - 0.008 - 0.011 * (along - 0.15)),
    flat,
    new T.Vector3(wide, 0.011, long),
  ),
  tint: new T.Color(tint),
});
const row = <R>(n: number, make: (i: number) => R) => Array.from({ length: n }, (_, i) => make(i));
const jade = 0x5cb697,
  gilt = 0xffd48a;
/** Nothing here is lit, so whatever should lie in the steel or the lacquer has to be darker than it looks. */
const ember = 0x9c3317,
  bronze = 0x4f6a62,
  dull = 0xa17a3c,
  verdigris = 0x5e9386,
  copper = 0xa5613a;
/** Nodes of bamboo, for the keepsake of the first echo. */
const bamboo = [0.22, 0.48, 0.75].flatMap((k) =>
  [-1, 0, 1].map((edge) => band(k + edge * 0.027, edge ? 0.036 : 0.034, edge ? 0.011 : 0.032, edge ? gilt : jade)),
);
type Trinket = NonNullable<Pose['charm']>;
type Gear = Pick<Pose, 'weapon' | 'charm'>;
// Keep the dungeon rings at .335 and .605 clear. Use one shared group of marks for the weapon
// and the bamboo keepsake, so equipping both never draws two rings on top of each other.
const bands = (steps: number[], tint: T.ColorRepresentation) => steps.flatMap((k) =>
  [-1, 0, 1].map((edge) => band(k + edge * 0.027, 0.05, edge ? 0.011 : 0.032, edge ? gilt : tint)),
);
const weapons = { sun: bands([0.22, 0.77], gilt), mist: bands([0.14, 0.22, 0.77], patterns[1].color) };
const pendants = (base: T.Vector3) => {
  const q = new T.Quaternion().setFromAxisAngle(up, Math.PI / 4);
  const hanging = (charm: Trinket) => row(3, (j) => {
    const point = base.clone().add(new T.Vector3(0.03, -0.06 * j, -0.05));
    const radius = j === 0 ? 0.016 : charm === 'coal' ? 0.042 : j === 1 ? 0.055 : 0.028;
    return {
      at: new T.Matrix4().compose(point, q, new T.Vector3(radius, 0.059, radius)),
      tint: new T.Color(!j ? gilt : patterns[charm === 'coal' ? 2 : 0].color),
    };
  });
  return { coal: hanging('coal'), pearl: hanging('pearl') };
};
const atSheath = pendants(scabbard.getPoint(0.41));
const atBelt = pendants(new T.Vector3(0.19, -0.08, -0.12));

/** One narrow ring for a dungeon, and a pale one on either side of it for its hard form. */
const medal = (k: number, tint: number) => [band(k, 0.0355, 0.017, tint), band(k + 0.026, 0.0342, 0.006, tint)];
const hard = (k: number) => [band(k - 0.026, 0.0358, 0.008, dull), band(k + 0.052, 0.0348, 0.008, dull)];
const onScabbard: [bit: number, marks: Mark[]][] = [
  [looks.kiln, medal(0.335, ember)],
  [looks.kilnHard, hard(0.335)],
  [looks.bell, medal(0.605, bronze)],
  [looks.bellHard, hard(0.605)],
];
/** The Huyền mould leaves clouds above the guard, both sides of the line of light. */
const cloud = [
  inlay(0.158, 0.002, 0.0175, 0.008, dull),
  ...row(6, (i) => inlay(0.19 + i * 0.03, i % 2 ? 0.0085 : -0.0085, 0.0052, 0.018, dull)),
];
/** The two forms of the old mould: a line of script, long strokes and short, or the dents of a hammer in two rows. */
const etched = [
  row(11, (i) =>
    inlay(0.4 + i * 0.034, [0, 0.0035, -0.0035][i % 3], 0.0042, [0.0175, 0.007, 0.0125][i % 3], verdigris),
  ),
  row(11, (i) => inlay(0.4 + i * 0.034, i % 2 ? 0.0062 : -0.0062, 0.0056, 0.0085, copper)),
];
/** The most that one fighter can show. */
const most = [bamboo, atSheath.coal, ...onScabbard.map(([, marks]) => marks), cloud, etched[1]].flat().length;
const placed = new T.Matrix4();

/** The marks on the swords and scabbards of everybody near, in one draw. They follow the sockets of the weapon, also
 * while its owner bows or rides, and are too fine to be worth drawing further away. */
export class Marks {
  static readonly reach = 14;
  /** Only the nearest have theirs drawn. */
  static readonly people = 12;
  readonly mesh: T.InstancedMesh;
  constructor(scene: T.Object3D) {
    this.mesh = new T.InstancedMesh(new T.CylinderGeometry(1, 1, 1, 7), new T.MeshBasicMaterial(), Marks.people * most);
    this.mesh.name = 'Nét kiếm';
    this.mesh.frustumCulled = false;
    // With the swordsman himself, or his soul light would take them for something that hides him.
    this.mesh.renderOrder = RONIN_ORDER;
    this.mesh.layers.enable(LAYER_REFLECT);
    // Colours are uploaded as far as they are used, so the buffer has to exist from the start.
    this.mesh.setColorAt(0, new T.Color());
    this.begin();
    scene.add(this.mesh);
  }
  begin() {
    this.mesh.count = 0;
  }
  private put(socket: T.Object3D, marks: Mark[]) {
    if (this.mesh.count + marks.length > this.mesh.instanceMatrix.count) return;
    for (const { at, tint } of marks) {
      this.mesh.setMatrixAt(this.mesh.count, placed.multiplyMatrices(socket.matrixWorld, at));
      this.mesh.setColorAt(this.mesh.count++, tint);
    }
  }
  belt(spine: T.Object3D, charm: Trinket) {
    spine.updateWorldMatrix(true, false);
    this.put(spine, atBelt[charm]);
  }
  /** `twig` is the keepsake of bamboo, which only its owner sees. */
  add(hand: T.Object3D, sheath: T.Object3D, look: number, twig = false, gear?: Gear) {
    const worn = onScabbard.filter(([bit]) => look & bit);
    const rings = twig ? bamboo : gear?.weapon && gear.weapon !== 'reed' ? weapons[gear.weapon] : undefined;
    if (rings || worn.length || gear?.charm) {
      sheath.updateWorldMatrix(true, false);
      if (rings) this.put(sheath, rings);
      if (gear?.charm) this.put(sheath, atSheath[gear.charm]);
      for (const [, marks] of worn) this.put(sheath, marks);
    }
    const etch = etched[etchOf(look) - 1];
    if (!etch && !(look & looks.mold)) return;
    hand.updateWorldMatrix(true, false);
    if (look & looks.mold) this.put(hand, cloud);
    if (etch) this.put(hand, etch);
  }
  flush() {
    const { mesh } = this;
    mesh.visible = mesh.count > 0;
    for (const [data, size] of [[mesh.instanceMatrix, 16], [mesh.instanceColor!, 3]] as const) {
      data.clearUpdateRanges();
      data.addUpdateRange(0, mesh.count * size);
      data.needsUpdate = mesh.count > 0;
    }
  }
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    (this.mesh.material as T.Material).dispose();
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
  /** `blown`: how hard the wind has it, 1 on the whole. */
  update(show: boolean, time: number, blown = 1) {
    this.root.visible = show;
    if (!show) return;
    const p = this.cloth.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const free = 0.5 - p.getY(i) / 1.51;
      p.setZ(i, blown * free * (0.37 + 0.12 * Math.sin(3 * time + p.getX(i) * 5 - free * 3)));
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

const vermilion = 0x9a3226,
  wood = 0x5a2e2a,
  shade = 0x2b2026,
  gold = 0xc3934a,
  pale = 0xa9b9bd;
/** A frame of carved wood round a stone lantern: four posts, a rail with keyed corners and a gilded knob on each. */
export function frameOf() {
  const m = new Model(),
    w = 0.56,
    top = 1.68;
  for (const x of [-w, w])
    for (const z of [-w, w]) {
      m.put(cube, shade, [x, 0.05, z], [0.13, 0.12, 0.13]);
      m.put(cube, wood, [x, top / 2, z], [0.062, top, 0.062]);
      m.put(ball, gold, [x, top + 0.055, z], [0.045, 0.06, 0.045]);
    }
  // Two sides are enough to be seen. The other two only carry the rail, so that the light stays open to the south.
  for (const k of [-1, 1]) {
    const side = (x: number, y: number, size: Spot, tint: number) => {
      m.put(cube, tint, [k * w, y, x], [size[2], size[1], size[0]]);
      m.put(cube, tint, [x, y, k * w], size);
    };
    side(0, top - 0.04, [2 * w, 0.055, 0.045], wood);
    side(0, top - 0.24, [2 * w, 0.028, 0.03], wood);
    side(0, 0.2, [2 * w, 0.04, 0.036], wood);
    for (const x of [-0.42, -0.21, 0, 0.21, 0.42]) side(x, top - 0.14, [0.024, 0.18, 0.026], x ? wood : gold);
    for (const x of [-1, 1]) {
      side(x * (w - 0.11), top - 0.33, [0.17, 0.024, 0.028], gold);
      side(x * (w - 0.19), top - 0.29, [0.024, 0.085, 0.028], gold);
      side(x * (w - 0.055), top - 0.4, [0.024, 0.14, 0.028], gold);
    }
  }
  return m.build();
}
/** Where the chime hangs from its arm. */
export const chimeHook: Spot = [-0.44, 1.98, 0.02];
/** A bent bamboo pole, and what sways from it: a small roof, five pipes and a leaf of silk that the wind takes. */
export function chimeOf() {
  const pole = new Model(),
    bell = new Model(),
    [x, y, z] = chimeHook,
    stem: Spot[] = [[0.12, -0.05, 0], [0.09, 0.7, 0], [0.03, 1.45, 0], [-0.13, 1.98, 0.01], [x, y + 0.13, z]];
  stem.slice(1).forEach((to, i) => {
    pole.rod(0x7d8a4e, stem[i], to, 0.036 - i * 0.006, 0.031 - i * 0.006);
    pole.put(ball, 0x9aa35f, to, 0.036 - i * 0.005);
  });
  pole.put(cube, shade, [0.12, 0.03, 0], [0.26, 0.1, 0.26]);
  bell.rod(shade, [0, 0.13, 0], [0, 0, 0], 0.008);
  bell.turned(gold, [[0.17, -0.07], [0.11, -0.03], [0.045, 0.01], [0.012, 0.05]]);
  bell.turned(vermilion, [[0.02, -0.075], [0.16, -0.075]]);
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5,
      px = 0.115 * Math.sin(a),
      pz = 0.115 * Math.cos(a),
      low = -0.4 - 0.06 * ((i * 2) % 5) * 0.5;
    bell.rod(shade, [px, -0.07, pz], [px, -0.14, pz], 0.005);
    bell.rod(pale, [px, -0.14, pz], [px, low, pz], 0.02);
  }
  bell.rod(shade, [0, -0.07, 0], [0, -0.6, 0], 0.006);
  bell.put(ball, wood, [0, -0.3, 0], [0.06, 0.03, 0.06]);
  bell.put(cube, vermilion, [0, -0.72, 0], [0.1, 0.25, 0.012]);
  return { pole: pole.build(), bell: bell.build() };
}
