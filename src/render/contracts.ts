/** What every visual system receives and implements. */
import type { BodyId } from '../world/bodies';
import type { AnimationClip, Group, Mesh, Object3D, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three';
import type { GameEvent, SimState } from '../game/types';
import type { Panel } from './beyond';
import type { Environment } from './environment';
import type { PassMeter } from './meter';
import type { Stage } from './stage';
import type { TowerLens } from './towerLens';
import type { Limb } from './vfx/phantomArm';

/**
 * Objects are drawn by the main camera on layer 0. Those that should also show
 * up in the pond enable LAYER_REFLECT (lights included: three skips lights that
 * are not on the mirror camera's layers).
 */
export const LAYER_REFLECT = 1;

export interface FrameInfo {
  /** Real seconds since the last frame, at most 0.1. Use it for ambience and UI-like motion. */
  dt: number;
  /** Simulated seconds that passed in this frame: 0 while paused and during hit-stop. */
  simDt: number;
  /** Running total of `dt`. */
  time: number;
  /** Where this frame falls between the previous tick (0) and the current one (1). */
  alpha: number;
  /**
   * The same for the enemies, their warnings, bolts and shockwaves, whose steps
   * are longer in still water, and the seconds they have lived through since the
   * last frame. Smooth between ticks, unlike `simDt`.
   */
  foeAlpha: number;
  foeDt: number;
}

export type QualityLevel = 'low' | 'medium' | 'high';

export interface QualitySettings {
  level: QualityLevel;
  /** Upper limit for the device pixel ratio. */
  maxDpr: number;
  /** MSAA samples of the HDR scene target; 0 turns it off. */
  samples: number;
  shadowSize: number;
  /** Pond reflection resolution relative to the frame; 0 uses a flat sky tint instead. */
  reflection: number;
  bloom: boolean;
  /** Multiplier for particle counts. */
  particles: number;
  /** Less light gets into corners, see occlusion.ts. Only the scenery has it. */
  corners?: boolean;
  /** The shadow of the set is drawn once and kept, see keptShadow.ts. Only the scenery has it. */
  kept?: boolean;
}

export type AssetName =
  | 'ronin'
  | 'bearing'
  | 'vophu'
  | 'transu'
  | 'sword-m'
  | 'sword-f'
  | 'fist-m'
  | 'fist-f'
  | 'seal-m'
  | 'seal-f'
  | 'blades'
  | 'onesword'
  | 'brush'
  | 'husk'
  | 'wisp'
  | 'kasa'
  | 'toad'
  | 'spider'
  | 'mada'
  | 'brute'
  | 'gate'
  | 'bell'
  | 'grove'
  | 'ferry'
  | 'army'
  | 'ice'
  | 'warden'
  | 'dragon'
  | 'giant'
  | 'fox'
  | 'crane'
  | 'diorama'
  | 'props'
  | 'trees';

export interface Anchor {
  name: string;
  position: Vector3;
  /** Rotation about Y in radians. */
  yaw: number;
  scale: number;
}

export interface AssetLibrary {
  /** An independent copy with its own skeleton. Geometry and materials stay shared with the library. */
  instantiate(asset: AssetName): Group;
  /** The mesh parts of a named node, one per material. They are templates: clone before adding to a scene. */
  parts(asset: AssetName, node: string): Mesh[];
  /** The named node itself, for reading extras or local transforms. Do not add it to a scene. */
  node(asset: AssetName, node: string): Object3D;
  clips(asset: AssetName): AnimationClip[];
  /** Whether it has arrived. Most of them have before anything is drawn. */
  has?(asset: AssetName): boolean;
  /** Placement points whose names start with `prefix`, sorted by name. */
  anchors(asset: AssetName, prefix: string): Anchor[];
}

/**
 * World-space points on the ronin, refreshed by the player view every frame
 * before the blade, VFX and camera code runs.
 */
export interface PlayerAnchors {
  root: Vector3;
  chest: Vector3;
  /** Centre of the blade fan. */
  back: Vector3;
  /** Where souls are drawn in. */
  sheath: Vector3;
  hat: Vector3;
  handL: Vector3;
  /** Ends of the katana's cutting edge. */
  bladeBase: Vector3;
  bladeTip: Vector3;
}

/** World-space points on the dragon, refreshed by its view every frame before the VFX code runs. */
export interface DragonAnchors {
  /** It is about, and all there. The rest means nothing when it is not. */
  present: boolean;
  /** Between its jaws. */
  mouth: Vector3;
  /** The middle of its body, from the nape to the tail. */
  spine: Vector3[];
}

/** The same on the giant. */
export interface GiantAnchors {
  present: boolean;
  /** Between his teeth, between his eyes, and behind his breastbone. */
  mouth: Vector3;
  brow: Vector3;
  heart: Vector3;
  /** Where the fingers begin on his left hand and on his right. */
  palms: readonly [Vector3, Vector3];
  /** The bones of either hand: its wrist, and then for each finger from the thumb on three joints and the tip. */
  hands: readonly [Vector3[], Vector3[]];
  /** Where a bone has gone through the water since the last frame, and about how large it was. */
  splashes: { x: number; z: number; size: number }[];
}

/** A fire on the tip of a tail, and how large it is, 0 to 1. */
export interface TailFire {
  at: Vector3;
  size: number;
}

/** The same on the fox: the fires on her own nine tails, those on the tails of her shadows, and those on the tails of her soul. */
export interface FoxAnchors {
  present: boolean;
  /** How red her light is, 0 to 1: only while a blow of hers is coming or falls. */
  angry: number;
  readonly own: readonly TailFire[];
  readonly shades: readonly TailFire[];
  readonly soul: readonly TailFire[];
}

/** Where blades are shown, refreshed by their view every frame before the VFX code runs: the ronin's, and those of his reflection. */
export interface Stages {
  readonly own: Stage;
  readonly rival: Stage;
}

export interface RenderContext {
  /** What only the picture knows of him: whether he is a man or a woman, which is not set if there was no choice yet, and the body that is
   * seen of him, for whatever takes its shape from it. */
  readonly self?: { body?: BodyId; limb?: Limb };
  waitingFor?: (name: string) => boolean;
  selectReflection?: (view: import('three').Frustum | null) => void;
  readonly renderer: WebGLRenderer;
  readonly scene: Scene;
  readonly camera: PerspectiveCamera;
  readonly assets: AssetLibrary;
  readonly env: Environment;
  readonly anchors: PlayerAnchors;
  /** Optional point shared by the craft demonstration and its camera. */
  curtain?: Vector3;
  readonly dragon: DragonAnchors;
  readonly giant: GiantAnchors;
  readonly fox: FoxAnchors;
  /** Whoever draws outside the main pass says so here. */
  readonly meter: PassMeter;
  readonly stages: Stages;
  /** What his own great skills do to the whole picture. With it his blows and skills are drawn in layers, see vfx/layered.ts. */
  readonly lens?: TowerLens;
  /** Where the interface lies over the picture. Replaced, never mutated, a few times a second. */
  panels: readonly Panel[];
  /** Replaced, never mutated, when the quality level changes. */
  quality: QualitySettings;
}

/**
 * One visual feature. The app calls, each frame and in registration order:
 * onEvent() for every simulation event, then update(), then beforeRender()
 * right before the main pass (for off-screen renders such as the reflection).
 */
export interface SceneSystem {
  readonly name: string;
  onEvent?(event: GameEvent, sim: Readonly<SimState>): void;
  update(frame: FrameInfo, sim: Readonly<SimState>): void;
  beforeRender?(frame: FrameInfo): void;
  setQuality?(quality: QualitySettings): void;
  /** The graphics card was reset. Whatever was drawn once and kept, rather than uploaded, has to be drawn again. */
  onContextRestored?(): void;
  /** Releases every geometry, material, texture and render target this system created. */
  dispose(): void;
}
