/** The one-way bridge from the game to React. The app writes, components read slices. */
import { useSyncExternalStore } from 'react';
import type { SoundLevel } from '../audio/Soundscape';
import type { BiomeId, BladeArchetype, BladePhase, BladeTier, BlessingId, VolleyState, WavePhase } from '../game/types';
import type { QualityLevel } from '../render/contracts';

export type Screen = 'loading' | 'title' | 'playing' | 'paused' | 'dead' | 'error';

export interface HudBlade {
  id: number;
  archetype: BladeArchetype;
  tier: BladeTier;
  phase: BladePhase;
}

/** A blessing with the level it has, or would rise to. */
export interface HudGift {
  blessing: BlessingId;
  level: number;
}

export interface HudBanner {
  /** Changes with every new banner, so it can key an animation. */
  id: number;
  kind: 'wave' | 'boss' | 'zone' | 'rank' | 'blade' | 'merge' | 'phase' | 'wheel' | 'still' | 'edge' | 'elite' | 'offer' | 'blessing';
  title: string;
  sub: string;
}

export interface PerfSample {
  fps: number;
  frameMs: number;
  calls: number;
  triangles: number;
  geometries: number;
  textures: number;
  programs: number;
  dpr: number;
}

export interface HudState {
  screen: Screen;
  /** 0..1 while loading. */
  progress: number;
  error: string | null;
  hp: number;
  maxHp: number;
  gauge: number;
  need: number;
  fervor: number;
  /** 0..1: how far souls have filled the edge of the katana. */
  edge: number;
  /** Fervor is high enough for the blade wheel. */
  wheelReady: boolean;
  autoSlash: boolean;
  /** 0..1, 1 = ready. */
  dash: number;
  volley: VolleyState['phase'];
  volleyReady: number;
  blades: readonly HudBlade[];
  zone: number;
  wave: number;
  waveTotal: number;
  wavePhase: WavePhase;
  remaining: number;
  /** What the open lotuses hold, from left to right, and which of them he stands at (-1 for none). */
  offer: readonly HudGift[] | null;
  near: number;
  gifts: readonly HudGift[];
  rank: number;
  rankPoints: number;
  rankFloor: number;
  rankNext: number | null;
  boss: { name: string; epithet: string; hp: number; phase: 1 | 2; art: { name: string; meaning: string } | null } | null;
  biome: BiomeId;
  devoured: number;
  kills: number;
  merges: number;
  bossKills: number;
  time: number;
  /** Best rank points reached in this browser. */
  best: number;
  banner: HudBanner | null;
  debug: boolean;
  perf: PerfSample;
  quality: QualityLevel;
  sound: SoundLevel;
}

export const INITIAL_HUD: HudState = {
  screen: 'loading',
  progress: 0,
  error: null,
  hp: 1,
  maxHp: 1,
  gauge: 0,
  need: 1,
  fervor: 0,
  edge: 0,
  wheelReady: false,
  autoSlash: true,
  dash: 1,
  volley: 'ready',
  volleyReady: 1,
  blades: [],
  zone: 1,
  wave: 1,
  waveTotal: 5,
  wavePhase: 'intermission',
  remaining: 0,
  offer: null,
  near: -1,
  gifts: [],
  rank: 0,
  rankPoints: 0,
  rankFloor: 0,
  rankNext: null,
  boss: null,
  biome: 'spring',
  devoured: 0,
  kills: 0,
  merges: 0,
  bossKills: 0,
  time: 0,
  best: 0,
  banner: null,
  debug: false,
  perf: { fps: 0, frameMs: 0, calls: 0, triangles: 0, geometries: 0, textures: 0, programs: 0, dpr: 1 },
  quality: 'high',
  sound: 'full',
};

type Listener = () => void;

export class HudStore {
  private state = INITIAL_HUD;
  private readonly listeners = new Set<Listener>();

  get = (): HudState => this.state;

  /** Merges changes and notifies only when a value really differs. */
  set(patch: Partial<HudState>): void {
    const keys = Object.keys(patch) as (keyof HudState)[];
    if (!keys.some((k) => !Object.is(this.state[k], patch[k]))) return;
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener();
  }

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
}

export const hud = new HudStore();

/** Subscribes to one value. Select primitives or stored references, not fresh objects. */
export function useHud<T>(select: (state: HudState) => T): T {
  return useSyncExternalStore(hud.subscribe, () => select(hud.get()));
}

/** What the interface can ask of the game. */
export interface GameCommands {
  start(): void;
  pause(): void;
  resume(): void;
  toTitle(): void;
  setBiome(biome: BiomeId): void;
  setQuality(level: QualityLevel): void;
  setSound(level: SoundLevel): void;
  toggleSound(): void;
  toggleAuto(): void;
  toggleDebug(): void;
  /** Hands over the label of an open lotus, or null when it is gone. The game keeps it in place from then on. */
  pin(index: number, label: HTMLElement | null): void;
}
