/** Fighters as they ship, without their pictures, for tests that look at bones. */
import { readFileSync } from 'node:fs';
import { SkinnedMesh, Texture, Vector3, type AnimationClip, type Bone, type Group, type Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import type { FigureMotion } from '../src/render/actors/figureMotion';
import type { AssetLibrary, AssetName } from '../src/render/contracts';

/** One for each calling as they were at first, and the six who took their places. */
export const FIGHTERS = ['ronin', 'vophu', 'transu'] as const;
export const FIGURES = ['sword-m', 'sword-f', 'fist-m', 'fist-f', 'seal-m', 'seal-f'] as const;
export type Fighter = (typeof FIGHTERS | typeof FIGURES)[number];

export interface Rig {
  model: Group;
  clips: AnimationClip[];
  part(name: string): Object3D;
}

const loader = new GLTFLoader().register(() => ({ name: 'EXT_texture_webp', loadTexture: () => Promise.resolve(new Texture()) }));
const files = new Map<string, Promise<{ scene: Group; animations: AnimationClip[] }>>();

function load(asset: string) {
  let file = files.get(asset);
  if (!file) files.set(asset, (file = loader.parseAsync(new Uint8Array(readFileSync(`public/assets/${asset}.glb`)).buffer, '')));
  return file;
}

/** One of them at rest. */
export async function rigOf(asset: Fighter): Promise<Rig> {
  const { animations: clips, scene } = await load(asset);
  const model = clone(scene) as Group;
  return { model, clips, part: (name) => model.getObjectByName(name)! };
}

/** And with everything he has learned: the ronin's last clips come in a file of their own. */
export async function learnedRigOf(asset: Fighter): Promise<Rig> {
  const rig = await rigOf(asset);
  return asset === 'ronin' ? { ...rig, clips: [...rig.clips, ...(await load('bearing')).animations] } : rig;
}

/** All that the open world asks for to draw them. */
export async function assetsOf(...names: readonly AssetName[]): Promise<AssetLibrary & { has(asset: AssetName): boolean }> {
  const loaded = new Map(await Promise.all(names.map(async (name) => [name, await load(name)] as const)));
  const node = (asset: AssetName, name: string) => loaded.get(asset)!.scene.getObjectByName(name)!;
  return {
    has: (asset: AssetName) => loaded.has(asset),
    instantiate: (asset: AssetName) => clone(loaded.get(asset)!.scene),
    clips: (asset: AssetName) => loaded.get(asset)!.animations,
    node,
    parts: (asset: AssetName, name: string) => {
      const root = node(asset, name) as SkinnedMesh;
      return root.isMesh ? [root] : root.children.filter((o) => (o as SkinnedMesh).isMesh && o.name.startsWith(name + '_'));
    },
    anchors: () => [],
  } as unknown as AssetLibrary & { has(asset: AssetName): boolean };
}

/** Where some spots of a sole are, with the bones that carry each of them. */
type Spot = { bone: Object3D; weight: number; at: Vector3 }[];

/** A few of the lowest points of either foot, from heel to toe. */
export function solesOf(model: Object3D): Spot[][] {
  let mesh!: SkinnedMesh;
  model.traverse((o) => {
    if (o instanceof SkinnedMesh && !(mesh?.geometry.attributes.position.count >= o.geometry.attributes.position.count)) mesh = o;
  });
  const { bones, boneInverses } = mesh.skeleton;
  const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
  return ['L', 'R'].map((side) => {
    const found: { z: number; spot: Spot }[] = [];
    for (let i = 0; i < position.count; i++) {
      const p = new Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.bindMatrix);
      if (p.y > 0.008) continue;
      const held = [0, 1, 2, 3].map((k) => ({ index: skinIndex.getComponent(i, k), weight: skinWeight.getComponent(i, k) })).filter(({ weight }) => weight > 0);
      const mine = held.filter(({ index }) => [`foot_${side}`, `toes_${side}`].includes((bones[index] as Bone).name));
      if (mine.reduce((sum, { weight }) => sum + weight, 0) < 0.95) continue;
      found.push({ z: p.z, spot: held.map(({ index, weight }) => ({ bone: bones[index], weight, at: p.clone().applyMatrix4(boneInverses[index]) })) });
    }
    found.sort((a, b) => a.z - b.z);
    return Array.from({ length: 16 }, (_, k) => found[Math.round((k / 15) * (found.length - 1))].spot);
  });
}

/** Follows both feet and notes how far each slides over the ground every time it stands on it, in metres. */
export class Slides {
  readonly all: number[] = [];
  private before: Vector3[][] | null = null;
  private readonly open: ({ x: number; z: number; most: number } | null)[] = [null, null];

  constructor(private readonly soles: Spot[][]) {}

  /** The model has to know where it is in the world. */
  look(): void {
    const part = new Vector3();
    const now = this.soles.map((sole) =>
      sole.map((spot) => spot.reduce((sum, { at, bone, weight }) => sum.addScaledVector(part.copy(at).applyMatrix4(bone.matrixWorld), weight), new Vector3())),
    );
    now.forEach((sole, f) => {
      const was = this.before?.[f];
      const low = sole.reduce((lowest, { y }, k) => (y < sole[lowest].y ? k : lowest), 0);
      if (!was || sole[low].y > TOUCHING || was[low].y > TOUCHING) return this.end(f);
      const stand = (this.open[f] ??= { x: 0, z: 0, most: 0 });
      stand.x += sole[low].x - was[low].x;
      stand.z += sole[low].z - was[low].z;
      stand.most = Math.max(stand.most, Math.hypot(stand.x, stand.z));
    });
    this.before = now;
  }

  private end(f: number): void {
    const stand = this.open[f];
    if (stand) this.all.push(stand.most);
    this.open[f] = null;
  }
}
/** A sole lower than this touches the ground, in metres. */
const TOUCHING = 0.012;

/** What the ronin of the tower is made to do for a few seconds: strikes on the run, a way back, a dash that is cut short. */
const SCENE = [
  { clip: 'idle', frames: 20, seconds: 1, speed: 0 },
  { clip: 'run', frames: 32, seconds: 1, speed: 6.4 },
  { clip: 'slash_1', frames: 24, seconds: 0.4, speed: 3 },
  { clip: 'slash_2', frames: 11, seconds: 0.4, speed: 3, heading: 1.1 },
  { clip: 'hurt', frames: 9, seconds: 0.3, speed: 6.4, heading: 2.6 },
  { clip: 'run', frames: 20, seconds: 1, speed: 6.4, heading: 2.6 },
  { clip: 'dash', frames: 7, seconds: 0.2, speed: 17, heading: 0.4 },
  { clip: 'whirl', frames: 31, seconds: 0.52, speed: 0 },
  { clip: 'cast', frames: 18, seconds: 0.3, speed: 6.4, heading: -0.7 },
  { clip: 'guard', frames: 8, seconds: 0.32, speed: 0 },
  { clip: 'iai_windup', frames: 20, seconds: 0.7, speed: 0 },
  { clip: 'iai', frames: 30, seconds: 1.2, speed: 0 },
  { clip: 'idle', frames: 20, seconds: 1, speed: 0 },
] as const;
const SHOWN = ['hips', 'chest', 'head', 'hand_L', 'hand_R', 'foot_L', 'foot_R', 'toes_L', 'socket_blade_tip'];

/** Where his joints are in every fifth picture of that scene, in tenths of a millimetre. */
export function poses(motion: Pick<FigureMotion, 'update'>, { model, part }: Pick<Rig, 'model' | 'part'>): number[][] {
  const rows: number[][] = [];
  let facing = 0;
  let picture = 0;
  for (const { clip, frames, seconds, speed, heading = 0 } of SCENE as readonly { clip: 'idle'; frames: number; seconds: number; speed: number; heading?: number }[]) {
    for (let i = 0; i < frames; i++) {
      const [vx, vz] = [speed * Math.sin(heading), speed * Math.cos(heading)];
      facing += 0.004;
      const act = { clip, legs: null, progress: Math.min(1, i / 60 / seconds), duration: seconds, steady: true, again: false, vx, vz, gait: 'run', gaze: 0.3 } as const;
      motion.update(1 / 60, act, facing, speed / 60);
      if (picture++ % 5) continue;
      model.updateMatrixWorld(true);
      rows.push(SHOWN.flatMap((name) => part(name).getWorldPosition(new Vector3()).toArray().map((n) => Math.round(n * 1e4))));
    }
  }
  return rows;
}
