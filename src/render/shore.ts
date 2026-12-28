import * as T from 'three';
import { StoneRow } from './worldQuality';
import { boons } from '../world/huntingGrounds';
import { boatMark, court } from '../world/runs';
import {
  camps,
  distance,
  lakePlaces,
  offset,
  origin,
  places,
  pt,
  stones,
  toward,
  trees,
  winterCamps,
  trails,
  type Point,
} from '../world/shore';
import type { Area, Hero } from '../world/build';
import { chimeHook, chimeOf, CraneBanner, frameOf } from './worldFinery';
import { setUp } from '../world/looks';
import { wornFinery } from '../world/market';
import { afloat, display, scene, heritage, wick } from '../world/heritage';
import { fallTicks, type Frame } from '../world/protocol';
import { LAYER_REFLECT, type AssetName, type QualitySettings } from './contracts';
import { createPond, type PondContext } from './world/water';
import { LANTERN_LIGHTS, WATER_LEVEL } from './environment';
import { stageSurface } from './world/diorama';
import { stylize } from './stylized';
import { WorldCover } from './worldCover';
import { figureOf, folk, met, type Person } from './worldFolk';
import { handleOf, hook, lightsOf, wickAt, wickRow } from './worldWick';
import { GuildWorks, worksAt } from './worldWorks';
import { FERRY } from '../game/config';

/** On the edge of the dock, between the lamps on the right. */
export const chimeAt = pt(4.6, 75.1);

const tau = Math.PI * 2;
function rng(seed: number) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
}
function paint(area: Area, winter: boolean) {
  const lake = area === 'lake',
    rand = rng(138);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 2048;
  const g = canvas.getContext('2d')!;
  g.scale(6, 6);
  g.translate(1024 / 6, 1024 / 6);
  g.fillStyle = lake ? '#607e88' : '#324b45';
  g.fillRect(-180, -180, 360, 360);
  for (let i = 0; i < 12000; i++) {
    const x = rand() * 344 - 172,
      z = rand() * 344 - 172,
      r = 1 + rand() * 13;
    const grad = g.createRadialGradient(x, z, 0, x, z, r);
    grad.addColorStop(0, i % 2 ? '#16293640' : lake ? '#adbfd638' : '#ae985638');
    grad.addColorStop(1, 'transparent');
    g.fillStyle = grad;
    g.fillRect(x - r, z - r, 2 * r, 2 * r);
  }
  const track = (path: Point[]) => {
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.beginPath();
    path.forEach((p) => g.lineTo(p.x, p.z));
    for (const w of [7, 5, 3.5, 2]) {
      g.strokeStyle = lake ? '#c9ebf22f' : '#c0ad8428';
      g.lineWidth = w;
      g.stroke();
    }
  };
  trails(area, winter).forEach(track);
  if (lake) {
    const pass = winter ? lakePlaces.ice.x : lakePlaces.crossing.x;
    g.fillStyle = '#172f42';
    g.fillRect(-180, -21, 360, 12);
    g.fillStyle = winter ? '#82c4d5' : '#aaa89d';
    g.fillRect(pass - 5, -21, 10, 12);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = '#cffaff45';
      g.fillRect(rand() * 320 - 160, -21 + rand() * 12, rand() * 3, 0.06);
    }
  } else {
    g.fillStyle = '#193b47';
    g.beginPath();
    g.ellipse(33, 84, 14, 27, -0.5, 0, tau);
    g.fill();
    for (let i = 0; i < 600; i++) {
      g.fillStyle = '#bedfdf30';
      g.fillRect(22 + rand() * 20, 65 + rand() * 34, rand() * 2, 0.07);
    }
  }
  for (let i = 0; i < 95000; i++) {
    g.fillStyle = i % 3 ? '#141e2d44' : '#e8dab540';
    g.fillRect(rand() * 338 - 169, rand() * 250 - 125, 0.05 + rand() * 0.45, 0.05 + rand() * 0.12);
  }
  for (const c of lake ? winterCamps : camps) {
    g.beginPath();
    g.arc(c.x, c.z, 7, 0, tau);
    g.fillStyle = '#533a2928';
    g.fill();
  }
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
const sharedPlane = new T.PlaneGeometry(1, 1);
function plane(width: number, depth: number, material: T.Material) {
  const mesh = new T.Mesh(sharedPlane, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.scale.set(width, depth, 1);
  return mesh;
}
export function radial() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 96;
  const g = canvas.getContext('2d')!,
    grad = g.createRadialGradient(48, 48, 0, 48, 48, 48);
  grad.addColorStop(0, 'white');
  grad.addColorStop(0.35, 'rgba(255,255,255,.52)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 96, 96);
  return new T.CanvasTexture(canvas);
}
export class Shore {
  root = new T.Group();
  private readonly rows: StoneRow[] = [];
  private tiles = new Map<string, T.Group>();
  private stalks = new Map<number, T.Object3D>();
  private texture: T.CanvasTexture;
  private ground: T.MeshStandardMaterial;
  private random = rng(40);
  private cover = new WorldCover();
  private granite = new T.MeshStandardMaterial({ color: 0x68645c, roughness: 0.92, flatShading: true });
  private snow = new T.MeshStandardMaterial({ color: 0xb9d4d9, roughness: 0.81, flatShading: true });
  private basalt = new T.MeshStandardMaterial({ color: 0x373641, roughness: 0.91, flatShading: true });
  private painted = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  private gap = new T.Group();
  private craft = new T.Group();
  private elapsed = 0;
  private shadow = new T.MeshBasicMaterial({ color: 0x100c21, transparent: true, opacity: 0.73, depthWrite: false });
  private lamp = new T.SpriteMaterial({
    color: 0xffb555,
    opacity: 0.65,
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  private blossom = new T.Group();
  private border = new T.Group();
  private lotus = new T.Group();
  private banner?: CraneBanner;
  /** What the trades made for this player's own dock. */
  private frame = new T.Group();
  private chime = new T.Group();
  private epilogue = new T.Group();
  /** One for each answer of the first chapter. */
  private wicks = new T.Group();
  private wickParts: T.BufferGeometry[] = [];
  private shelf = new T.Group();
  private offering = new T.Group();
  private afloat = new T.Group();
  private works?: GuildWorks;
  private people: { who: Person; body: T.Group; figure: T.Mesh }[] = [];
  /** Whoever of the story stands in this area for this player. */
  company: Person[] = [];
  private hall = new T.Group();
  private altar: T.Group[] = [];
  private launch = new T.Group();
  private pond: ReturnType<typeof createPond>;
  private wet = new T.Group();
  private waterParts: T.BufferGeometry[] = [];
  private lamps: { point: Point; light: T.Object3D; glow: T.Object3D; watch?: string }[] = [];
  private foot = pt(Infinity, Infinity);
  private grass: T.InstancedMesh[] = [];
  private grassMaterial = new T.MeshLambertMaterial({ side: T.DoubleSide });
  private grassGeometry = new T.BufferGeometry();
  private flame = new T.MeshBasicMaterial({ toneMapped: false });
  private surfaces = new Map<T.MeshStandardMaterial, T.MeshStandardMaterial>();
  constructor(
    private readonly context: PondContext,
    readonly area: Area,
    readonly winter: boolean,
    glow: T.Texture,
    readonly preview = false,
  ) {
    const { assets } = context;
    this.pond = createPond(context);
    const { water } = this.pond;
    water.position.set(origin.x, 0, origin.z);
    this.wet.add(water);
    this.root.add(this.wet);
    this.shadow.map = this.lamp.map = glow;
    const lake = area === 'lake',
      rand = this.random;
    this.texture = paint(area, winter);
    this.ground = stylize(new T.MeshStandardMaterial({ map: this.texture, roughness: 0.93 }), context.env, {
      rim: 0.18,
      detail: 1.5,
      lamp: 0.62,
      snow: lake,
    });
    for (const material of [this.granite, this.basalt, this.snow])
      stylize(material, context.env, { detail: 0.75, rim: 0.3, snow: true });
    stylize(this.painted, context.env, { detail: 0.35, rim: 0.45, lamp: 0.8, snow: true });
    const ground = plane(2048 / 6, 2048 / 6, this.ground);
    ground.position.y = -0.135;
    ground.receiveShadow = true;
    this.root.add(ground);
    const add = (obj: T.Object3D, p: Point, y = 0, scale = 1, turn = 0) => {
      const ix = Math.floor(p.x / 32),
        iz = Math.floor(p.z / 32),
        key = ix + ',' + iz;
      if (!this.tiles.has(key)) {
        const tile = new T.Group();
        tile.userData.center = pt(ix * 32 + 16, iz * 32 + 16);
        this.tiles.set(key, tile);
        this.root.add(tile);
      }
      obj.position.set(p.x, y, p.z);
      obj.rotation.y = turn;
      obj.scale.setScalar(scale);
      if (distance(p, origin) < 38 || (lake && Math.abs(p.z + 15) < 18)) obj.traverse((o) => o.layers.enable(LAYER_REFLECT));
      this.tiles.get(key)!.add(obj);
      return obj;
    };
    const mesh = (a: AssetName, n: string) => {
      const body = assets.node(a, n).clone();
      if (n === 'stone_peak' || a === 'ice') return body;
      body.traverse((o) => {
        if (!(o instanceof T.Mesh) || !(o.material instanceof T.MeshStandardMaterial)) return;
        if (n === 'lantern_light') {
          o.material = this.flame;
          return;
        }
        const source = o.material;
        let mat = this.surfaces.get(source);
        if (!mat) {
          mat =
            a === 'trees'
              ? stylize(
                  source.clone(),
                  context.env,
                  n.startsWith('foliage')
                    ? { wind: 0.14, rim: 0.3, softNormals: true }
                    : { rim: 0.35, detail: 0.6, snow: true },
                )
              : n === 'lantern_stone'
                ? stylize(source.clone(), context.env, { rim: 0.4, lamp: 0.3, detail: 0.7, snow: true, wet: true })
                : stageSurface(source, context.env);
          this.surfaces.set(source, mat);
        }
        o.material = mat;
        o.receiveShadow = true;
        o.castShadow = a !== 'diorama' && a !== 'trees' && !n.startsWith('lotus');
      });
      return body;
    };
    const rock = (p: Point, size: number, high = 1, material = lake ? this.snow : this.granite) => {
      const body = mesh('props', 'stone_peak');
      body.traverse((part) => {
        if (part instanceof T.Mesh) {
          part.material = material;
          part.receiveShadow = true;
        }
      });
      add(body, p, -0.16 * size, size, rand() * tau);
      body.scale.y *= high;
      if (size * high > 1.5) this.cover.add(body, size * 0.75, size * high);
      return body;
    };
    const shade = (p: Point, r: number) => {
      const obj = add(plane(1, 1, this.shadow), p, 0.021);
      obj.scale.set(r, r * 0.78, 1);
    };
    const tree = (p: Point, size: number) => {
      const v = rand() > 0.45 ? 'a' : 'b',
        turn = rand() * tau;
      const season = lake ? 'winter' : p.x < -30 ? 'summer' : p.z < 20 ? 'autumn' : 'spring';
      this.cover.add(add(mesh('trees', 'trunk_' + v), p, 0, size, turn), 1.7 * size, 5.6 * size);
      this.cover.add(add(mesh('trees', 'foliage_' + season + '_' + v), p, 0, size, turn), 3.4 * size, 6.1 * size);
      shade(p, 6 * size);
    };
    const lamp = (p: Point, watch?: string) => {
      this.cover.add(add(mesh('props', 'lantern_stone'), p), 0.85, 1.8);
      const light = add(mesh('props', 'lantern_light'), p);
      this.cover.add(light, 0.85, 1.8);
      const glow = add(new T.Sprite(this.lamp), p, 1.26, 2.8);
      this.lamps.push({ point: p, light, glow, watch });
      shade(p, 2.3);
    };
    const landmarks = lake ? Object.values(lakePlaces) : Object.values(places);
    for (let i = 0; i < 830; i++) {
      const p = pt(rand() * 320 - 160, rand() * 236 - 118);
      if (landmarks.some((v) => distance(p, v) < 7) || distance(p, origin) < 17 || (lake && Math.abs(p.z + 15) < 7))
        continue;
      if (i % 4 === 0) tree(p, 0.65 + rand() * 0.64);
      else if (i % 3) add(mesh('props', 'reeds'), p, -0.05, 0.35 + rand() * 0.8, tau * rand());
      else rock(p, 0.35 + rand() * 0.8);
    }
    // Small tufts share a mesh within a tile. The GPU only sees patches inside the view.
    const blades: number[] = [];
    for (let i = 0; i < 7; i++) {
      const theta = (i * tau) / 7,
        x = Math.sin(theta),
        z = Math.cos(theta),
        h = 0.17 + 0.12 * rand();
      blades.push(
        0.08 * x - 0.03 * z,
        0,
        0.08 * z + 0.03 * x,
        0.08 * x + 0.03 * z,
        0,
        0.08 * z - 0.03 * x,
        0.22 * x,
        h,
        0.22 * z,
      );
    }
    this.grassGeometry.setAttribute('position', new T.Float32BufferAttribute(blades, 3));
    this.grassGeometry.computeVertexNormals();
    const twig = new T.Object3D();
    const shades = (lake ? [0x94adb2, 0xb1cedc, 0xd8e0df] : [0x405b41, 0x729051, 0xa49d5a, 0xa2b877]).map(
      (c) => new T.Color(c),
    );
    for (let ix = -5; ix < 5; ix++)
      for (let iz = -4; iz < 4; iz++) {
        const patch = new T.InstancedMesh(this.grassGeometry, this.grassMaterial, 350);
        patch.count = 0;
        const center = pt(32 * ix + 16, 32 * iz + 16);
        for (let i = 0; i < 350; i++) {
          const x = rand() * 32 - 16,
            z = rand() * 32 - 16;
          const p = pt(center.x + x, center.z + z);
          if (
            Math.abs(p.z) > 112 ||
            distance(p, origin) < 15 ||
            landmarks.some((q) => distance(p, q) < 4.3) ||
            (lake ? Math.abs(p.z + 15) < 8 : distance(p, places.ferry) < 14)
          )
            continue;
          twig.position.set(x, -0.13, z);
          twig.rotation.y = rand() * tau;
          twig.scale.setScalar(0.53 + rand() * 0.79);
          twig.updateMatrix();
          patch.setMatrixAt(patch.count, twig.matrix);
          patch.setColorAt(patch.count++, shades[Math.floor(rand() * shades.length)]);
        }
        add(patch, center);
        this.grass.push(patch);
      }
    const waterPatch = (geometry: T.BufferGeometry, p: Point, angle = 0) => {
      const uv = geometry.getAttribute('uv');
      for (let i = 0; i < uv.count; i++) uv.setXY(i, 0, 0.75);
      const patch = new T.Mesh(geometry, this.pond.water.material);
      patch.position.set(p.x, WATER_LEVEL - 0.012, p.z);
      patch.rotation.y = angle;
      patch.receiveShadow = true;
      this.wet.add(patch);
      this.waterParts.push(geometry);
    };
    if (!lake) {
      const bay = new T.CircleGeometry(1, 64).rotateX(-Math.PI / 2).scale(14, 1, 27);
      waterPatch(bay, pt(33, 84), 0.5);
      for (const name of ['ground', 'grass', 'bridge', 'gate', 'tower', 'boat']) {
        add(mesh('diorama', name), origin, name === 'ground' ? 0 : -0.05);
      }
      for (const p of [pt(-8, 67), pt(8, 68), pt(-11, 79), pt(12, 77), pt(15, 69), pt(-12, 71)]) tree(p, 1.2);
      for (const p of [pt(-4, 73), pt(4, 73), pt(-4, 83), pt(4, 83), places.shrine, places.grove, places.bridge]) lamp(p);
      // Keep the forge bell's bright glyphs clear of the rank and route at spawn.
      for (const p of [places.forge, places.boss]) {
        const bell = offset(p, p === places.forge ? -Math.PI / 2 : Math.PI, 1.7);
        this.cover.add(add(assets.instantiate('bell'), bell, 0.1), 2.2, 3.4);
      }
      for (const p of stones) rock(p, 2.4, 0.84);
      trees.forEach((p, i) => {
        const stalk = add(mesh('grove', 'bamboo_stalk'), p, 0, 0.85);
        this.stalks.set(i, stalk);
        this.cover.add(stalk, 1.3, 5.5);
      });
      for (const p of [places.gate, places.boss, places.shrine, places.bridge, places.grove]) {
        const large = p === places.gate || p === places.boss;
        const scale = large ? 0.85 : 0.49;
        const rows = new Map<T.Object3D, T.Mesh[]>();
        add(mesh('diorama', 'ground'), p, 0, scale);
        for (const side of [-1, 1]) {
          lamp(pt(p.x + side * (large ? 5 : 3), p.z - (large ? 4 : 2.5)));
          tree(pt(p.x + side * (large ? 8.3 : 5.4), p.z - 6.7), 1.3);
          for (let i = 0; i < 6; i++) {
            const outcrop = rock(pt(p.x + side * (4.5 + rand() * 5), p.z - 5 - rand() * 4), 1 + rand() * 2, 0.6 + rand(), this.basalt);
            // Quality can change without rebuilding the map. Keep the same rocks available both ways.
            const tile = outcrop.parent!;
            const row = rows.get(tile) ?? [];
            outcrop.traverse(part => { if (part instanceof T.Mesh) row.push(part); });
            rows.set(tile, row);
          }
        }
        for (const [tile, pieces] of rows)
          if (pieces.length > 1 && pieces.every(m => m.geometry === pieces[0].geometry && m.layers.mask === pieces[0].layers.mask))
            this.rows.push(new StoneRow(pieces, tile));
      }
      // Each viewer reconstructs the dock from their own story. None of these props is a collision body.
      add(this.epilogue, pt(2.8, 75.65));
      const miniature = (key: string) => {
        const item = new T.Group();
        if (key === 'bell') item.add(assets.instantiate('bell'));
        if (key === 'boat') item.add(mesh('ferry', 'ferry_body'), mesh('ferry', 'ferry_lamp'));
        if (key === 'lamp') item.add(mesh('props', 'lantern_stone'), mesh('props', 'lantern_light'));
        if (key === 'reed') item.add(mesh('grove', 'bamboo_stalk'));
        if (key === 'flower') item.add(mesh('props', 'lotus_flower'));
        if (key === 'stone') item.add(mesh('diorama', 'ground'));
        return item;
      };
      const place = (group: T.Group, key: string, x: number, y: number, z: number, scale: number, angle = 0) => {
        const part = miniature(key);
        part.position.set(x, y, z);
        part.scale.setScalar(scale);
        part.rotation.y = angle;
        group.add(part);
        return part;
      };
      add(this.border, pt(-3.1, 75.65));
      add(this.lotus, pt(2.8, 75.65));
      for (let i = 0; i < 5; i++) {
        const a = (i - 2) * 0.61;
        const stone = mesh('props', 'stone_peak');
        stone.traverse((o) => {
          if (o instanceof T.Mesh) o.material = i % 2 ? this.granite : this.basalt;
        });
        stone.position.set(1.1 * Math.sin(a), -0.055, 1.06 * Math.cos(a));
        stone.rotation.y = a;
        stone.scale.set(0.5, 0.28 + (i % 2) * 0.13, 0.37);
        this.border.add(stone);
        place(this.lotus, 'flower', 1.2 * Math.sin(a), 0.06, 1.08 * Math.cos(a), 1.48 + (i % 2) * 0.59, a);
      }
      this.banner = new CraneBanner();
      add(this.banner.root, pt(-4.4, 74.6), 0, 1, 0.24);
      place(this.epilogue, 'lamp', 0.82, 0, 0.45, 0.9).name = 'dock lamp';
      place(this.epilogue, 'bell', 0.98, 0, 0.56, 0.51).name = 'forge bell';
      place(this.epilogue, 'boat', -0.3, 0, -0.7, 0.51, 0.87).name = 'boat';
      place(this.epilogue, 'bell', -0.45, 0, -0.6, 0.74).name = 'dock bell';
      const cloth = (map: T.Texture) =>
        stylize(new T.MeshStandardMaterial({ map, side: T.DoubleSide, roughness: 0.95 }), context.env, { rim: 0.2 });
      const works = new GuildWorks(mesh('ferry', 'ferry_lamp'), this.painted, cloth, this.flame, this.lamp);
      this.works = works;
      this.cover.add(add(works.lanterns, worksAt.lanterns), 1.6, 2.4);
      this.cover.add(add(works.flag, worksAt.flag, 0.15), 1.4, 2.4);
      this.cover.add(add(works.stele, worksAt.stele, 0.15, 1, -0.1), 0.9, 1.75);
      add(works.shelf, worksAt.lanterns);
      this.lamps.push({ point: worksAt.lanterns, light: works.lanterns, glow: works.lanterns });
      if (preview) {
        // Share the dock's carved stone and flame, independently of guild project visibility.
        for (const p of boons) {
          const marker = works.stele.clone();
          marker.visible = true;
          shade(p, 2.1);
          this.cover.add(add(marker, p, 0, 1.12, -0.14), 0.9, 1.9);
        }
      }
      const guides = new T.Group(),
        hung = new T.Group(),
        { stakes, flames } = lightsOf(),
        handle = handleOf();
      this.wickParts.push(stakes, flames, handle);
      const solid = (shape: T.BufferGeometry) => {
        const body = new T.Mesh(shape, this.painted);
        body.castShadow = body.receiveShadow = true;
        return body;
      };
      const shine = (group: T.Group, x: number, y: number, z: number, size: number) => {
        const flare = new T.Sprite(this.lamp);
        flare.position.set(x, y, z);
        flare.scale.setScalar(size);
        group.add(flare);
      };
      guides.name = 'bridge lights';
      guides.add(solid(stakes), new T.Mesh(flames, this.flame));
      for (const z of wickRow) shine(guides, 0, 0.66, z, 1.15);
      hung.name = 'iron handle';
      const lantern = mesh('ferry', 'ferry_lamp');
      lantern.position.set(...hook);
      hung.add(solid(handle), lantern);
      shine(hung, hook[0], hook[1] - 0.47, hook[2] + 0.05, 1.25);
      this.wicks.add(guides, hung);
      this.cover.add(add(this.wicks, wickAt), 0.6, 1.7);
      const { pole, bell } = chimeOf(),
        carved = frameOf(),
        pipes = solid(bell);
      this.wickParts.push(pole, bell, carved);
      pipes.position.set(...chimeHook);
      this.frame.name = 'lamp frame';
      this.frame.add(solid(carved));
      this.chime.name = 'wind chime';
      this.chime.add(solid(pole), pipes);
      this.cover.add(add(this.frame, pt(-4, 73)), 0.85, 1.8);
      this.cover.add(add(this.chime, chimeAt), 0.6, 2.1);
      add(this.shelf, pt(-3.1, 75.65));
      place(this.shelf, 'stone', 0, -0.01, 0, 0.13);
      for (let i = 0; i < 7; i++) {
        const exhibit = new T.Group();
        this.shelf.add(exhibit);
        if (i === 0)
          for (let j = -1; j <= 1; j++) place(exhibit, 'reed', j * 0.31, 0, 0, 0.24 + j * 0.038).rotation.z = -j * 0.13;
        if (i === 1 || i === 6) place(exhibit, 'lamp', 0, 0, 0, i === 6 ? 1.05 : 0.81);
        if (i === 2) place(exhibit, 'boat', 0, 0, 0, 0.39, 1.1);
        if (i === 3 || i === 4) place(exhibit, 'bell', 0, 0, 0, i === 4 ? 0.41 : 0.57);
        if (i === 5) place(exhibit, 'flower', 0, 0.09, 0, 3.2);
        for (let k = 0; k <= i; k++) {
          const angle = (k * tau) / (i + 1),
            flare = new T.Sprite(this.lamp);
          flare.position.set(0.74 * Math.sin(angle), 0.32, 0.74 * Math.cos(angle));
          flare.scale.setScalar(0.6);
          exhibit.add(flare);
          place(exhibit, 'flower', flare.position.x, 0.04, flare.position.z, 1.25);
        }
      }
      add(this.blossom, origin);
      add(this.afloat, origin);
      // Bought one by one from either side of the ferry, clear of the forge, the dummy and the paths.
      for (let i = 0; i < 12; i++) {
        const a = tau * ((i % 2 ? -1 : 1) * (0.14 + Math.floor(i / 2) * 0.062)),
          far = 12.4 + (i % 3) * 1.5;
        const light = new T.Group(),
          flare = new T.Sprite(this.lamp);
        light.add(mesh('props', 'lotus_pad'), mesh('props', 'lantern_light'), flare);
        light.position.set(far * Math.sin(a), 0, far * Math.cos(a));
        flare.position.y = 0.72;
        flare.scale.setScalar(1.7);
        this.afloat.add(light);
      }
      for (let i = 0; i < 10; i++) {
        const a = (tau * i) / 10;
        const flower = mesh('props', 'lotus_flower');
        flower.position.set(6.4 * Math.sin(a), 0.02, 6.4 * Math.cos(a));
        flower.scale.setScalar(2);
        const light = new T.Sprite(this.lamp);
        light.position.copy(flower.position);
        light.position.y = 0.3;
        this.blossom.add(flower, light);
      }
      for (let i = 0; i < 90; i++) {
        const p = offset(origin, rand() * tau, 4 + rand() * 6);
        add(mesh('props', 'lotus_pad'), p, 0.05, 0.7, rand() * tau);
        if (i % 5 === 0) add(mesh('props', 'lotus_flower'), p, 0.06, 0.8);
      }
    } else {
      this.cover.add(add(assets.instantiate('bell'), offset(lakePlaces.shrine, Math.PI, 2)), 2.2, 3.4);
      add(this.offering, offset(lakePlaces.shrine, 1.2, 2.7));
      this.offering.add(mesh('props', 'lantern_stone'), mesh('props', 'lantern_light'));
      for (const p of [origin, lakePlaces.shrine]) {
        const terrace = add(mesh('diorama', 'ground'), p, 0, 0.88);
        terrace.traverse((m) => {
          if (m instanceof T.Mesh) m.receiveShadow = true;
        });
        for (const side of [-1, 1]) {
          lamp(pt(p.x + side * 3.5, p.z - 4.5));
          lamp(pt(p.x + side * 4.6, p.z + 3.4));
          tree(pt(p.x + side * 6.6, p.z - 6), 1.3);
          tree(pt(p.x + side * 4.7, p.z - 10.1), 1.1);
          for (let i = 0; i < 8; i++)
            rock(pt(p.x + side * (3.2 + rand() * 4), p.z - 7 - rand() * 4), 1 + rand() * 2, 0.5 + rand());
        }
        const arch = mesh('diorama', 'gate');
        const size = 0.82;
        this.cover.add(add(arch, pt(p.x, p.z + 17.7 * size - 9), 0, size), 3.5, 5);
      }
      waterPatch(new T.PlaneGeometry(324, 12).rotateX(-Math.PI / 2), pt(0, -15));
      const pass = winter ? -35 : 30;
      const paving = (x: number, z: number, upper: boolean) => {
        const slab = mesh('ice', 'ice_floe');
        slab.traverse((part) => {
          if (part instanceof T.Mesh) {
            part.material = upper ? this.snow : this.granite;
            part.receiveShadow = true;
          }
        });
        if (winter) {
          slab.position.set(x, 0.085, z);
          slab.scale.set(1.5, 1.2, 1.6);
          this.gap.add(slab);
        } else add(slab, pt(x, z), 0.09, 1.56);
      };
      for (let i = 0; i < 6; i++)
        for (let j = 0; j < 5; j++) paving(pass + (j - 2) * 2.05 + (i % 2) * 0.12, -20 + i * 2, winter);
      this.root.add(this.gap);
      for (const side of [-1, 1]) {
        for (const bank of [-1, 1]) {
          lamp(pt(pass + side * 4.6, -15 + bank * 6.85));
          tree(pt(pass + side * 9, -15 + bank * 8), 1.1);
        }
      }
      for (let i = -62; i <= 62; i++)
        for (const side of [-1, 1]) {
          const x = i * 2.5;
          if (Math.abs(x - pass) < 5.5) continue;
          rock(pt(x, -15 + side * (6 + rand())), 1.4 + rand() * 1.65, 0.36 + rand() * 0.5, i % 3 ? this.snow : this.basalt);
        }
    }
    if (!lake) {
      const floor = mesh('diorama', 'ground');
      floor.scale.setScalar(1.48);
      floor.position.y = -0.022;
      this.hall.add(floor);
      this.hall.position.set(court.x, 0, court.z);
      this.root.add(this.hall);
      for (let k = 0; k < 12; k++) {
        const r = offset(pt(0, 0), (tau * k) / 12, 12.65);
        const lamp = new T.Group();
        lamp.add(mesh('props', 'lantern_stone'), mesh('props', 'lantern_light'));
        lamp.position.set(r.x, 0, r.z);
        lamp.rotation.y = (tau * k) / 12;
        this.hall.add(lamp);
      }
      for (let k = 0; k < 3; k++) {
        const shrine = new T.Group();
        const flame = mesh('props', 'lantern_light'),
          glow = new T.Sprite(this.lamp);
        glow.position.y = 1.15;
        glow.scale.setScalar(1.45);
        flame.add(glow);
        shrine.add(mesh('props', 'lantern_stone'), flame);
        shrine.scale.setScalar(0.68);
        this.hall.add(shrine);
        this.altar.push(shrine);
      }
      this.launch.add(mesh('ferry', 'ferry_body'), mesh('ferry', 'ferry_lamp'));
      this.launch.position.set(1, 0, -11);
      this.launch.rotation.y = Math.PI / 2;
      this.hall.add(this.launch);
    }
    for (const who of folk) {
      if (who.area !== area) continue;
      const body = new T.Group(),
        figure = new T.Mesh(figureOf(who.figure), this.painted),
        dark = plane(1.7, 1.3, this.shadow);
      figure.castShadow = figure.receiveShadow = true;
      dark.position.y = 0.021;
      body.add(figure, dark);
      this.cover.add(add(body, who, who.y, 1, who.turn), 0.6, 1.6);
      this.people.push({ who, body, figure });
    }
    const ferry = lake ? lakePlaces.ferry : places.ferry;
    lamp(pt(ferry.x - 2.1, ferry.z - 1.7));
    lamp(pt(ferry.x - 2.1, ferry.z + 1.8));
    this.craft.add(mesh('ferry', 'ferry_body'), mesh('ferry', 'ferry_man'));
    for (const z of FERRY.lamps) {
      const lantern = mesh('ferry', 'ferry_lamp');
      lantern.position.set(-0.87, 1.62, z);
      const light = new T.Sprite(this.lamp);
      light.position.set(-0.9, 1.15, z);
      light.scale.setScalar(1.1);
      this.craft.add(lantern, light);
    }
    this.cover.add(add(this.craft, pt(ferry.x + 2.65, ferry.z - 2.3), 0, 1, Math.PI * 0.1), 1.4, 2.5);
    for (const [i, c] of (lake ? winterCamps : camps).entries()) {
      if (!lake && (i === 6 || i === 7)) {
        // Each successful watch lights one of the lanterns on the player's own trail.
        add(mesh('diorama', 'ground'), c, -0.025, 0.57);
        for (let j = 0; j < 4; j++)
          lamp(offset(c, Math.PI * (0.75 + j / 2), 4.65), 'watch-' + (i === 6 ? 'east' : 'north') + j);
        for (const side of [-1, 1]) {
          tree(pt(c.x + side * 5.6, c.z - 5.1), 1.04);
          for (let j = 0; j < 4; j++)
            rock(pt(c.x + side * (4 + rand() * 2), c.z - 5.8 + rand() * 1.5), 1 + rand(), 0.52 + rand() * 0.6);
        }
      } else lamp(offset(c, 1.7, 7));
      for (let i = 0; i < 7; i++) tree(offset(c, 2.1 + rand() * 2.4, 8 + rand() * 4), 0.8 + rand() * 0.45);
    }
  }
  /** What a guild mate has lent, for whoever stands before it. */
  lent(p: Point) {
    return this.hall.visible ? undefined : this.works?.label(p);
  }
  update(p: Point, frame: Frame | undefined, dt: number, lit: boolean, camera: T.Vector3, hero?: Hero) {
    const quests = hero?.quests ?? [],
      lamp = scene(hero),
      exhibit = display(hero);
    this.border.visible = wornFinery(hero, 0);
    this.lotus.visible = wornFinery(hero, 1);
    this.banner?.update(wornFinery(hero, 3) && distance(p, origin) <= 40, this.elapsed);
    this.epilogue.visible = !!lamp;
    if (lamp && this.epilogue.children.length) {
      this.epilogue.children.forEach((v, i) => (v.visible = i === (lamp > 2 ? 1 : 0) || i === (lamp % 2 ? 2 : 3)));
      this.epilogue.children[2].position.y = 0.045 * Math.sin(1.6 * this.elapsed);
    }
    this.frame.visible = setUp(hero, 'frame');
    this.chime.visible = setUp(hero, 'chime');
    const kept = wick(hero);
    this.wicks.children.forEach((v, i) => (v.visible = i === kept));
    this.shelf.visible = exhibit !== undefined;
    if (this.shelf.visible) this.shelf.children.forEach((v, i) => (v.visible = i === 0 || i === exhibit! + 1));
    const lights = afloat(hero);
    this.afloat.visible = lights > 0 && distance(p, origin) < 48;
    if (this.afloat.visible)
      this.afloat.children.forEach((v, i) => {
        v.visible = i < lights;
        v.position.y = 0.03 * Math.sin(this.elapsed * 0.9 + i);
      });
    this.offering.visible = !!hero && !!heritage(hero)?.keeps.includes(1);
    this.blossom.visible = lit;
    this.hall.visible = !!frame?.run || !!frame?.duel?.war;
    if (this.hall.visible) {
      this.launch.visible = frame?.run?.kind === 'palace';
      const led = frame?.run?.marks.find((m) => m.label === boatMark);
      this.sail(led, dt);
      this.altar.forEach((node, i) => {
        const mark = frame?.run?.marks[i] ?? frame?.duel?.lights[i];
        node.visible = !!mark && mark !== led;
        if (mark) {
          node.position.set(mark.x - court.x, 0, mark.z - court.z);
          node.children[1].visible = 'done' in mark ? mark.done : mark.owner !== null;
        }
      });
    }
    this.company = this.hall.visible || frame?.arena ? [] : met(hero, this.area, frame?.warden);
    for (const { who, body } of this.people) body.visible = this.company.includes(who);
    this.cover.update(p, camera);
    const batch = !!frame?.areaPreview || this.context.quality.level === 'low';
    for (const row of this.rows) row.update(batch);
    this.elapsed += dt;
    this.craft.position.y = 0.04 * Math.sin(this.elapsed * 1.1);
    this.craft.rotation.z = 0.026 * Math.sin(this.elapsed * 0.81);
    this.gap.visible = !!frame?.iceOpen;
    for (const tile of this.tiles.values()) tile.visible = !this.hall.visible && distance(p, tile.userData.center) < 66;
    for (const [i, obj] of this.stalks) {
      const state = frame?.trees.find((t) => t.index === i);
      obj.visible = !state || state.time > -12;
      obj.rotation.order = 'YXZ';
      obj.rotation.y = state?.angle ?? 0;
      obj.rotation.x = state ? (Math.max(0, Math.min(1, 1 - state.time / fallTicks(!!state.hostile))) * Math.PI) / 2 : 0;
    }
    const lighting = this.context.env;
    const { uLightPosition, uLightColor } = lighting.uniforms;
    const { lantern, lanternIntensity } = lighting.palette;
    this.flame.color.copy(lantern).multiplyScalar(3.1 * lanternIntensity);
    this.lamp.color.copy(lantern);
    const gust = lighting.uniforms.uWind.value.y;
    if (this.chime.visible && this.chime.children.length)
      this.chime.children[1].rotation.set(
        0.045 * Math.sin(1.7 * this.elapsed),
        0.12 * Math.sin(0.6 * this.elapsed),
        0.075 * Math.sin(1.15 * this.elapsed + 1),
      );
    this.works?.update(hero, distance(p, origin) < 48 && !this.hall.visible, this.elapsed, gust);
    let slot = 0;
    for (const { point: lamp, light, glow, watch } of this.lamps) {
      if (watch) light.visible = glow.visible = quests.includes(watch) || quests.includes('gate');
      if (!light.visible || distance(lamp, p) > 18) continue;
      if (slot === LANTERN_LIGHTS) continue;
      const power = lanternIntensity * (0.96 + 0.04 * Math.sin(4 * this.elapsed + lamp.z));
      uLightPosition.value[slot].set(lamp.x, 1.24, lamp.z, 4.5);
      uLightColor.value[slot].copy(lantern).multiplyScalar(power * 1.25);
      slot++;
    }
    while (slot < LANTERN_LIGHTS) uLightColor.value[slot++].setScalar(0);
    if (distance(p, this.foot) > 1.5) {
      if (Number.isFinite(this.foot.x)) this.pond.splash(p.x, p.z, 0.34, 1.35);
      Object.assign(this.foot, p);
    }
  }
  /** The boat of the palace lies at the edge, or small on the floor where somebody leads it to the anchor. */
  private sail(led: Point | undefined, dt: number) {
    const { position: at, rotation, scale } = this.launch,
      to = led ? pt(led.x - court.x, led.z - court.z) : pt(1, -11),
      way = distance(at, to);
    scale.setScalar(led ? 0.36 : 1);
    if (!led || way > 3) {
      at.set(to.x, 0, to.z);
      rotation.y = led ? toward(to, pt(0, 0)) : Math.PI / 2;
      return;
    }
    const turn = toward(at, to) - rotation.y;
    if (way > 0.03) rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * 6));
    at.x += (to.x - at.x) * (1 - Math.exp(-dt * 12));
    at.z += (to.z - at.z) * (1 - Math.exp(-dt * 12));
  }
  splash(p: Point, strength: number) {
    this.pond.splash(p.x, p.z, strength, 3);
  }
  onContextRestored() {
    this.pond.onContextRestored?.();
  }
  setQuality(quality: QualitySettings) {
    this.pond.setQuality?.(quality);
  }
  /** What this player has before them of their own story and guild. Browser checks compare it between two players. */
  seen() {
    const shown = (o: T.Object3D | null): boolean => !o || (o.visible && shown(o.parent));
    const names = (parts: T.Object3D[]) => parts.filter(shown).map((part) => part.name);
    return {
      epilogue: names(this.epilogue.children),
      wick: names(this.wicks.children),
      works: this.works ? names([this.works.lanterns, this.works.flag, this.works.stele, this.works.shelf]) : [],
      decor: names([this.frame, this.chime]),
      people: this.people.filter(({ body }) => shown(body)).map(({ who }) => who.name),
    };
  }
  reflect(p: Point, dt: number) {
    const nearDock = distance(origin, p) < 38;
    this.pond.water.visible = nearDock;
    this.wet.visible = nearDock || (this.area === 'lake' ? Math.abs(p.z + 15) < 28 : distance(pt(33, 84), p) < 46);
    if (this.wet.visible) this.pond.drawPond(dt);
  }
  dispose() {
    this.banner?.dispose();
    for (const row of this.rows) row.dispose();
    this.works?.dispose();
    for (const { figure } of this.people) figure.geometry.dispose();
    this.painted.dispose();
    this.root.removeFromParent();
    this.pond.dispose();
    this.wet.removeFromParent();
    for (const part of [...this.waterParts, ...this.wickParts]) part.dispose();
    this.ground.dispose();
    this.texture.dispose();
    this.cover.dispose();
    this.granite.dispose();
    this.snow.dispose();
    this.basalt.dispose();
    this.shadow.dispose();
    this.lamp.dispose();
    this.grassGeometry.dispose();
    this.grassMaterial.dispose();
    this.flame.dispose();
    for (const mat of this.surfaces.values()) mat.dispose();
    for (const patch of this.grass) patch.dispose();
  }
}
