/** Everything the simulation modules share: the public state, plus bookkeeping the views never need. */
import { BELL, PLAYER, rankFrom, SOUL, VOLLEY } from './config';
import type { DragonMind } from './enemies/dragon';
import type { FoxMind } from './enemies/fox';
import type { GiantMind } from './enemies/giant';
import type { RivalMind } from './enemies/rival';
import type { WardenMind } from './enemies/warden';
import { Rng } from './rng';
import type {
  Bane,
  BillowState,
  BladeArchetype,
  BladeState,
  CraneState,
  BlessingId,
  CoreState,
  CrescentState,
  DenState,
  EliteTrait,
  EnemyKind,
  EnemyState,
  ArmyState,
  FerryState,
  FormationId,
  FormationState,
  FoxState,
  GameEvent,
  GroveState,
  GuardState,
  MoonState,
  OmenState,
  OrdealState,
  OrbState,
  PlayerState,
  ProjectileState,
  ReturnedState,
  RideState,
  RidgeState,
  RivalState,
  ShockwaveState,
  SimState,
  StalkState,
  SurgeState,
  StillState,
  IntentState,
  MyriadState,
  TelegraphState,
  TollState,
  TongueState,
  WebState,
  WindState,
} from './types';

export interface Player extends PlayerState {
  dashX: number;
  dashZ: number;
  /** The part of `invulnLeft` that came from dashing. Attacks avoided during it count as dodges. */
  dodgeLeft: number;
  /** Seconds a key pressed slightly too early stays valid. */
  /** The slash key was down in the last tick, and how long a fresh press still counts. */
  slashHeld: boolean;
  volleyHeld: boolean;
  slashBuffer: number;
  /** Seconds until a press is deliberate again. */
  restless: number;
  dashBuffer: number;
  volleyBuffer: number;
  wheelBuffer: number;
  myriadBuffer: number;
  thrustBuffer: number;
  nextCombo: 0 | 1 | 2;
  /** Seconds left in which the next slash continues the combo. */
  comboLeft: number;
  slashFacing: number;
  slashTarget: number;
  slashLanded: boolean;
  /** Seconds he has stood still and undisturbed. */
  calm: number;
  /** Enemies the current dash has already cut. */
  dashStruck: number[];
  /** One Flash: its way, whom it goes through, and whether the cut has told. */
  issen: { fromX: number; fromZ: number; toX: number; toZ: number; prey: number[]; landed: boolean };
  /** Xuyên Vân: whom it is meant for, which way he goes, from where, and whom he has met. */
  thrust: { preyId: number; dirX: number; dirZ: number; fromX: number; fromZ: number; met: number[] };
  /** Knockback velocity. */
  pushX: number;
  pushZ: number;
}

export interface Blade extends BladeState {
  /** Velocity of the grip and of the roll, so a spring can take over from any path. */
  vx: number;
  vy: number;
  vz: number;
  spin: number;
  /** Seconds after which it leaves the aim pose or the wheel, or pulls free for the recall. */
  delay: number;
  /** Its place on the wheel, as an angle from the first blade. */
  bearing: number;
  /** Which way its curve bends, and how wide: 0 for the first pair of blades, 1 for the next, and so on. */
  side: 1 | -1;
  lane: number;
  /** Metres to the left of the target at which it passes or lands, so that blades of a kind do not overlap. */
  aside: number;
  /** Start of the current path, its heading on the ground, its length at the start and how long it takes. */
  fromX: number;
  fromY: number;
  fromZ: number;
  headX: number;
  headZ: number;
  span: number;
  duration: number;
  /** Ground point it flies at. It glides when the target changes, so the path never jumps. */
  aimX: number;
  aimZ: number;
  targetId: number;
  /** Metres flown, and how many of them lie behind the target (-1 until it is passed). */
  flown: number;
  beyond: number;
  landed: boolean;
  /** Enemies already struck on this leg. */
  struck: number[];
  /** Seconds in the fan before it may merge, and the blade it is merging with (0 for none). */
  settleLeft: number;
  partnerId: number;
}

export interface Tongue extends TongueState {
  /** The soul it goes for. */
  orbId: number;
  /** On its way back into the mouth. */
  home: boolean;
}

export interface Enemy extends EnemyState {
  workshopTurn?: number;
  tongue: Tongue | null;
  vx: number;
  vz: number;
  surge: SurgeState | null;
  speed: number;
  damage: number;
  souls: number;
  points: number;
  /** Seconds until it may attack again. */
  cooldown: number;
  /** Seconds during which hits hurt but do not interrupt it. */
  steadyLeft: number;
  warning: TelegraphState | null;
  /** Whether the current attack has already struck. */
  struck: boolean;
  /** Seconds until the blade wheel may cut it again. */
  spared: number;
  /** Metres left of the rush of an umbrella. */
  way: number;
  /** Seconds until a toad hops again. */
  restLeft: number;
  /** Which way it circles the ronin, and for how much longer. */
  circle: 1 | -1;
  circleLeft: number;
  /** Random offset that keeps hovering enemies from bobbing in step. */
  sway: number;
  /** Seconds until it may be thrown into the air, or knocked over in the middle of whatever it does, once more. */
  groundedLeft: number;
  /** Seconds until a shade may slip away again. */
  slipRest: number;
  /** Its trait has had the last word after its death. */
  settled: boolean;
  /** Called up by the warden: it falls with him and does not count towards the wave. */
  summoned: boolean;
  mind: WardenMind | RivalMind | DragonMind | GiantMind | FoxMind | null;
}

export interface Orb extends OrbState {
  /** Seconds it hangs in the air, and seconds its flight home takes. */
  hoverFor: number;
  homeFor: number;
  phaseAge: number;
  /** Sideways speed it sets off with, so the path arcs. */
  bend: number;
  /** The toad on whose tongue it sticks, or 0. */
  holderId: number;
}

export interface Projectile extends ProjectileState {
  damage: number;
  /** Already dodged, so it can no longer hurt. */
  spent: boolean;
}

export interface ReturnedBolt extends ReturnedState {
  damage: number;
  /** Whom it flies at, 0 if nobody was left. */
  preyId: number;
}

export interface Shockwave extends ShockwaveState {
  speed: number;
  /** What it still has in store for him; null once it has reached him, and for his own. */
  blow: { readonly by: Bane; readonly damage: number } | null;
}

export interface Billow extends BillowState {
  damage: number;
}

export interface Crescent extends CrescentState {
  damage: number;
  /** Enemies it has already gone through. */
  struck: number[];
}

export interface Moon extends MoonState {
  damage: number;
  /** Seconds until it cuts again. */
  rest: number;
}

export interface Ridge extends RidgeState {
  damage: number;
  /** Enemies it has already thrown aside. */
  struck: number[];
}

export interface Stalk extends StalkState {
  /** The strip on which it will come down, if a foe has broken it. */
  strip: TelegraphState | null;
}

export interface Grove extends GroveState {
  stalks: Stalk[];
}

export interface Web extends WebState {
  /** The spider who hung it. */
  ownerId: number;
}

export interface Ferry extends FerryState {
  /** The wave it came with. Once that is over, it hurries. */
  wave: number;
  /** Blows of the pole so far, and the warning of the next one. */
  blows: number;
  warning: TelegraphState | null;
}

export interface Army extends ArmyState {
  /** Seconds until the mallet may be raised again. */
  rest: number;
  /** Spears that are still to be thrown at him, seconds until the next one, and those in the air. */
  throws: number;
  next: number;
  thrown: TelegraphState[];
  /** Who has just been trodden on, and for how much longer it is not his turn again. */
  trodden: { id: number; left: number }[];
}

/** A place in the maze: whose turn it is to leap from there, and the strip, or the circle, that is painted for it. */
export interface Den extends DenState {
  rank: number;
  warning: TelegraphState | null;
}

export interface Maze {
  time: number;
  dens: Den[];
}

export interface Fox extends FoxState {
  maze: Maze | null;
}

export interface Core extends CoreState {
  /** What it does to the ronin, and to enemies. */
  harm: number;
  damage: number;
}

/** A blade of the rival, and the strip painted for it. */
export interface Fang extends Blade {
  strip: TelegraphState | null;
}

export interface Rival extends RivalState {
  blades: Fang[];
  /** Its fan turns and folds as one, like the ronin's. */
  yaw: number;
  fold: number;
}

export interface Omen extends OmenState {
  /** Bolts called down so far. */
  strikes: number;
}

export interface Ordeal extends OrdealState {
  /** Bolts on their way or down, and seconds until the next one sets out. */
  sent: number;
  left: number;
  /** The circles that are meant for him. */
  marks: TelegraphState[];
  /** Something has hurt him, and this much HP it has cost him. */
  touched: boolean;
  wounds: number;
}

export interface State extends SimState {
  omen: Omen | null;
  ordeal: Ordeal | null;
  player: Player;
  blades: Blade[];
  enemies: Enemy[];
  orbs: Orb[];
  projectiles: Projectile[];
  returned: ReturnedBolt[];
  shockwaves: Shockwave[];
  billows: Billow[];
  crescents: Crescent[];
  moons: Moon[];
  ridges: Ridge[];
  cores: Core[];
  grove: Grove;
  ferry: Ferry | null;
  army: Army | null;
  webs: Web[];
  rival: Rival | null;
  fox: Fox | null;
}

export interface Recruit {
  workshopRole?: import('./workshops/types').Role;
  workshopElite?: boolean;
  kind: EnemyKind;
  trait: EliteTrait | null;
}

export interface PendingSpawn extends Recruit {
  x: number;
  z: number;
  delay: number;
}

export interface World {
  readonly state: State;
  rng: Rng;
  events: GameEvent[];
  lastId: number;
  /** The last id before this run began. */
  before: number;
  /** Regular Tower. The first five floors are the original pond, then the workshops join the rotation. */
  mainTower: boolean;
  /** Debug switch: attacks connect but do nothing. */
  invulnerable: boolean;
  /** Sandbox only. Capture a requested direction until the dash leaves its buffer. */
  pattern?: 'cleave' | 'leap' | 'barrage';
  glass?: boolean;
  arts?: ReturnType<typeof import('./arts').swordArts>;
  bufferedAim?: { x:number; z:number; moving:boolean };
  dashAim?: { x: number; z: number; moving: boolean };
  /** The blades around him turn and fold as one, slightly behind the ronin. */
  fan: {
    yaw: number;
    yawSpeed: number;
    fold: number;
    /** The formation they had until now. */
    before: FormationId;
  };
  /** The blow that the bell has just taken, along this unit vector, until it answers. */
  bell: { dirX: number; dirZ: number } | null;
  /** Everyone the toll of the great bell has reached. */
  heard: number[];
  /** Everyone the guardian who is there has struck. */
  guarded: number[];
  volley: {
    /** The formation it set out from. After the blade wheel that counts as the bell: each blade hunts for itself. */
    formation: FormationId;
    /** How many blades have struck each enemy on the way out. */
    tally: Map<number, number>;
    /** Families whose power has been let loose. */
    spent: BladeArchetype[];
    /** Seconds since the launch. */
    age: number;
    recallWanted: boolean;
    /** The key has not been let go since. */
    holds: boolean;
    /** He has pointed, so each blade goes its own way whatever the formation. */
    pointed: boolean;
    /** Seconds until the next mark, how many there are, and who got the last one. */
    markLeft: number;
    marks: number;
    lookId: number;
    /** A crescent has called for them, and whether they set out for one and owe no rest. */
    called: boolean;
    free: boolean;
    /** Blades on their way home, and the sum of their tier damage. */
    returning: number;
    power: number;
    /** The player picked the current lock with cycleTarget. */
    manualLock: boolean;
  };
  wheel: {
    /** Seconds since it formed, and half turns already announced. */
    age: number;
    heard: number;
  };
  arsenal: {
    /** Blades gained in this run. */
    gained: number;
    /** Souls that arrived while the gauge was already full. */
    surplus: number;
    /** Seconds the full gauge is shown before the blade appears; -1 while it is not full. */
    manifestLeft: number;
    mergeLeft: number;
  };
  director: {
    /** Groups of the current wave that have not risen yet. */
    groups: Recruit[][];
    queue: PendingSpawn[];
    groupTimer: number;
    /** What has happened since the boss fell, and where it did. */
    triumph: 'fallen' | 'announced' | 'passed';
    grave: { x: number; z: number };
    /** The rank heaven has not tried him for yet, or 0. */
    trial: number;
    /** Lotuses are to open before the next wave. */
    gift: boolean;
  };
}

export function createPlayer(facing = 0): Player {
  return {
    x: 0,
    z: 0,
    px: 0,
    pz: 0,
    vx: 0,
    vz: 0,
    facing,
    hp: PLAYER.maxHp,
    maxHp: PLAYER.maxHp,
    mail: 0,
    action: 'idle',
    actionTime: 0,
    actionDuration: 0,
    combo: 0,
    form: 'fall',
    home: false,
    drawn: false,
    dashCooldownLeft: 0,
    dashCooldown: PLAYER.dashCooldown,
    thrustLeft: 0,
    invulnLeft: 0,
    heldBy: 0,
    webbed: 0,
    chilled: 0,
    threatId: 0,
    threatIn: 0,
    parrySide: 0,
    autoSlash: true,
    attackSpeed: 1,
    damageMul: 1,
    dashX: 0,
    dashZ: 1,
    dodgeLeft: 0,
    slashHeld: false,
    volleyHeld: false,
    slashBuffer: 0,
    restless: 0,
    dashBuffer: 0,
    volleyBuffer: 0,
    wheelBuffer: 0,
    myriadBuffer: 0,
    thrustBuffer: 0,
    nextCombo: 0,
    comboLeft: 0,
    slashFacing: facing,
    slashTarget: 0,
    slashLanded: false,
    calm: 0,
    dashStruck: [],
    issen: { fromX: 0, fromZ: 0, toX: 0, toZ: 0, prey: [], landed: true },
    thrust: { preyId: 0, dirX: 0, dirZ: 1, fromX: 0, fromZ: 0, met: [] },
    pushX: 0,
    pushZ: 0,
  };
}

export const createBlessings = (): Record<BlessingId, number> => ({ gale: 0, thunder: 0, moons: 0, mirror: 0, ember: 0, lotus: 0, swords: 0, bones: 0, aftershock: 0, twinforce: 0, gather: 0, eye: 0 });

export const createFormation = (): FormationState => ({ id: 'peacock', time: 1, turn: 0, pturn: 0, restLeft: BELL.close, spent: false });

export const createStill = (): StillState => ({ left: 0, restLeft: 0, span: 1, since: 0, clock: 0 });

export const createRide = (): RideState => ({ bladeId: 0, headX: 0, headZ: 1, lean: 0, plean: 0 });
export const createCrane = (): CraneState => ({
  phase: 'away',
  phaseTime: 0,
  x: 0,
  y: 0,
  z: 0,
  px: 0,
  py: 0,
  pz: 0,
  heading: 0,
  pheading: 0,
  bank: 0,
  pbank: 0,
  speed: 0,
  restLeft: 0,
  idleFor: 0,
  targetId: 0,
  guards: false,
  from: { x: 0, y: 0, z: 0 },
  arrives: 0,
});
export const createToll = (): TollState => ({ charge: 1, age: -1 });
/** The list is refilled, not shared. */
export const createWind = (): WindState => ({ phase: 'calm', age: 0, heading: 0, count: 0, force: 0 });

export const createGrove = (): Grove => ({ stalks: [], fades: -1 });
/** The list is refilled, not shared. */
export const createGuard = (): GuardState => ({ lords: [], next: 0, restLeft: 0, rest: 1, guardian: null });
export const createIntent = (): IntentState => ({ charge: 0, ready: false });
export const createMyriad = (): MyriadState => ({ active: false, time: 0, x: 0, z: 0, preyId: 0 });

export function createWorld(): World {
  return {
    state: {
      phase: 'title',
      contact: {tick:-100,x:0,z:0,facing:0,range:0,halfWidth:0,halfAngle:0},
      duel: null,
      seed: 1,
      tick: 0,
      time: 0,
      biome: 'spring',
      omen: null,
      ordeal: null,
      laden: 0,
      player: createPlayer(),
      blades: [],
      enemies: [],
      orbs: [],
      projectiles: [],
      returned: [],
      telegraphs: [],
      shockwaves: [],
      billows: [],
      crescents: [],
      moons: [],
      ridges: [],
      cores: [],
      soul: { gauge: 0, need: SOUL.baseNeed, fervor: 0, edge: 0, devoured: 0 },
      volley: { phase: 'ready', cooldownLeft: 0, cooldown: VOLLEY.cooldown },
      formation: createFormation(),
      wheel: { ready: false, presence: 0, x: 0, z: 0, px: 0, pz: 0, angle: 0, pangle: 0 },
      still: createStill(),
      ride: createRide(),
      crane: createCrane(),
      intent: createIntent(),
      myriad: createMyriad(),
      toll: createToll(),
      grove: createGrove(),
      ferry: null,
      army: null,
      webs: [],
      holes: [],
      wind: createWind(),
      whirls: [],
      guard: createGuard(),
      lockId: 0,
      wave: { number: 1, remaining: 0, phase: 'intermission', timer: 0 },
      offer: null,
      blessings: createBlessings(),
      calling: 'sword',
      arms: 'pair',
      oath: null,
      vows: [],
      rank: { index: 0, points: 0, floor: 0, next: rankFrom(1), tempered: 0 },
      boss: null,
      rival: null,
      dragon: null,
      giant: null,
      fox: null,
      gallery: { exhibit: null, acting: false },
      stats: { time: 0, kills: 0, bossKills: 0, merges: 0, damageDealt: 0, damageTaken: 0 },
    },
    rng: new Rng(1),
    events: [],
    lastId: 0,
    before: 0,
    mainTower: false,
    invulnerable: false,
    fan: { yaw: 0, yawSpeed: 0, fold: 0, before: 'peacock' },
    bell: null,
    heard: [],
    guarded: [],
    volley: { formation: 'peacock', tally: new Map(), spent: [], age: 0, recallWanted: false, holds: false, pointed: false, markLeft: 0, marks: 0, lookId: 0, called: false, free: false, returning: 0, power: 0, manualLock: false },
    wheel: { age: 0, heard: 0 },
    arsenal: { gained: 0, surplus: 0, manifestLeft: -1, mergeLeft: 0 },
    director: { groups: [], queue: [], groupTimer: 0, triumph: 'fallen', grave: { x: 0, z: 0 }, trial: 0, gift: false },
  };
}

/** Ids are never reused, not even across runs, so a view can key its objects by them. */
export const nextId = (w: World) => ++w.lastId;

/** Which one it is within this run. No rule may go by the id itself: the board replays a run without those before it. */
export const numberOf = (w: World, id: number) => id - w.before;

export function emit(w: World, event: GameEvent): void {
  w.events.push(event);
}

export function findEnemy(w: World, id: number): Enemy | null {
  if (id === 0) return null;
  for (const enemy of w.state.enemies) if (enemy.id === id) return enemy;
  return null;
}

export function findBlade(w: World, id: number): Blade | null {
  if (id === 0) return null;
  for (const blade of w.state.blades) if (blade.id === id) return blade;
  return null;
}
