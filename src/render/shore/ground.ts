import * as T from 'three';
import type { Area } from '../../world/build';
import { EARTH, seasonAt } from '../season';
import { camps, lakePlaces, trails, winterCamps, type Point } from '../../world/shore';

export const tau = Math.PI * 2;
export function rng(seed: number) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
}
/** Metres that the painting covers from edge to edge. */
export const EXTENT = 2048 / 6;

/** Broad washes in the colours of whatever season a place has. Where two of them meet they run into each other. */
function wash(g: CanvasRenderingContext2D, lake: boolean, rand: () => number) {
  const at = (x: number, z: number) => EARTH[lake ? 'winter' : seasonAt(x, z)];
  // The base by strips, as no gradient knows the two borders.
  for (let x = -180; x < 180; x += 4)
    for (let z = -180; z < 180; z += 4) {
      g.fillStyle = at(x + 2, z + 2).base;
      g.fillRect(x, z, 4.2, 4.2);
    }
  for (let i = 0; i < 12000; i++) {
    const x = rand() * 344 - 172,
      z = rand() * 344 - 172,
      r = 1.5 + rand() * rand() * 15,
      { dark, living, pale, base } = at(x + rand() * 14 - 7, z + rand() * 14 - 7),
      color = [dark, living, base, living, pale, dark, base][i % 7],
      soft = g.createRadialGradient(x, z, 0, x, z, r);
    soft.addColorStop(0, color + '4c');
    soft.addColorStop(0.6, color + '30');
    soft.addColorStop(1, color + '00');
    g.fillStyle = soft;
    g.fillRect(x - r, z - r, 2 * r, 2 * r);
  }
}

/** The earth of an area with its roads, seen from above. `scenery`: in the colours of the seasons, with its grain left to the shader. */
export function paint(area: Area, winter: boolean, scenery = false) {
  const lake = area === 'lake',
    rand = rng(138);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 2048;
  const g = canvas.getContext('2d')!;
  g.scale(6, 6);
  g.translate(1024 / 6, 1024 / 6);
  if (scenery) wash(g, lake, rand);
  g.fillStyle = lake ? '#607e88' : '#324b45';
  if (!scenery) g.fillRect(-180, -180, 360, 360);
  for (let i = 0; i < 12000 && !scenery; i++) {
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
  for (let i = 0; i < 95000 && !scenery; i++) {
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
/** A flat piece that lies on the ground. */
export function plane(width: number, depth: number, material: T.Material) {
  const mesh = new T.Mesh(sharedPlane, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.scale.set(width, depth, 1);
  return mesh;
}

/** A soft spot of light, or of shade. */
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
