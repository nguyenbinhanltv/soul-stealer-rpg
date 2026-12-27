/** The three works of a guild, on the water before the steps of the dock. Only its members see them, and only finished
 * ones. */
import * as T from 'three';
import { EMBLEMS } from '../emblems';
import type { Hero } from '../world/build';
import { projects, social } from '../world/community';
import { enabled } from '../world/journey';
import { pt } from '../world/shore';
import { cube, Model } from './worldModel';

/** How many works this hero may see, and the crest they carry. Records from before the works count as none. */
export function guildWorks(h?: Hero) {
  const guild = h && enabled(h, 'guild') ? social(h)?.guild : undefined;
  const whole = (n: unknown, most: number) => (Number.isInteger(n) ? Math.min(most, Math.max(0, n as number)) : 0);
  return { done: whole(guild?.stage, projects.length), crest: whole(guild?.crest, dyes.length - 1) };
}
/** Either side of the stepping stones, and clear of the two trails that leave the dock. */
export const worksAt = { lanterns: pt(-2.62, 71.9), flag: pt(-2.85, 70.45), stele: pt(2.95, 70.42) };

// In the order of `crests`: bamboo, lotus, bell, crane.
const dyes = ['#2f6a52', '#94394e', '#9c6521', '#34587e'];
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
  height = 1.6;

export class GuildWorks {
  readonly lanterns = new T.Group();
  readonly flag = new T.Group();
  readonly stele = new T.Group();
  private readonly own: { dispose(): void }[] = [];
  private readonly paper = new T.MeshBasicMaterial({ toneMapped: false });
  private readonly cloth = new T.PlaneGeometry(1.12, 0.74, 10, 5).translate(0.56, 0, 0);
  private readonly canvas = document.createElement('canvas');
  private readonly map = new T.CanvasTexture(this.canvas);
  private readonly dye: T.MeshStandardMaterial;
  private readonly fire: T.Mesh;
  private crest = -1;
  /** `lantern` is the one that hangs on the ferry, `solid` draws what carries its colour on its vertices. */
  constructor(
    lantern: T.Object3D,
    solid: T.MeshStandardMaterial,
    cloth: (map: T.Texture) => T.MeshStandardMaterial,
    private readonly flame: T.MeshBasicMaterial,
    private readonly lamp: T.SpriteMaterial,
  ) {
    [this.lanterns, this.flag, this.stele].forEach((work, i) => (work.name = projects[i]));
    const stand = (model: Model) => {
      const mesh = new T.Mesh(model.build(), solid);
      mesh.castShadow = mesh.receiveShadow = true;
      this.own.push(mesh.geometry);
      return mesh;
    };
    // --- Nhà đèn ---
    const rack = new Model();
    for (const side of [-1, 1]) {
      rack.rod(timber, [(side * width) / 2, -0.4, 0], [(side * width) / 2, height, 0], 0.045, 0.036);
      rack.put(cube, dark, [(side * width) / 2, 0, 0], [0.13, 0.14, 0.13]);
    }
    rack.rod(timber, [-width / 2 - 0.2, height - 0.07, 0], [width / 2 + 0.2, height - 0.07, 0], 0.036);
    rack.rod(dark, [-width / 2 - 0.27, height + 0.02, 0], [width / 2 + 0.27, height + 0.02, 0], 0.026);
    this.lanterns.add(stand(rack));
    const hooks = [-0.6, -0.2, 0.2, 0.6],
      place = new T.Matrix4(),
      hung = new T.Matrix4(),
      slim = new T.Vector3(0.85, 0.85, 0.85);
    lantern.updateMatrixWorld(true);
    lantern.traverse((o) => {
      if (!(o instanceof T.Mesh) || !(o.material instanceof T.MeshStandardMaterial)) return;
      const lit = o.material.name === 'M_Leaf';
      if (lit) {
        this.paper.map = o.material.map;
        this.paper.vertexColors = o.material.vertexColors;
      }
      const row = new T.InstancedMesh(o.geometry, lit ? this.paper : o.material, hooks.length);
      hooks.forEach((x, i) => {
        hung.makeRotationY(i * 0.8).scale(slim).setPosition(x, height - 0.1, 0);
        row.setMatrixAt(i, place.multiplyMatrices(hung, o.matrixWorld));
      });
      row.castShadow = !lit;
      this.own.push(row);
      this.lanterns.add(row);
    });
    const halo = new T.MeshBasicMaterial({
      map: lamp.map,
      transparent: true,
      opacity: 0.55,
      blending: T.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    halo.color = lamp.color;
    const disk = new T.PlaneGeometry(1.05, 1.05),
      glow = new T.InstancedMesh(disk, halo, hooks.length);
    // The camera only ever looks down from the south, so the light can lean towards it once and for all.
    hooks.forEach((x, i) => glow.setMatrixAt(i, place.makeRotationX(-0.65).setPosition(x, height - 0.48, 0.16)));
    this.own.push(halo, disk, glow);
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
  update(h: Hero | undefined, near: boolean, time: number, gust: number) {
    const { done, crest } = guildWorks(h);
    this.lanterns.visible = done > 0;
    this.flag.visible = done > 1;
    this.stele.visible = done > 2;
    if (!near || !done) return;
    this.paper.color.copy(this.flame.color).multiplyScalar(0.36 + 0.02 * Math.sin(time * 5.3));
    if (this.stele.visible) this.fire.scale.y = 1 + 0.16 * Math.sin(time * 9) * Math.sin(time * 5.7);
    if (!this.flag.visible) return;
    if (crest !== this.crest) this.paint(crest);
    const p = this.cloth.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const free = p.getX(i) / 1.12,
        row = Math.floor(i / 11);
      const swell = Math.sin(free * 6.9 - time * 4.6 + row * 0.35),
        sag = free * free * (0.12 - 0.05 * gust);
      p.setZ(i, free * (0.12 + (0.1 + 0.07 * gust) * swell));
      p.setY(i, 0.37 - row * 0.148 - sag + 0.02 * free * Math.sin(time * 3.1 + free * 5));
    }
    p.needsUpdate = true;
    this.cloth.computeVertexNormals();
  }
  dispose() {
    for (const part of this.own) part.dispose();
  }
}
