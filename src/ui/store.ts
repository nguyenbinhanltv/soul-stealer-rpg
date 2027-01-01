import type { Rush } from '../engine/rush';
import type { Practice, PracticeStats } from '../engine/practice';
/** The one-way bridge from the game to React. The app writes, components read slices. */
import { useSyncExternalStore } from 'react';
import type { Span } from '../../server/protocol';
import type { DuelRecord, Verdict } from '../engine/duels';
import { TOWER, type Hand } from '../engine/commands';
import type { PadBrand } from '../engine/gamepad';
import type { HudSkill } from '../engine/fighters';
import type { Blow } from '../engine/blow';
import type { Downfall, Windup } from '../engine/ledger';
import type { RunRecord } from '../engine/record';
import { settingsOf, type Chosen, type Settings } from '../engine/settings';
import type { Leg } from '../engine/course';
import { BLANK, type SoulRecord } from '../engine/souls';
import type { Midway } from '../engine/midway';
import type { Balance } from '../engine/reels';
import type { Step } from '../engine/pairs';
import type { Worth } from '../engine/worth';
import type { ArmsId, Bane, BiomeId, BladeArchetype, BladePhase, BladeTier, BlessingId, BondId, CallingId, DamageSource, EnemyKind, Exhibit, FormationId, LordKind, OathId, OmenId, VolleyState, WavePhase } from '../game/types';
import type { BoardView, DailyTrial, Entry, Own } from '../net/ladder';
import type { TowerLink, TowerState } from '../net/tower';
import type { MemoryReport } from '../render/gpuMemory';
import type { PassCosts } from '../render/meter';
import type { PaintStyle } from '../render/painting';
import type { Slot } from '../slots';
import type { BodyId } from '../world/bodies';
import type { Reason, Seen } from '../world/crafts/craft';
import type { Group, Stop } from './hub/way';
import type { Told } from './notices';
import type { TowerPage } from './towerPages';
import type { Role, Site, Workshop } from '../game/workshops/types';

/** A named site is a lesson. A null site in a saved start is a pre-integration local climb. */
export interface WorkshopStart {
  site: Site | null;
  step: number;
  seed: number;
  biome: BiomeId;
  calling: CallingId;
  demo?: boolean;
}

export interface WorkshopHud {
  /** A main Tower visit keeps the ordinary pause, death, archive and ladder flows. */
  main?: boolean;
  start: WorkshopStart;
  site: Site | null;
  role?: Role;
  elite?: boolean;
  ready?: boolean;
  feedback?: Workshop['feedback'];
  ticks?: number;
  complete?: boolean;
}

/** `dead` is the end of a run, `verdict` that of a duel, `picture` a run that waits while he paints. */
export type Screen = 'replay' | 'loading' | 'title' | 'record' | 'playing' | 'paused' | 'picture' | 'dead' | 'verdict' | 'error';

export interface HudBlade {
  id: number;
  archetype: BladeArchetype;
  tier: BladeTier;
  phase: BladePhase;
}

/** The number of the black lotus, after those of the three. */
export const PLEDGE = 3;

/** A blessing with the level it has, or would rise to. */
export interface HudGift {
  blessing: BlessingId;
  level: number;
  /** The bond it is part of, once that is awake, or would wake. */
  bond: BondId | null;
  /** Of one that is offered: the pair it is a step towards. */
  pair?: Step | null;
  /** What this level of it would change, or of one that he has, what it comes to. Missing without the switch. */
  worth?: readonly Worth[];
}

export interface HudBanner {
  /** Changes with every new banner, so it can key an animation. */
  id: number;
  kind: 'wave' | 'ordeal' | 'duel' | 'boss' | 'entrance' | 'zone' | 'rank' | 'blade' | 'merge' | 'phase' | 'wheel' | 'still' | 'edge' | 'elite' | 'offer' | 'blessing' | 'bond' | 'oath' | 'temper' | 'omen' | 'formation' | 'point' | 'counter' | 'relic' | 'issen' | 'iaido' | 'turned' | 'ride' | 'crane' | 'toll' | 'grove' | 'ferry' | 'army' | 'ice' | 'wind' | 'last' | 'guard' | 'myriad' | 'beyond' | 'keys';
  title: Told;
  sub: Told;
  /** What it warns of is there now, or will not last. All else can wait for its turn. */
  when?: 'now' | 'soon';
  /** He never had the time to read it, so it may be told again. */
  missed?(): void;
  /** He has had the time to read it. */
  read?(): void;
}

export interface PerfSample {
  bottleneck?:string;
  profile?: ReturnType<import('../engine/profiler').FrameProfiler['report']>;
  fps: number;
  frameMs: number;
  /** Milliseconds of a frame that the page itself is at work. */
  scriptMs: number;
  calls: number;
  triangles: number;
  geometries: number;
  textures: number;
  /** Bytes that the graphics card is asked to hold. */
  gpuMemory: MemoryReport;
  programs: number;
  dpr: number;
  passes: PassCosts | null;
}

/** What the inspector shows of the fight. */
export interface FightSample {
  windows: readonly (readonly [string,string])[];
  windups: readonly Windup[];
  /** Seconds for which the game still holds its breath, and the share of the last five it has. */
  hitstop: number;
  halted: number;
  /** What he deals out a second, and what he has suffered in this run. The most first. */
  dealt: readonly (readonly [DamageSource, number])[];
  suffered: readonly (readonly [Bane, number])[];
}

export interface HudState {
  screen: Screen;
  workshop?: WorkshopHud | null;
  workshopResume?: (WorkshopStart & { previousRules?: boolean }) | null;
  workshopStamps?: readonly Site[];
  sandboxOpen: boolean;
  stance?: 'Edge'|'Guard';
  practice: Practice | null;
  schoolResult?: import('../storage/school').Result | null;
  sample: ReturnType<PracticeStats['summary']> | null;
  /** 0..1 while loading. */
  progress: number;
  error: Told | null;
  /** The gamepad he plays with, if he does. */
  pad: PadBrand | null;
  /** Where the keys count now, and which skills they have there. */
  hand: Hand;
  /** What the skills of whoever fights live on, how each of them stands, and which of them did nothing just now and why. The
   * swordsman of the Tower has none of this: his bars are the fields below. */
  craft: Seen | null;
  skills: readonly HudSkill[];
  refused: readonly [slot: Slot, why: Reason] | null;
  /** Nội Lực: how often souls have made him stronger, for whoever gets no blades. */
  force: number;
  /** How the last picture was painted, or this one is. */
  paint: PaintStyle;
  hp: number;
  /** All the health he has won back since the page is open. A new run fills his bar and leaves this alone. Missing without the switch. */
  mended?: number;
  /** Armour of petals over full health. */
  mail: number;
  maxHp: number;
  gauge: number;
  need: number;
  fervor: number;
  /** 0..1: how far souls have filled the edge of the katana. */
  edge: number;
  /** Fervor is high enough for the blade wheel. */
  wheelReady: boolean;
  /** Sword intent, 0 to 1. */
  intent: number;
  /** It is full, and the ten thousand swords wait for his call. */
  calls: boolean;
  autoSlash: boolean;
  /** 0..1, 1 = ready. */
  dash: number;
  /** How far Huyền Nguyệt has rested, 0 to 1, the seconds until then as in `volleyRest`, and whether one hangs that he can shut. */
  moon: number;
  moonRest: number;
  moonHangs: boolean;
  /** Somebody stands open within reach, and a dash would cut them down. */
  issen: boolean;
  /** A lord on his knees waits for the last stroke. */
  last: boolean;
  /** The lords who serve him in the order in which they come, the one who is next, and how far he has rested, 0 to 1. */
  lords: readonly LordKind[];
  lord: LordKind | null;
  lordReady: number;
  /** He rides a blade: how much longer it will carry him, 1 to 0. Otherwise 0. */
  ride: number;
  /** Hands have him by the legs, and a dash would tear him free. */
  held: boolean;
  volley: VolleyState['phase'];
  volleyReady: number;
  /** Seconds until they can fly again: whole ones, and tenths of the last. */
  volleyRest: number;
  formation: FormationId;
  /** 0..1: how far the bell has recovered from the last blow it took. */
  bell: number;
  blades: readonly HudBlade[];
  /** The family of blades that undoes the enemy in sight. */
  answer: BladeArchetype | null;
  wave: number;
  wavePhase: WavePhase;
  /** What the run has shown him of its way, zone by zone. Only the map asks for it, so it needs the switch `hub`. */
  course: readonly Leg[];
  remaining: number;
  /** Which way those lie whom he cannot see, in sixteenths of a turn clockwise from the top of the screen. */
  ways: readonly number[];
  /** A ghost gate stands. */
  gate: boolean;
  /** What the open lotuses hold, from left to right, and which of them he stands at (-1 for none). */
  offer: readonly HudGift[] | null;
  near: number;
  gifts: readonly HudGift[];
  /** What the black lotus beside them holds, whose number is `PLEDGE`, and what he has sworn. */
  pledge: OathId | null;
  oath: OathId | null;
  /** The rules of Tầng Kiếp that this run is played with. */
  sworn: readonly OathId[];
  rank: number;
  rankPoints: number;
  rankFloor: number;
  rankNext: number;
  /** What rank and tempering have made of his strength; 1 at the start. */
  power: number;
  /** `cracks`: how often breakers have split its stone; `open`: a dash would cut it now; `roars`: nothing touches it now. */
  boss: { kind: LordKind | null; name: string; epithet: string; hp: number; phase: 1 | 2; cracks: number; open: boolean; art: { name: string; meaning: string } | null; balance?: Balance | null; midway?: Midway; roars?: boolean } | null;
  biome: BiomeId;
  omen: OmenId | null;
  /** During an eclipse: he stands in the light of the one lantern that burns. */
  lit: boolean;
  /** Bolts an ordeal still has in store for him, and blows of his blades that carry lightning. */
  bolts: number;
  laden: number;
  kills: number;
  bossKills: number;
  time: number;
  /** The farthest run of this browser, as whom he plays or sets out as next. */
  best: RunRecord | null;
  /** How the saves of this browser stand to the account. */
  tower: TowerState;
  /** Whom he has met and what he has forged, and the page of that record that is open. */
  souls: SoulRecord;
  page: Exhibit;
  /** The foe on the page shows what it can do. */
  acting: boolean;
  /** The camera is with a boss that rises, and everything else on the screen steps back. */
  entrance: boolean;
  /** Whom he fights in a duel, or null in a run; the seconds it has taken, what he has shown in duels, and how the last one ended. */
  duel: EnemyKind | null;
  rush: Rush | null;
  duelTime: number;
  duels: DuelRecord;
  /** What he sets out with next time, and whom as. */
  arms: ArmsId;
  calling: CallingId;
  /** And whether that is a man or a woman. */
  body: BodyId;
  /** The rules of Tầng Kiếp that he has sworn for his next runs, whether he has come far enough for them, and whether the sheet on
   * which he swears lies over the title. */
  vows: readonly OathId[];
  vowsOpen: boolean;
  vowsShown: boolean;
  verdict: Verdict | null;
  /** The name on the leaderboard, empty until he has signed once. */
  playerName: string;
  entry: Entry;
  ladder: BoardView;
  /** The leaderboard lies over the title or the end screen. */
  ladderOpen: boolean;
  /** The trial of the day, once the board has told of it, and whether this run is one. */
  daily: DailyTrial | null;
  onTrial: boolean;
  /** What he is doing about his own line on it. */
  own: Own;
  /** The page is older than the leaderboard, so its runs no longer count. */
  outdated: boolean;
  /** Whose runs the leaderboard counts, once it has said so. */
  taken: readonly CallingId[] | null;
  /** The same of those who have sworn the rules of Tầng Kiếp, for whom it has boards of their own. */
  takesSworn: boolean | null;
  /** It is the leaderboard of the release before, which has those for all callings together alone. */
  swornMixed: boolean;
  /** The board has one for each season, and says when they are. */
  seasons: boolean;
  /** The board uses a different rules bundle. A fresh ranked run requires the current version. */
  renewed: boolean;
  banner: HudBanner | null;
  /** What brought him down in the last run. */
  downfall: Downfall | null;
  /** And with which blow, as far as it could be told. */
  blow: Blow | null;
  /** The inspector is open. `fight` is null as long as it is not. */
  debug: boolean;
  perf: PerfSample;
  fight: FightSample | null;
  /** The fight waits for a model that is still being loaded. */
  awaits: boolean;
  /** The fight waits for his hand, and where he stands on the screen meanwhile, in hundredths of it. */
  regrip: { readonly x: number; readonly y: number } | null;
  rewindReady: boolean;
  drill: number;
  offline: boolean;
  checkpointNote: Told;
  replay: { marks:import('../engine/replayIndex').Marker[]; tick: number; length: number; rate: number; seeking: boolean } | null;
  rivalDelta?:string;
  radar?:string;
  benchNote?: Told;
  coaching: string;
  preparing: string;
  settings: Settings;
  /** They lie over the title or the pause, and with the switch `hub` so does any other page. */
  settingsOpen: boolean;
  /** The way to the page that is open, in the frame that all modes share. It needs the switch `hub`. */
  trail: readonly Stop<TowerPage>[];
}

export const INITIAL_HUD: HudState = {
  screen: 'loading',
  sandboxOpen: false,
  practice: null,
  sample: null,
  progress: 0,
  error: null,
  pad: null,
  hand: TOWER,
  craft: null,
  skills: [],
  refused: null,
  force: 0,
  paint: 'ink',
  hp: 1,
  mail: 0,
  maxHp: 1,
  gauge: 0,
  need: 1,
  fervor: 0,
  edge: 0,
  wheelReady: false,
  intent: 0,
  calls: false,
  autoSlash: true,
  dash: 1,
  moon: 1,
  moonRest: 0,
  moonHangs: false,
  issen: false,
  last: false,
  lords: [],
  lord: null,
  lordReady: 1,
  ride: 0,
  held: false,
  volley: 'ready',
  volleyReady: 1,
  volleyRest: 0,
  formation: 'peacock',
  bell: 1,
  blades: [],
  answer: null,
  wave: 1,
  wavePhase: 'intermission',
  course: [],
  remaining: 0,
  ways: [],
  gate: false,
  offer: null,
  near: -1,
  gifts: [],
  pledge: null,
  oath: null,
  sworn: [],
  rank: 0,
  rankPoints: 0,
  rankFloor: 0,
  rankNext: 1,
  power: 1,
  boss: null,
  biome: 'spring',
  omen: null,
  lit: false,
  bolts: 0,
  laden: 0,
  kills: 0,
  bossKills: 0,
  time: 0,
  best: null,
  tower: { state: 'off' },
  souls: BLANK,
  page: { sort: 'foe', kind: 'husk' },
  acting: false,
  entrance: false,
  duel: null,
  rush: null,
  duelTime: 0,
  duels: {},
  arms: 'pair',
  calling: 'sword',
  body: 'male',
  vows: [],
  vowsOpen: false,
  vowsShown: false,
  verdict: null,
  playerName: '',
  entry: { state: 'none' },
  ladder: { span: 'all', calling: null, state: 'loading', board: null, opened: 0 },
  ladderOpen: false,
  daily: null,
  onTrial: false,
  own: { state: 'idle' },
  outdated: false,
  taken: null,
  takesSworn: null,
  swornMixed: false,
  seasons: false,
  renewed: false,
  banner: null,
  downfall: null,
  blow: null,
  debug: false,
  perf: { fps: 0, frameMs: 0, scriptMs: 0, calls: 0, triangles: 0, geometries: 0, textures: 0, gpuMemory: { textures: 0, targets: 0, geometry: 0, total: 0, pixels: 0 }, programs: 0, dpr: 1, passes: null },
  fight: null,
  awaits: false,
  regrip: null,
  rewindReady: false, drill: 0,
  offline: false,
  checkpointNote: '',
  replay: null,
  coaching: '',
  preparing: '',
  settings: settingsOf({}, { quality: 'high', calm: false }),
  settingsOpen: false,
  trail: [],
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
  const read = () => select(hud.get());
  return useSyncExternalStore(hud.subscribe, read, read);
}

/** What the interface can ask of the game. */
export interface GameCommands {
  startWorkshop?(options: WorkshopStart): void;
  resumeWorkshop?(): void;
  /** For the screens that bring the Tower of this browser and that of the account together, and `soon` for any that has
   * changed something of it. Missing without the switch. */
  readonly tower?: Pick<TowerLink, 'unasked' | 'asked' | 'confirm' | 'decline' | 'guest' | 'confirmGuest' | 'undo' | 'choose' | 'sync' | 'soon'>;
  localRun(resume: boolean,previous?:boolean,slot?:number): void;
  raceGhost(run:import('../engine/history').Entry):void;
  watch(run: import('../engine/history').Entry): void;
  seek(tick: number): void;
  speed(rate: number): void;
  showSandbox(open: boolean): void;
  exportBenchmark(): void;
  practice(options: Practice): void;
  start(): void;
  /** Takes the trial of the day. */
  startDaily(): void;
  /** Once more what he has just played: the trial, or another run. */
  rewind(seconds: number): void;
  again(): void;
  pause(): void;
  resume(): void;
  toTitle(): void;
  setBiome(biome: BiomeId): void;
  setArms(arms: ArmsId): void;
  /** Whom he sets out as from now on. On the title he then stands there himself. */
  setCalling(calling: CallingId): void;
  /** What his fighter in the open world is. He sets out as that, unless he has chosen another since the page was opened. */
  ownCalling(calling: CallingId, body?: BodyId): void;
  /** Whether he is a man or a woman, in the picture alone. */
  setBody(body: BodyId): void;
  /** Tầng Kiếp: the sheet on which he swears, and what he has sworn from now on. */
  showVows(open: boolean): void;
  swear(vows: readonly OathId[]): void;
  openSettings(): void;
  /** One page back, where one was opened from another. */
  closeSettings(): void;
  /** Opens a page in front of the one that is there, at one of its tabs. It stops the fight and needs the switch `hub`. */
  openPage(page: TowerPage, tab?: string): void;
  /** Goes to the first page of a group. From the fight that stops it, and one step back leads to it again. */
  enterGroup(group: Group): void;
  /** What he sets stays set, until he takes all of it back. */
  set(patch: Chosen): void;
  resetSettings(): void;
  toggleSound(): void;
  toggleAuto(): void;
  changeFormation(): void;
  /** The formation he goes on with, chosen while the fight stands still. */
  setFormation(formation: FormationId): void;
  /** The ten thousand swords. */
  callSwords(): void;
  toggleDebug(): void;
  /** Enters the last run in the leaderboard. */
  sign(name: string): void;
  /** The Record of Ten Thousand Souls: opens it, where he left it or at a page, turns to a page, lets the foe on it show what it can do, and closes it. */
  openRecord(page?: Exhibit): void;
  readPage(page: Exhibit): void;
  perform(on: boolean): void;
  closeRecord(): void;
  /** Calls a foe out of the book, now or once more, and goes back to its page. */
  changeStance():void;
  startRush(mode?:import('../engine/rush').Mutator): void;
  nextGate(path?:0|1): void;
  duel(kind: EnemyKind): void;
  leaveDuel(): void;
  /** Paints the moment the run has stopped at, and goes back to the pause. */
  openPicture(): void;
  closePicture(): void;
  setPaint(style: PaintStyle): void;
  /** Moves the view, in shares of the height of the picture. */
  driftPicture(right: number, up: number): void;
  /** The picture as it is on the screen, but larger. */
  takePicture(): HTMLCanvasElement | null;
  /** Turns what is on the page or in the picture, in radians, and goes nearer (below 1) or further away. */
  turnPage(yaw: number, pitch: number): void;
  approachPage(factor: number): void;
  /** Opens a board, at a place or around the player, and makes the stretch that is open longer. */
  openLadder(span: Span, from?: number | 'me'): void;
  /** The same board among those of one calling, or among everybody. */
  turnLadder(calling: CallingId | null): void;
  extendLadder(where: 'before' | 'after'): void;
  closeLadder(): void;
  /** His own line: another name, a code for another device, the code of another device, and off the board. */
  rename(name: string): void;
  makeCode(): void;
  useCode(code: string): void;
  leaveLadder(): void;
  putAway(): void;
  /** Hands over the label of an open lotus, or null when it is gone. The game keeps it in place from then on. */
  pin(index: number, label: HTMLElement | null): void;
}
