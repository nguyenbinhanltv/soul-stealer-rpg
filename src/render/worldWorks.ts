/** The three works of a guild, on the water before the steps of the dock, with the lamps members have hung there and
 * the copies they have lent. Only its members see them, and only finished ones. */
import * as T from 'three';
import { EMBLEMS } from '../emblems';
import type { Hero } from '../world/build';
import { lightPrices, projects, social } from '../world/community';
import { memories } from '../world/heritage';
import { enabled } from '../world/journey';
import { numbered, say } from '../world/say';
import { distance, pt, type Point } from '../world/shore';
import { ball, cube, Model, stone } from './worldModel';

/** How many works this hero may see, and the crest they carry. Records from before the works count as none. */
export function guildWorks(h?: Hero) {
  const guild = h && enabled(h, 'guild') ? social(h)?.guild : undefined;
  const whole = (n: unknown, most: number) => (Number.isInteger(n) ? Math.min(most, Math.max(0, n as number)) : 0);
  const done = whole(guild?.stage, projects.length),
    lent = h && enabled(h, 'home') && Array.isArray(guild?.shown) ? guild.shown : [];
  return {
    done,
    crest: whole(guild?.crest, dyes.length - 1),
    lights: done ? whole(guild?.lights, lightPrices.length) : 0,
    shade: whole(guild?.dye, shades.length - 1),
    /** The copies on the shelf that this version knows, each with who has lent it. */
    lent: lent
      .map(({ name, what }) => ({ name, what, k: memories.indexOf(what) }))
      .filter((e) => e.k >= 0)
      .slice(0, places.length),
  };
}
/** Either side of the stepping stones, and clear of the two trails that leave the dock. */
export const worksAt = { lanterns: pt(-2.62, 71.9), flag: pt(-2.85, 70.45), stele: pt(2.95, 70.42) };
/** Where the copies stand on the board under the lanterns, from its middle. The latest one has the middle. */
const places = [0, -0.52, 0.52];
/** Metres from which the name of whoever lent a copy can be read. */
const readable = 3.2;

// In the order of `crests`: bamboo, lotus, bell, crane.
const dyes = ['#2f6a52', '#94394e', '#9c6521', '#34587e'];
// In the order of the colours a guild can choose. The first is the light every lantern has.
const shades = [undefined, '#7fd6a6', '#ff9cab', '#a5c8f2'].map((c) => (c ? new T.Color(c) : undefined));
const signs = [
  'M11 21.5V3M9 9H13M9 15H13M13 8.5C15 4.5 18.5 3.5 21.5 4.5C20 8.5 16.5 9.8 13 8.5' +
    'M10.5 14.5C8 10.5 5 10 2.5 11.5C4.5 14.8 7.5 15.8 10.5 14.5',
  EMBLEMS.lotus,
  'M12 2.5V5M6.8 17C7 10.5 7.5 5 12 5C16.5 5 17 10.5 17.2 17L19 19.5H5ZM7 13.5H17M12 19.5V21.5',
  'M2.5 13C6.5 8.5 12.5 8.5 15.5 11.5C18 9 14 6.5 16.5 3.5C17.3 2.7 18.3 3 18.5 4L22 5.5' +
    'M2.5 13C6.5 17.5 13 17 15.5 11.5M8.5 15.8L8 21.5M11.5 15.5L12.5 21.5',
];
const timber = 0x4b2f29,
  dark = 0x241e27,
  gold = 0xc3934a;
const width = 1.75,
  height = 1.6,
  /** The beam of the lamps that were hung for ash. */
  upper = height + 0.72;

/** A small copy of each keepsake, in the order of `memories`. They stand on a board, their foot at zero. */
function keepsake(k: number) {
  const m = new Model();
  m.put(cube, dark, [0, 0.02, 0], [0.3, 0.04, 0.24]);
  if (k === 0)
    for (const [x, tall, lean] of [[-0.07, 0.34, 0.03], [0.01, 0.44, 0], [0.08, 0.27, -0.03]]) {
      m.rod(0x5d7f4a, [x, 0.03, 0], [x - lean, tall, 0], 0.026, 0.022);
      m.rod(0x8ba266, [x - lean * 0.5, tall * 0.5, 0], [x - lean * 0.54, tall * 0.5 + 0.02, 0], 0.031);
    }
  if (k === 1 || k === 6) {
    const [paper, frame] = k === 1 ? [0xe9b25d, timber] : [0x5d6f8c, 0x18161c];
    m.turned(paper, [[0.06, 0.07], [0.115, 0.14], [0.115, 0.26], [0.06, 0.33]]);
    m.turned(frame, [[0.1, 0.03], [0.07, 0.07], [0, 0.07]]);
    m.turned(frame, [[0.15, 0.31], [0.05, 0.38], [0.02, 0.44], [0, 0.44]]);
  }
  if (k === 2) {
    m.rod(timber, [0, 0.03, -0.05], [0, 0.46, -0.05], 0.014);
    m.rod(timber, [0, 0.45, -0.06], [0, 0.45, 0.05], 0.011);
    m.put(ball, gold, [0, 0.36, 0.04], 0.036);
    m.turned(0xc0392e, [[0.012, 0.44], [0.014, 0.38], [0.03, 0.33], [0.052, 0.12], [0, 0.12]], 1, [0, 0, 0.04]);
  }
  if (k === 3) {
    m.put(stone, 0x7f7c78, [0, 0.17, 0], [0.15, 0.17, 0.11], [0.2, 0.5, 0.1]);
    m.turned(gold, [[0.142, 0.16], [0.152, 0.175], [0.142, 0.19]], [1, 1, 0.76]);
  }
  if (k === 4) {
    for (const x of [-0.13, 0.13]) m.put(cube, timber, [x, 0.12, 0], [0.028, 0.2, 0.09]);
    m.rod(0xb9c2c8, [-0.05, 0.23, 0], [0.26, 0.23, 0], 0.017, 0.006);
    m.rod(gold, [-0.065, 0.23, 0], [-0.045, 0.23, 0], 0.042);
    m.rod(dark, [-0.2, 0.23, 0], [-0.065, 0.23, 0], 0.018);
  }
  if (k === 5) {
    m.turned(timber, [[0.02, 0.04], [0.09, 0.05], [0.12, 0.11], [0.1, 0.11], [0, 0.07]], [1.4, 1, 0.85]);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      m.put(ball, i % 2 ? 0xe2a0ad : 0xf0c6c9, [0.06 * Math.sin(a), 0.16, 0.06 * Math.cos(a)], [0.032, 0.075, 0.032], [
        0.5 * Math.cos(a),
        0,
        -0.5 * Math.sin(a),
      ]);
    }
    m.put(ball, gold, [0, 0.15, 0], 0.03);
  }
  return m.build();
}

export class GuildWorks {
  readonly lanterns = new T.Group();
  readonly flag = new T.Group();
  readonly stele = new T.Group();
  readonly shelf = new T.Group();
  private readonly copies: T.Mesh[] = [];
  private readonly models: (T.BufferGeometry | undefined)[] = [];
  private lent: ReturnType<typeof guildWorks>['lent'] = [];
  private readonly rows: T.InstancedMesh[] = [];
  private readonly frames: T.BufferGeometry[];
  private readonly posts: T.Mesh;
  private readonly halo: T.MeshBasicMaterial;
  private readonly own: { dispose(): void }[] = [];
  private readonly paper = new T.MeshBasicMaterial({ toneMapped: false });
  private readonly cloth = new T.PlaneGeometry(1.12, 0.74, 10, 5).translate(0.56, 0, 0);
  private readonly canvas = document.createElement('canvas');
  private readonly map = new T.CanvasTexture(this.canvas);
  private readonly dye: T.MeshStandardMaterial;
  private readonly fire: T.Mesh;
  private crest = -1;
  /** `lantern` is the one that hangs on the ferry, `solid` draws what carries its colour on its vertices, and `finish` goes over each of those once. */
  constructor(
    lantern: T.Object3D,
    solid: T.MeshStandardMaterial,
    cloth: (map: T.Texture) => T.MeshStandardMaterial,
    private readonly flame: T.MeshBasicMaterial,
    private readonly lamp: T.SpriteMaterial,
    finish: <G extends T.BufferGeometry>(shape: G) => G = (shape) => shape,
  ) {
    [this.lanterns, this.flag, this.stele].forEach((work, i) => (work.name = projects[i]));
    const stand = (model: Model) => {
      const mesh = new T.Mesh(finish(model.build()), solid);
      mesh.castShadow = mesh.receiveShadow = true;
      this.own.push(mesh.geometry);
      return mesh;
    };
    // --- Nhà đèn ---
    const rack = (tall: boolean) => {
      const m = new Model(),
        top = tall ? upper + 0.05 : height;
      for (const side of [-1, 1]) {
        const x = (side * width) / 2;
        m.rod(timber, [x, -0.4, 0], [x, top, 0], 0.045, 0.036);
        m.put(cube, dark, [x, 0, 0], [0.13, 0.14, 0.13]);
      }
      m.rod(timber, [-width / 2 - 0.2, height - 0.07, 0], [width / 2 + 0.2, height - 0.07, 0], 0.036);
      m.rod(dark, [-width / 2 - 0.27, height + 0.02, 0], [width / 2 + 0.27, height + 0.02, 0], 0.026);
      // The second beam, for the lamps that were hung for ash.
      if (tall) m.rod(timber, [-width / 2 - 0.2, upper - 0.03, 0], [width / 2 + 0.2, upper - 0.03, 0], 0.03);
      return m;
    };
    this.posts = stand(rack(false));
    this.lanterns.add(this.posts);
    this.frames = [this.posts.geometry, finish(rack(true).build())];
    this.own.push(this.frames[1]);
    const row = [-0.6, -0.2, 0.2, 0.6],
      // The lamps of the work itself, then the others from the middle outwards.
      hooks = [
        ...row.map((x) => [x, height - 0.1, 0.85]),
        ...[-0.2, 0.2, -0.6, 0.6].map((x) => [x, upper - 0.05, 0.7]),
      ],
      place = new T.Matrix4(),
      hung = new T.Matrix4(),
      slim = new T.Vector3();
    lantern.updateMatrixWorld(true);
    lantern.traverse((o) => {
      if (!(o instanceof T.Mesh) || !(o.material instanceof T.MeshStandardMaterial)) return;
      const lit = o.material.name === 'M_Leaf';
      if (lit) {
        this.paper.map = o.material.map;
        this.paper.vertexColors = o.material.vertexColors;
      }
      const row = new T.InstancedMesh(o.geometry, lit ? this.paper : o.material, hooks.length);
      hooks.forEach(([x, y, size], i) => {
        hung.makeRotationY(i * 0.8).scale(slim.setScalar(size)).setPosition(x, y, 0);
        row.setMatrixAt(i, place.multiplyMatrices(hung, o.matrixWorld));
      });
      row.castShadow = !lit;
      this.own.push(row);
      this.rows.push(row);
      this.lanterns.add(row);
    });
    const halo = (this.halo = new T.MeshBasicMaterial({
      map: lamp.map,
      transparent: true,
      opacity: 0.55,
      blending: T.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }));
    const disk = new T.PlaneGeometry(1.05, 1.05),
      glow = new T.InstancedMesh(disk, halo, hooks.length);
    // The camera only ever looks down from the south, so the light can lean towards it once and for all.
    hooks.forEach(([x, y, size], i) => {
      place.makeRotationX(-0.65).scale(slim.setScalar(size / 0.85));
      glow.setMatrixAt(i, place.setPosition(x, y - 0.45 * size, 0.16));
    });
    this.own.push(halo, disk, glow);
    this.rows.push(glow);
    this.lanterns.add(glow);
    // --- Cột cờ ---
    const pole = new Model();
    pole.rod(timber, [0, -0.1, 0], [0, 2.14, 0], 0.042, 0.028);
    pole.rod(gold, [0, 2.14, 0], [0, 2.26, 0], 0.035, 0.004);
    pole.put(cube, dark, [0, 0.05, 0], [0.3, 0.12, 0.3]);
    for (const y of [1.29, 2.03]) pole.rod(dark, [0, y, 0], [0.07, y, 0], 0.014);
    this.canvas.width = 256;
    this.canvas.height = 168;
    this.map.colorSpace = T.SRGBColorSpace;
    this.dye = cloth(this.map);
    const banner = new T.Mesh(this.cloth, this.dye);
    banner.position.set(0.05, 1.67, 0);
    banner.castShadow = true;
    this.flag.add(stand(pole), banner);
    // --- Bia lưu danh ---
    const slab = new T.Shape();
    slab.moveTo(-0.36, 0).lineTo(-0.36, 1.06).quadraticCurveTo(-0.34, 1.34, 0, 1.38);
    slab.quadraticCurveTo(0.34, 1.34, 0.36, 1.06).lineTo(0.36, 0).closePath();
    const block = new T.ExtrudeGeometry(slab, { depth: 0.15, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1 });
    const tablet = new Model();
    tablet.put(cube, 0x504c49, [0, 0.06, 0], [1.02, 0.14, 0.66]);
    tablet.put(cube, 0x625d58, [0, 0.18, -0.03], [0.86, 0.12, 0.44]);
    tablet.put(block, 0x7d776e, [0, 0.22, -0.13]);
    const front = 0.045;
    // Three great signs, then the names of those who gave, column by column.
    for (const x of [-0.17, 0, 0.17]) {
      tablet.put(cube, gold, [x, 1.36, front], [0.1, 0.02, 0.012]);
      tablet.put(cube, gold, [x, 1.31, front], [0.02, 0.12, 0.012]);
      tablet.put(cube, gold, [x + 0.01, 1.27, front], [0.085, 0.018, 0.012], [0, 0, 0.35]);
    }
    for (const side of [-1, 1]) tablet.put(cube, gold, [side * 0.31, 0.74, front], [0.012, 0.86, 0.012]);
    for (let column = 0; column < 5; column++)
      for (let k = 0; k < 8 - (column % 3); k++) {
        const x = (column - 2) * 0.115,
          y = 1.12 - k * 0.1;
        tablet.put(cube, dark, [x, y, front], [0.055, 0.013, 0.01], [0, 0, ((k * 7 + column * 3) % 5) * 0.12 - 0.2]);
        tablet.put(cube, dark, [x + (((k + column) % 3) - 1) * 0.012, y - 0.02, front], [0.012, 0.055, 0.01]);
      }
    tablet.turned(0x6d4f2e, [[0.05, 0], [0.04, 0.03], [0.115, 0.1], [0.095, 0.1], [0.02, 0.05]], 1, [0, 0.13, 0.25]);
    const drop = new T.LatheGeometry(
      [[0.008, 0], [0.045, 0.05], [0.036, 0.11], [0.014, 0.18], [0, 0.23]].map(([r, y]) => new T.Vector2(r, y)),
      8,
    );
    this.fire = new T.Mesh(drop, this.flame);
    this.fire.position.set(0, 0.2, 0.25);
    const shine = new T.Sprite(this.lamp);
    shine.position.set(0, 0.31, 0.3);
    shine.scale.setScalar(0.95);
    this.stele.add(stand(tablet), this.fire, shine);
    block.dispose();
    // --- What members have lent ---
    const board = new Model();
    board.put(cube, timber, [0, 0.3, 0], [width + 0.12, 0.05, 0.36]);
    board.put(cube, dark, [0, 0.265, 0.13], [width - 0.1, 0.03, 0.03]);
    this.shelf.name = 'Kệ trưng bày';
    this.shelf.add(stand(board));
    for (const x of places) {
      const copy = new T.Mesh(undefined, solid);
      copy.geometry.dispose();
      copy.castShadow = true;
      copy.position.set(x, 0.325, 0);
      this.copies.push(copy);
      this.shelf.add(copy);
    }
    this.own.push(this.paper, this.cloth, this.map, this.dye, drop);
  }
  private paint(crest: number) {
    this.crest = crest;
    const g = this.canvas.getContext('2d')!;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = dyes[crest];
    g.fillRect(0, 0, 256, 168);
    g.strokeStyle = '#d9a75c';
    g.lineWidth = 5;
    g.strokeRect(10, 10, 236, 148);
    g.translate(128 - 60, 84 - 60);
    g.scale(5, 5);
    g.strokeStyle = '#fae9ca';
    g.lineWidth = 1.7;
    g.lineCap = g.lineJoin = 'round';
    g.stroke(new Path2D(signs[crest]));
    this.map.needsUpdate = true;
  }
  /** The copy somebody stands before, with the name of who has lent it. From further off nobody is named. */
  label(p: Point) {
    if (!this.shelf.visible) return;
    const [near] = this.lent
      .map(({ name, k }, i) => {
        const at = pt(worksAt.lanterns.x + places[i], worksAt.lanterns.z);
        // Under the board, where it covers neither the copies nor the lanterns. Names are drawn 1.8 above this.
        return { ...at, y: -1.75, said: say('field.lentBy', { memory: numbered('memory', k), name }), far: distance(at, p) };
      })
      .sort((a, b) => a.far - b.far);
    return near && near.far <= readable ? near : undefined;
  }
  private lay(lent: typeof this.lent) {
    this.lent = lent;
    this.copies.forEach((copy, i) => {
      copy.visible = i < lent.length;
      if (copy.visible) copy.geometry = this.models[lent[i].k] ??= keepsake(lent[i].k);
    });
  }
  /** `blows` is the clock that its flag flutters by. */
  update(h: Hero | undefined, near: boolean, time: number, gust: number, blows = time) {
    const { done, crest, lights, shade, lent } = guildWorks(h);
    this.shelf.visible = done > 0 && lent.length > 0;
    if (lent.length !== this.lent.length || lent.some((e, i) => e.k !== this.lent[i].k || e.name !== this.lent[i].name))
      this.lay(lent);
    this.lanterns.visible = done > 0;
    this.flag.visible = done > 1;
    this.stele.visible = done > 2;
    if (!near || !done) return;
    this.posts.geometry = this.frames[lights ? 1 : 0];
    for (const row of this.rows)
      if (row.count !== 4 + lights) {
        row.count = 4 + lights;
        row.boundingSphere = null;
      }
    const tint = shades[shade],
      flicker = 0.36 + 0.02 * Math.sin(time * 5.3);
    // A dyed lantern is as bright as the others and follows the evening in the same way.
    const strength = ({ r, g, b }: T.Color) => Math.max(r, g, b);
    this.paper.color.copy(tint ?? this.flame.color).multiplyScalar(flicker * (tint ? strength(this.flame.color) : 1));
    this.halo.color.copy(tint ?? this.lamp.color).multiplyScalar(tint ? strength(this.lamp.color) : 1);
    if (this.stele.visible) this.fire.scale.y = 1 + 0.16 * Math.sin(time * 9) * Math.sin(time * 5.7);
    if (!this.flag.visible) return;
    if (crest !== this.crest) this.paint(crest);
    const p = this.cloth.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const free = p.getX(i) / 1.12,
        row = Math.floor(i / 11);
      const swell = Math.sin(free * 6.9 - blows * 4.6 + row * 0.35),
        sag = free * free * (0.12 - 0.05 * gust);
      p.setZ(i, free * (0.12 + (0.1 + 0.07 * gust) * swell));
      p.setY(i, 0.37 - row * 0.148 - sag + 0.02 * free * Math.sin(blows * 3.1 + free * 5));
    }
    p.needsUpdate = true;
    this.cloth.computeVertexNormals();
  }
  dispose() {
    for (const part of [...this.own, ...this.models]) part?.dispose();
  }
}
