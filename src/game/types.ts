/**
 * Contract between the simulation and everything that displays it.
 *
 * Conventions
 * - Metres, seconds, radians. Y is up; gameplay happens on the XZ plane.
 * - `facing` 0 looks along +Z and grows towards +X, so a direction is
 *   (sin(facing), cos(facing)) and `object3D.rotation.y = facing` just works.
 * - Anything that moves carries its previous-tick position (`px`, `py`, `pz`).
 *   Views interpolate between the two with `FrameInfo.alpha`.
 * - The simulation never imports Three.js and never touches the DOM.
 */

export type BiomeId = 'spring' | 'summer' | 'autumn' | 'winter';
export type BladeArchetype = 'slash' | 'pierce' | 'crush';
export type BladeTier = 1 | 2 | 3 | 4 | 5;
export type EnemyKind = 'husk' | 'wisp' | 'kasa' | 'toad' | 'spider' | 'mada' | 'brute' | 'gate' | 'warden' | 'rival' | 'dragon' | 'giant' | 'fox';

/**
 * How the blades stand around the ronin, how a volley leaves him, and what they do for him meanwhile.
 *
 * peacock  a fan behind his back; all of them strike one enemy, each harder than the one before
 * bell     a ring around him that takes a blow in his stead; each finds prey of its own
 * geese    two wings that make him quicker; they sweep the pond side by side
 */
export type FormationId = 'peacock' | 'bell' | 'geese';

/** One tick of player intent. Move axes are world-space and at most length 1. */
export interface PlayerInput {
  preciseDash?: boolean;
  /** True only on the tick the key went down. Q, by the name that it has on every tape since the first skill that stood there: Huyền
   * Nguyệt, Thốn Lôi, Điểm Tinh. */
  thrust?: boolean;
  /** True only on the tick the key went down. Liên Hoàn of the fist fighter, Khai Trận of the master of seals. */
  chain?: boolean;
  moveX: number;
  moveZ: number;
  /** Held. Only used while auto-slash is off. */
  slash: boolean;
  /** True only on the tick the key went down. */
  dash: boolean;
  /** For as long as that key is down: whoever holds on after a dash rides one of his blades. */
  dashHeld: boolean;
  /** True only on the tick the key went down. Launches, or recalls when blades are out. */
  volley: boolean;
  /** For as long as that key is down: whoever holds on marks a foe for every blade before they leave. */
  volleyHeld: boolean;
  /** True only on the tick the key went down. Forms the blade wheel, or lets it go. */
  wheel: boolean;
  /** True only on the tick the key went down. Calls the ten thousand swords, once his intent is full. */
  myriad: boolean;
  /** True only on the tick the key went down. Takes up the next formation. */
  formation: boolean;
  /** True only on the tick the key went down. */
  cycleTarget: boolean;
  /** True only on the tick the key went down. */
  toggleAuto: boolean;
}

/**
 * The skills of the fist fighter, by the names that the open world has for them:
 *
 * thunder       Thốn Lôi, one blow through everybody in a line, and the thunder after it
 * ward          Hộ Thể, both arms up
 * ward_out      letting go of all that they have taken
 * quake         Địa Chấn
 * chain_thrust  Liên Hoàn, by what he has hit with before: Xuyên Tâm after Thốn Lôi,
 * chain_push    Đẩy Sơn after Hộ Thể,
 * chain_whirl   and Toàn Phong after Địa Chấn
 */
export type FistSkill = 'thunder' | 'ward' | 'ward_out' | 'quake' | ChainId;
export type ChainId = 'chain_thrust' | 'chain_push' | 'chain_whirl';
export type Opener = 'thunder' | 'ward_out' | 'quake';

/**
 * The skills of the master of seals, by the names that the open world has for them:
 *
 * star      Điểm Tinh, one dab of ink far from her, and a line from it to her circle
 * inscribe  Bày Trận, she draws one
 * grand     Đại Trận, a second ring around it
 * unseal    Khai Trận, all the beats that are left of it at once
 */
export type SealSkill = 'star' | 'inscribe' | 'grand' | 'unseal';

/** The one skill of the swordsman that goes by its name in the open world: Huyền Nguyệt. */
export type SwordSkill = 'moon';

/** `ride`: he stands on one of his blades. `issen`: One Flash, a dash through somebody who reels. `myriad`: he calls the ten thousand swords. */
export type PlayerAction = 'idle' | 'run' | 'sheathe' | 'dash' | 'ride' | 'issen' | 'myriad' | 'slash' | 'guard' | 'parry' | 'bear' | 'cast' | 'point' | 'recall' | 'hurt' | 'dead' | SwordSkill | FistSkill | SealSkill;

/**
 * Lasting gifts, one of three at a time.
 *
 * gale     the dash cuts
 * thunder  critical cuts leap on as lightning
 * moons    the crescent flies as three
 * mirror   more still water
 * ember    more fervor
 * lotus    souls heal more
 * swords   stronger, quicker volleys
 * bones    health and armour
 *
 * And what the fist fighter has instead of the moons and the swords:
 *
 * aftershock  the ground answers more often
 * twinforce   Thốn Lôi is ready again when it fells somebody
 *
 * And the master of seals:
 *
 * gather  every beat of her circle draws those in it towards its middle
 * eye     within her circle she writes faster and blows hurt less
 */
export type BlessingId = 'gale' | 'thunder' | 'moons' | 'mirror' | 'ember' | 'lotus' | 'swords' | 'bones' | 'aftershock' | 'twinforce' | 'gather' | 'eye';

/**
 * What a black lotus holds:
 * soulless  deeper cuts, and souls hardly heal
 * frail     everything is ready sooner, and a third of his health is gone
 * hunted    souls count twice for the blades, and foes are quicker and hit harder
 */
export type OathId = 'soulless' | 'frail' | 'hunted';

/**
 * What he sets out with:
 *
 * pair     a moon sabre and a thunder sword, as ever
 * moon     one sabre of the second tier, and less health
 * stone    one mountain breaker, and more health
 * trinity  a blade of every family, and less health
 * empty    no blade at all, but his sword intent is full
 */
export type ArmsId = 'pair' | 'moon' | 'stone' | 'trinity' | 'empty';

/** What he fights as. What each of them is stands in src/game/callings. */
export type CallingId = 'sword' | 'fist' | 'seal';

/**
 * What two gifts wake together:
 * storm    a dash calls lightning down on the first it cuts
 * moonlit  the flying blades set out with the crescent, at no cost
 * tide     still water stirs fervor, which does not burn out meanwhile
 * mail     healing beyond full health becomes armour
 * upheaval the ground breaks where the thunder comes down, at no cost
 * crossing her circle strikes at both ends of the line when a star joins it, at no cost
 */
export type BondId = 'storm' | 'moonlit' | 'tide' | 'mail' | 'upheaval' | 'crossing';

/**
 * What becomes of the third cut:
 * fall    straight down over the hat, when he stands
 * thrust  through everyone in a line, on the way in
 * whirl   all round him, on the way out
 * rise    from below, to the side; it throws light foes into the air
 */
export type CutForm = 'fall' | 'thrust' | 'whirl' | 'rise';

export interface PlayerState {
  x: number;
  z: number;
  px: number;
  pz: number;
  vx: number;
  vz: number;
  facing: number;
  hp: number;
  maxHp: number;
  /** Health beyond the full, woven into a mail of petals. It takes a blow first, and wears off by itself. */
  mail: number;
  action: PlayerAction;
  /** Seconds since `action` began. */
  actionTime: number;
  /** Planned length of the action in seconds; 0 for open-ended ones (idle, run, dead). */
  actionDuration: number;
  /** Which of the three slashes is playing. */
  combo: 0 | 1 | 2;
  /** What the third of them is like. The others have only one form. */
  form: CutForm;
  /** His sword is in its scabbard. */
  home: boolean;
  /** The slash that is playing came from there. */
  drawn: boolean;
  dashCooldownLeft: number;
  dashCooldown: number;
  /** Seconds until he can do Huyền Nguyệt again, and the moon that he is drawing or that hangs. */
  moonLeft: number;
  hung: HungState | null;
  /** Seconds of invulnerability left, from dashing or from having just been hit. */
  invulnLeft: number;
  /** The water ghost that has him by the legs, or 0. */
  heldBy: number;
  /** Seconds for which the silk of a web he has walked into still clings to him. */
  webbed: number;
  /** Seconds for which the ice that has closed round his feet still holds him back. */
  chilled: number;
  /** Whoever is about to strike him with something his sword can turn, 0 for nobody, and the seconds until it lands. */
  threatId: number;
  threatIn: number;
  /** The side to which his sword swung with the last blow it met. */
  parrySide: 0 | 1;
  autoSlash: boolean;
  /** Multipliers after soul fervor, rank, mode and, for damage, the tiers in the fan. 1 = base. */
  attackSpeed: number;
  damageMul: number;
}

/**
 * orbit   floating in its place in the formation around the ronin
 * wheel   going round the ronin as part of the blade wheel
 * aim     lifted out of its place, turning towards the target
 * flight  travelling to the target
 * hold    planted in the ground or hovering where it struck, waiting for recall
 * recall  cleaving its way back to the ronin
 * ride    flat under his feet
 * dart    shooting on ahead after he has leapt off
 */
export type BladePhase = 'orbit' | 'wheel' | 'aim' | 'flight' | 'hold' | 'recall' | 'ride' | 'dart' | 'snared';

/** The simulation owns the full pose in every phase, so views only interpolate it. */
export interface BladeState {
  id: number;
  archetype: BladeArchetype;
  tier: BladeTier;
  /** Position in the fan, 0 at the ronin's left. */
  slot: number;
  phase: BladePhase;
  phaseTime: number;
  /** Grip position. */
  x: number;
  y: number;
  z: number;
  px: number;
  py: number;
  pz: number;
  /** Unit vector from grip to tip. */
  dx: number;
  dy: number;
  dz: number;
  pdx: number;
  pdy: number;
  pdz: number;
  /** Rotation about the grip-to-tip axis; grows without wrapping while a blade spins. */
  roll: number;
  proll: number;
  /** The foe it has been pointed at, 0 for none. Gone once it has struck. */
  markId: number;
  /** Set for a moment after a merge so the view can flare. Seconds left. */
  evolveLeft: number;
  /** Enemies already struck on this leg. The reflection's blades have only the ronin to strike. */
  struck?: readonly number[];
}

/**
 * What sets an elite apart from others of its kind.
 *
 * aegis     shields the lesser enemies around it, and they reel when it falls
 * volatile  leaves its core behind, which bursts a moment later and spares nobody
 * shade     turns to smoke and takes shape again behind the ronin
 */
export type EliteTrait = 'aegis' | 'volatile' | 'shade';

/** Who or what can hurt him: a foe, the core that a volatile elite leaves behind, lightning from the sky, bamboo that a foe has broken, the pole of the ferryman, or the soldiers of the night. */
export type Bane = EnemyKind | 'core' | 'sky' | 'bamboo' | 'ferry' | 'army';

/** `slip` belongs to shades: gone up in smoke, and halfway through somewhere else. */
export type EnemyAnim =
  | 'spawn'
  | 'idle'
  | 'move'
  | 'windup'
  | 'attack'
  | 'recover'
  | 'hurt'
  | 'stagger'
  | 'slip'
  | 'death';

/**
 * Which attack a windup/attack/recover belongs to. A toad has three:
 *
 * tongue  shoots out for the souls that hang in the air
 * pounce  the leap onto the ronin, belly first
 * croak   it has digested what it swallowed, and a ring goes out from it
 *
 * A silk spider has two:
 *
 * spin    hangs a web between herself and the ronin
 * pounce  the same leap as that of a toad, legs first
 *
 * A water ghost has two:
 *
 * grasp   its hands come up out of the water
 * drag    they have closed on him, and pull
 *
 * A gate has one:
 *
 * exhale  its doors stand open: a cold wind, and then the drowned
 *
 * The rival has the ronin's own:
 *
 * cut    one of the three slashes, see RivalState.combo
 * iai    drawn and through in one step, along a strip
 * swarm  its blades leave the fan one after another
 * reap   and come home all at once
 * evade  the dash
 */
export type AttackId =
  | 'claw'
  | 'bolt'
  | 'rush'
  | 'tongue'
  | 'pounce'
  | 'spin'
  | 'croak'
  | 'grasp'
  | 'drag'
  | 'exhale'
  | 'slam'
  | 'cleave'
  | 'leap'
  | 'barrage'
  | 'summon'
  | 'art'
  | 'roar'
  | 'cut'
  | 'iai'
  | 'swarm'
  | 'reap'
  | 'evade'
  | 'bite'
  | 'breach'
  | 'coil'
  | 'jets'
  | 'palm'
  | 'dig'
  | 'sweep'
  | 'clap'
  | 'gnaw'
  | 'spit'
  | 'lash'
  | 'fires'
  | 'flit'
  | 'veil'
  | 'maze';

/** The tip of a tongue that is out. */
export interface TongueState {
  x: number;
  y: number;
  z: number;
  px: number;
  py: number;
  pz: number;
}

/** What one hard blow has set off: how many more it can strike, and whom it has struck. */
export interface SurgeState {
  left: number;
  struck: number[];
}

export interface EnemyState {
  workshopRole?: import('./workshops/types').Role;
  workshopElite?: boolean;
  workshopCast?: number;
  id: number;
  kind: EnemyKind;
  x: number;
  /** Height of the feet above the water; wisps hover, the warden leaps, and the dragon is below it when it dives. */
  y: number;
  z: number;
  px: number;
  py: number;
  pz: number;
  facing: number;
  hp: number;
  maxHp: number;
  /** Body radius on the ground plane and height, for hits, bars and effects. */
  radius: number;
  height: number;
  /** Null for all but elites. */
  trait: EliteTrait | null;
  /** The elite whose shield it stands behind, or 0. */
  wardedBy: number;
  /** Where a shade takes shape again halfway through `slip`; null at all other times. */
  slipTo: { x: number; z: number } | null;
  anim: EnemyAnim;
  /** Seconds since `anim` began. */
  animTime: number;
  /** Planned length of `anim` in seconds; 0 for looping ones (idle, move). */
  animDuration: number;
  attack: AttackId | null;
  /** The attack follows straight on from another of its kind: the mirrored second cut, or the full leap after the hop. */
  encore: boolean;
  /** One Flash has cut it already while it reels like this. */
  severed: boolean;
  /** Seconds since a rising cut threw it into the air, or 0. */
  thrown: number;
  /** Knockback velocity, and the wave it belongs to while it flies across the water from a hard blow. */
  pushX: number;
  pushZ: number;
  surge: Readonly<SurgeState> | null;
  /** 1 on the tick it was hit, fading to 0. */
  flash: number;
  /** How often blades of the family that undoes it have struck it, up to UNDOING.most: cracks in stone, holes in paper. */
  wounds: number;
  /** The ghost gate it has come through, or 0. */
  bornOf: number;
  /** Seconds the great bell still rings in its ears. */
  tolled: number;
  /** Seconds for which it is still sealed in ice. */
  iced: number;
  /** Seconds for which a lord whose strength is spent still waits on his knees for the last stroke. */
  kneels: number;
  /** Souls in the belly of a toad, up to TOAD.belly, or behind the doors of a gate, up to GATE.holds; and the seconds until a toad has digested them. */
  belly: number;
  digestLeft: number;
  /** Null for as long as it keeps its mouth shut. */
  tongue: TongueState | null;
}

/** `caught`: it sticks to the tongue of a toad. */
export type OrbPhase = 'burst' | 'hover' | 'homing' | 'caught';

export interface OrbState {
  id: number;
  phase: OrbPhase;
  age: number;
  x: number;
  y: number;
  z: number;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  /** Souls it is worth; also drives its size. */
  value: number;
}

export interface ProjectileState {
  id: number;
  /** Whoever has sent it. */
  ownerId: number;
  kind: 'wisp' | 'lantern' | 'skull' | 'foxfire';
  x: number;
  y: number;
  z: number;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vz: number;
  radius: number;
  age: number;
}

/** A bolt on its way back. */
export type ReturnedState = Omit<ProjectileState, 'ownerId'>;

/** A warning painted on the ground. It is safe to stand in until `time` reaches `duration`. */
export interface TelegraphState {
  id: number;
  ownerId: number;
  shape: 'circle' | 'sector' | 'line';
  x: number;
  z: number;
  facing: number;
  /** Circle and sector radius, or line length. */
  radius: number;
  /** Sector half-angle. */
  halfAngle: number;
  /** Line width. */
  width: number;
  time: number;
  duration: number;
}

/** An expanding ring on the water. Hostile ones must be dashed through. */
export interface ShockwaveState {
  id: number;
  x: number;
  z: number;
  radius: number;
  pradius: number;
  maxRadius: number;
  /** Thickness of the damaging band. */
  width: number;
  hostile: boolean;
}

export interface BossState {
  enemyId: number;
  name: string;
  epithet: string;
  /** The art of his season. */
  art: { name: string; meaning: string };
  hp: number;
  maxHp: number;
  phase: 1 | 2;
}

/** What only the ronin's own reflection has. */
export interface RivalState {
  enemyId: number;
  /** Which of the three slashes its latest cut is. */
  combo: 0 | 1 | 2;
  /** A fan like the ronin's, with the best of his blades in it. They live on the clock of the enemies. */
  blades: BladeState[];
}

/** What only the dragon has. `grip` is how tight its body has drawn round that point: 0 to 1. */
export interface DragonState {
  enemyId: number;
  coilX: number;
  coilZ: number;
  grip: number;
}

/** What the ronin can strike of the giant, and what stands for all of him: his heart behind the ribs, one hand, both of them, or his head. */
export type GiantPart = 'breast' | 'hand' | 'palms' | 'head';

/** Ribs that have come out of the ground round somebody. They stop everyone who walks, but for the gap, which has this heading from the middle. */
export interface CageState {
  id: number;
  x: number;
  z: number;
  radius: number;
  gap: number;
  /** Seconds since they came up, and those until they close over whoever is still inside. */
  time: number;
  closes: number;
}

/** What only the giant has. He stands at `GIANT.home` whatever he does; the enemy itself is where `part` is. */
export interface GiantState {
  enemyId: number;
  part: GiantPart;
  /** The hand he uses: 1 for the one on the side of +X, which is his left. */
  side: 1 | -1;
  /** Where it goes. */
  x: number;
  z: number;
  /** Heading of the strip along which his palms come together. */
  along: number;
  /** Heading of the arm that sweeps, from a point in front of him. */
  bearing: number;
  pbearing: number;
  cage: CageState | null;
}

/** One of the places round the dais at which a fox sits while the maze lasts. */
export interface DenState {
  /** The owner of whatever is painted for it. */
  id: number;
  /** She herself, and not a shadow of her. */
  real: boolean;
  x: number;
  z: number;
  /** Where the leap from here ends, and the way there. Until its strip is painted she looks at the ronin. */
  toX: number;
  toZ: number;
  facing: number;
  /** Seconds since it has leapt, and since it has come apart, or -1; and what made it. */
  leaps: number;
  gone: number;
  by: 'leap' | 'steel' | 'truth';
}

/** What only the fox has. */
export interface FoxState {
  enemyId: number;
  /** One for every ninth of her life that she still has. */
  tails: number;
  /** How still the pond lies, 0 to 1: as still as a mirror, for as long as there is something to be seen in it. */
  still: number;
  /** Seconds since the mist has come down, and everyone who sits there. */
  maze: { time: number; dens: DenState[] } | null;
}

/**
 * A wall of water that crosses the pond along a unit vector. (x, z) is its middle, on a line through the middle of the pond.
 * There is a gap in it: `gap` metres to the left of that point, as one looks along the way it goes, and `opening` to either side.
 */
export interface BillowState {
  id: number;
  x: number;
  z: number;
  px: number;
  pz: number;
  dirX: number;
  dirZ: number;
  gap: number;
  opening: number;
  /** Whoever called it has fallen, or it has had its chance: it does no more harm. */
  spent: boolean;
}

export type WavePhase = 'intermission' | 'fighting' | 'boss' | 'cleared';

export interface WaveState {
  /** 1 for the first wave of a run, and on for as long as he lives. `zoneOf` and `stepOf` tell the rest. */
  number: number;
  /** Enemies still to be defeated in this wave, including ones not yet spawned. */
  remaining: number;
  phase: WavePhase;
  /** Seconds left of an intermission or cleared pause. */
  timer: number;
}

export interface RankState {
  /** Index into RANKS, and further: see `rankFrom`. */
  index: number;
  points: number;
  /** Points at which the current rank started and at which the next begins. */
  floor: number;
  next: number;
  /** Waves survived. Each has made him a little stronger. */
  tempered: number;
}

export interface SoulState {
  /** Fills towards `need`; when it is full a new blade manifests. */
  gauge: number;
  need: number;
  /** 0..1: how strongly recent souls are boosting attack speed and damage. */
  fervor: number;
  /** Souls in the edge of the katana, up to CRESCENT.souls. */
  edge: number;
  devoured: number;
}

/** Kiếm Ý, what skill leaves in him. */
export interface IntentState {
  /** 0..1 */
  charge: number;
  /** It is full, and the ten thousand swords wait for him to raise his hand. */
  ready: boolean;
}

/** Vạn Kiếm Quy Tông, while it lasts. */
export interface MyriadState {
  active: boolean;
  /** Seconds since he raised his hand; MYRIAD says what happens when. */
  time: number;
  /** Where the great sword comes down, known once they gather. */
  x: number;
  z: number;
  /** For whom it is meant, or 0. */
  preyId: number;
}

/** What a full edge lets fly with the finishing cut. (x, z) is the middle of its leading edge. */
export interface CrescentState {
  id: number;
  x: number;
  z: number;
  px: number;
  pz: number;
  /** Unit vector it flies along. */
  dirX: number;
  dirZ: number;
  /** Metres behind it, and where it ends. */
  flown: number;
  range: number;
}

/** The moon that an awakened sabre leaves in the pond. */
export interface MoonState {
  id: number;
  x: number;
  z: number;
  radius: number;
  time: number;
  duration: number;
}

/** Peaks that rise one behind the other from where an awakened breaker came down. (x, z) is where they begin. */
export interface RidgeState {
  id: number;
  x: number;
  z: number;
  /** Unit vector it runs along. */
  dirX: number;
  dirZ: number;
  /** How far it has come, and where it ends. */
  run: number;
  length: number;
}

/** What a volatile elite leaves behind. It bursts at the end of `duration`; the warning around it has its id as owner. */
export interface CoreState {
  id: number;
  x: number;
  y: number;
  z: number;
  radius: number;
  time: number;
  duration: number;
}

/** One of the flowers that hold a gift. */
export interface LotusState {
  blessing: BlessingId;
  /** The level the gift would rise to. */
  level: number;
  x: number;
  z: number;
  /** 0..1: how long he has been standing in it. At 1 the gift is his. */
  held: number;
}

export interface OfferState {
  /** Seconds since the lotuses rose. */
  time: number;
  /** From left to right on the screen. */
  lotuses: LotusState[];
  /** The black one, as long as he has not sworn. */
  oath: PledgeState | null;
}

export interface PledgeState {
  id: OathId;
  x: number;
  z: number;
  /** 0..1: how long he has been standing in it. */
  held: number;
}

export interface VolleyState {
  /** ready -> (wheel or pointing) -> flying -> (recalling) -> cooldown -> ready */
  phase: 'ready' | 'wheel' | 'pointing' | 'flying' | 'recalling' | 'cooldown';
  cooldownLeft: number;
  cooldown: number;
}

export interface FormationState {
  id: FormationId;
  /** Seconds since it was taken up. */
  time: number;
  /** Radians the bell has turned. */
  turn: number;
  pturn: number;
  /** Seconds until the bell can take a blow; 0 while it can. It does not get below the time it needs to close before the blades are back in the ring. */
  restLeft: number;
  /** It has taken a blow, and has not stood again since. */
  spent: boolean;
}

/** The blade wheel. It turns while the volley is in its phase `wheel`, and for a moment longer as the blades leave it. */
export interface WheelState {
  /** Fervor is high enough to form it. */
  ready: boolean;
  /** 0 without a wheel; rises to 1 as it forms and falls again once it is let go. */
  presence: number;
  /** The hub. It trails behind the ronin when he dashes. */
  x: number;
  z: number;
  px: number;
  pz: number;
  /** Grows without wrapping. */
  angle: number;
  pangle: number;
}

/** Ngự Kiếm Phi Hành: he rides one of his blades across the pond. */
export interface RideState {
  /** The blade under his feet, or 0. */
  bladeId: number;
  /** The way it carries him, a unit vector. It stays what it was after he has leapt off. */
  headX: number;
  headZ: number;
  /** How far he leans into a turn, from -1 to his right to 1 to his left. */
  lean: number;
  plean: number;
}

/**
 * Linh Hạc, the spirit crane.
 *
 * away     he has not felled a boss yet
 * soars    circles above him
 * stoops   on its way down to somebody
 * strikes  has struck, or missed, and beats itself up again
 */
export interface CraneState {
  phase: 'away' | 'soars' | 'stoops' | 'strikes';
  phaseTime: number;
  x: number;
  y: number;
  z: number;
  px: number;
  py: number;
  pz: number;
  /** The way it flies. Grows without wrapping. */
  heading: number;
  pheading: number;
  /** How far it leans into a turn, from -1 to its right to 1 to its left. */
  bank: number;
  pbank: number;
  speed: number;
  /** Seconds until it can stoop again, and how long it has been ready without a reason to. */
  restLeft: number;
  idleFor: number;
  /** Whom it is after, or 0, and whether it does so to guard him. */
  targetId: number;
  guards: boolean;
  /** Where it set out from, and the seconds it takes to get there. */
  from: { x: number; y: number; z: number };
  arrives: number;
}

/** The five who end a zone. */
export type LordKind = 'warden' | 'rival' | 'dragon' | 'giant' | 'fox';

/** A lord in the service of the ronin, for as long as he is there. */
export interface GuardianState {
  kind: LordKind;
  /** Seconds since One Flash has called him. */
  time: number;
  /** Where he stands, or how far the head of the dragon has come. */
  x: number;
  y: number;
  z: number;
  px: number;
  py: number;
  pz: number;
  /** The way he looks. Grows without wrapping. */
  facing: number;
  /** For the reflection: whom it has gone through, and where it came to a stand each time. For the giant: the one he claps on, and where. For the fox: whom each of her fires goes for. */
  way: { enemyId: number; x: number; z: number }[];
  /** He has done what he came for. */
  done: boolean;
}

/** Hộ Pháp: the lords who fell by the last stroke, and serve him now. */
export interface GuardState {
  /** In the order in which he took them, and in which they come. */
  lords: LordKind[];
  /** Index of whoever is next. */
  next: number;
  /** Seconds until he can be called, and how many that were in the beginning. */
  restLeft: number;
  rest: number;
  guardian: GuardianState | null;
}

/**
 * Still water. Enemies, their warnings, bolts and shockwaves take a step only
 * every `span` ticks, so views draw them on a clock of their own: see
 * `FrameInfo.foeAlpha`.
 */
export interface StillState {
  /** Seconds left; 0 while time runs as usual. */
  left: number;
  /** Seconds until a dodge can bring it about again. */
  restLeft: number;
  /** Ticks from the latest step of the enemies to their next one, and how many of them have passed. */
  span: number;
  since: number;
  /** Seconds the enemies have lived through. */
  clock: number;
}

/**
 * Điềm, a sign over a season that changes one rule.
 *
 * storm    lightning comes down on the ronin, and on whoever stands with him
 * blood    enemies are quicker, and every soul mends more
 * eclipse  a single lantern still burns, and his blows are strong only in its light
 */
export type OmenId = 'storm' | 'blood' | 'eclipse';

/**
 * Độ Kiếp. `gathers`: the clouds close; `falls`: bolts come down; `passes`: they part again. `fates` tells what became of each bolt that was
 * meant for him, in order: caught with his sword, missed, or he was struck.
 */
export interface OrdealState {
  /** The rank he is tried for, 1 for the first one he has risen to. */
  rank: number;
  phase: 'gathers' | 'falls' | 'passes';
  /** Seconds since the phase began. */
  time: number;
  bolts: number;
  fates: ('caught' | 'missed' | 'struck')[];
  /** What its warnings are painted for. */
  ownerId: number;
}

export interface OmenState {
  id: OmenId;
  /** Owner of the warnings that lightning paints. */
  ownerId: number;
  /** Seconds until the next bolt, or until the flame leaps on. */
  left: number;
  /** Index into LANTERNS of the one that burns during an eclipse, else -1. */
  lantern: number;
  /** He stands in its light. */
  lit: boolean;
}

export interface RunStats {
  time: number;
  kills: number;
  bossKills: number;
  merges: number;
  damageDealt: number;
  damageTaken: number;
}

/**
 * title    attract mode: the ronin idles, nothing attacks
 * playing  a run is under way
 * dead     the ronin fell; the world keeps animating
 * gallery  a page of the Record of Ten Thousand Souls is open: one foe or one blade, to be looked at
 */
export type RunPhase = 'title' | 'playing' | 'dead' | 'gallery';

/** What a page of the record shows. */
export type Exhibit = { readonly sort: 'foe'; readonly kind: EnemyKind } | { readonly sort: 'blade'; readonly archetype: BladeArchetype; readonly tier: BladeTier };

export interface GalleryState {
  /** Null unless the phase is `gallery`. */
  exhibit: Exhibit | null;
  /** The foe shows what it can do, instead of standing still. */
  acting: boolean;
}

/** One sort of foe, called out of the book to be fought alone. */
export interface DuelState {
  readonly kind: EnemyKind;
  /** Seconds since they stood on the water, until the last of them fell. */
  time: number;
  won: boolean;
}

/** What has hit the great bell: his cut, his shoulder, a foe sent flying, or a heavy blow beside it. */
export type TollCause = 'cut' | 'dash' | 'foe' | 'blow';

/** Hồng Chung, the great bell. */
export interface TollState {
  /** How much of its voice it has back, 0 to 1. */
  charge: number;
  /** Seconds since it sounded, or -1 once the toll has gone over the whole pond. */
  age: number;
}

/** What has gone through a stalk of bamboo: his steel, somebody he has sent flying, a heavy blow of a foe; or a lord has come, before whom all of it falls. */
export type BambooCause = 'cut' | 'body' | 'foe' | 'lord';

/** A stalk of bamboo that comes up, stands, or has been cut. */
export interface StalkState {
  id: number;
  x: number;
  z: number;
  /** Metres from the ground to its tip. */
  height: number;
  /** Seconds since its shoot broke through, negative until then. */
  age: number;
  /** What is left of the one that stood here before, in metres. It goes under before the shoot comes. */
  stump: number;
  /** Seconds since something went through it, -1 while it is whole, and those from there until the upper part is down. */
  cut: number;
  lands: number;
  /** Metres above the ground at which it is cut, and the heading in which the rest falls. */
  at: number;
  heading: number;
  by: BambooCause;
  /** Seconds until it can throw him on once more. */
  rest: number;
}

/** Trúc Lâm, the bamboo grove. */
export interface GroveState {
  stalks: StalkState[];
  /** Seconds since a lord has come, or -1. */
  fades: number;
}

/**
 * What has torn a web: his steel, his step, somebody he has sent flying, the weight of more blades than it can hold, its age,
 * or the end of the one who spun it.
 */
export type WebCause = 'steel' | 'step' | 'body' | 'weight' | 'age' | 'widow';

/** Thiên La, a web that a silk spider has hung across the pond. */
export interface WebState {
  id: number;
  /** The foot of its middle, and the heading in which she looked when she hung it: straight through it. */
  x: number;
  z: number;
  heading: number;
  /** Seconds since she hung it, and since it tore, or -1. */
  age: number;
  torn: number;
  by: WebCause;
  /** Where it tore, in metres from its middle to the left of its heading, and the way the blow went: 1 along the heading, -1 against it. */
  at: number;
  blown: 1 | -1;
  /** Ids of the blades that stick in it. */
  held: number[];
}

/** Vong Thuyền, the boat of the dead, on its way across the pond. */
export interface FerryState {
  id: number;
  /** 1 on its way to the east, -1 to the west. */
  side: number;
  /** Seconds until it comes out of the mist. */
  waits: number;
  /** Radians from the north along its course, from one end to the other. */
  way: number;
  x: number;
  z: number;
  px: number;
  pz: number;
  facing: number;
  pfacing: number;
  /** For each lantern the seconds since it was cut down, or -1. */
  lamps: number[];
  /** Seconds until the pole strikes, and until the ferryman lifts it again. */
  strikes: number;
  rest: number;
  /** Where it will strike, or has just struck. */
  mark: { x: number; z: number };
}

/** The wind of autumn. */
export interface WindState {
  /** Nothing yet, only the leaves that run ahead of it, or the wind itself. */
  phase: 'calm' | 'rising' | 'blowing';
  /** Seconds since this phase began. */
  age: number;
  /** Where it blows to. In a calm, where the last one went. */
  heading: number;
  /** Gusts that are over. */
  count: number;
  /** 0 calm to 1 at its strongest. */
  force: number;
}

/** A whirl of leaves that the wind has left behind. */
export interface WhirlState {
  id: number;
  x: number;
  z: number;
  px: number;
  pz: number;
  heading: number;
  /** Where in its turning this way and that it began. */
  sways: number;
  age: number;
  /** Seconds until it has spent itself. */
  left: number;
  /** Seconds since he has set it off; negative while it only wanders about. */
  runs: number;
  /** Whom it has struck on its way. */
  caught: number[];
}

/** A hole in the ice of winter. */
export interface HoleState {
  id: number;
  x: number;
  z: number;
  radius: number;
  /** Seconds since it was broken. */
  age: number;
}

/** Âm Binh, the soldiers of the night, on their way straight across the pond. */
export interface ArmyState {
  id: number;
  /** The wave they came with. Once that is over, they hurry. */
  wave: number;
  /** Where they march to. */
  heading: number;
  /** Seconds until they come out of the mist. */
  waits: number;
  /** How far the first of them is past the middle of the pond, and was a step ago. */
  at: number;
  pat: number;
  /** Metres a second. */
  pace: number;
  /** Seconds until the gong sounds, once the mallet has been raised, or -1. */
  lifts: number;
  /** Seconds for which they have been looking at him, or -1. */
  gazes: number;
  /** How often he has stood still for them, and how often he has not. */
  held: number;
  seen: number;
  /** Seconds since they last noticed him, and since the one who leads them has bowed, or -1. */
  roused: number;
  bows: number;
}

/** Huyền Nguyệt: where it opens, or hangs, across `facing`. Its clocks are in ticks. */
export interface HungState {
  x: number;
  z: number;
  facing: number;
  /** Since the press, and since he called it shut, or -1. */
  age: number;
  called: number;
  /** Whom it is for, or 0. */
  foe: number;
  /** He has asked for it to shut before it was there. */
  over: boolean;
}

/** What only a fist fighter has. Ages are in ticks. */
export interface FistState {
  /** Nội Phong, the wind that his hits have gathered, 0 to 100. Full, it pays for one Địa Chấn. */
  blows: number;
  /** Nội Lực: how many times souls have filled up for him. They make him stronger where others get a blade. */
  force: number;
  /** Seconds until Thốn Lôi and Hộ Thể are ready again. */
  thunderLeft: number;
  wardLeft: number;
  /** His arms are up since `age`, have taken so many blows, the last one `struck` ticks ago (-1: none), and come down as soon as they can if `over`. */
  ward: { age: number; notches: number; struck: number; over: boolean } | null;
  /** The blows that are in the one he is letting go of. */
  out: number;
  /** Where it will thunder, and whom that goes with, or 0. */
  rolls: { x: number; z: number; foe: number; age: number }[];
  /** Everywhere he has struck the ground and it has not said its last yet. `left`: how many answers are still to come. */
  quakes: { x: number; z: number; age: number; left: number }[];
  /** The skill he has hit with last, and for how many ticks more Liên Hoàn can follow it. */
  link: { by: Opener; left: number } | null;
  /** Seconds for which a press of its key still counts. */
  chainBuffer: number;
  /** Whom Thốn Lôi or the way to a lord on his knees is meant for; and of the latter the way he goes, and the metres that are left of it. */
  preyId: number;
  dirX: number;
  dirZ: number;
  way: number;
}

/** A circle of the master of seals. Its clocks are in ticks. */
export interface CircleState {
  id: number;
  x: number;
  z: number;
  radius: number;
  /** Whose way it has: blades, bolts or stone. */
  family: BladeArchetype;
  /** How many of its beats have sounded, and how long it is until the next one, or until it goes out after the last. */
  beat: number;
  next: number;
  /** Since it closed, and since Đại Trận has widened it, or -1. */
  age: number;
  grown: number;
}

/** What only a master of seals has. */
export interface SealState {
  /** What the beats of her circles have gathered, 0 to 100. Full, it pays for one Đại Trận. */
  charge: number;
  /** Pháp Lực: how many times souls have filled up for her. They make her stronger where others get a blade. */
  force: number;
  /** Seconds until Bày Trận and Điểm Tinh are ready again. */
  drawLeft: number;
  starLeft: number;
  /** The one that burns, and the one she is still drawing. */
  circle: CircleState | null;
  drawing: { x: number; z: number; family: BladeArchetype } | null;
  /** The family of the last one, for one that is meant for nobody. */
  family: BladeArchetype;
  /** The star that she is about to dab, on whom, or 0, and the one that lies there. */
  dab: { x: number; z: number; family: BladeArchetype; foe: number } | null;
  star: { x: number; z: number; family: BladeArchetype; age: number } | null;
  /** Khai Trận under a lord on his knees, or 0. */
  lordId: number;
  /** Seconds for which a press of its key still counts. */
  unsealBuffer: number;
}

export interface SimState {
  workshop?: import('./workshops/types').Workshop;
  school?: import('./schoolBuild').School;
  /** Last resolved sword volume in world units, for the inspector only. */
  contact: { tick:number; x:number; z:number; facing:number; range:number; halfWidth:number; halfAngle:number };
  phase: RunPhase;
  /** Null in an ordinary run. */
  duel: DuelState | null;
  seed: number;
  tick: number;
  time: number;
  biome: BiomeId;
  /** Null in the first zones and on the title. */
  omen: OmenState | null;
  /** Null unless heaven is trying him for a new rank. The next wave waits for it. */
  ordeal: OrdealState | null;
  /** How many more blows of his flying blades carry lightning. */
  laden: number;
  player: PlayerState;
  blades: BladeState[];
  enemies: EnemyState[];
  orbs: OrbState[];
  projectiles: ProjectileState[];
  /** Those his cut has turned round. */
  returned: ReturnedState[];
  telegraphs: TelegraphState[];
  shockwaves: ShockwaveState[];
  billows: BillowState[];
  crescents: CrescentState[];
  moons: MoonState[];
  ridges: RidgeState[];
  cores: CoreState[];
  soul: SoulState;
  intent: IntentState;
  myriad: MyriadState;
  volley: VolleyState;
  formation: FormationState;
  wheel: WheelState;
  stance?: "Edge"|"Guard";
  decoy?: { x:number; z:number; facing:number; until:number };
  still: StillState;
  ride: RideState;
  crane: CraneState;
  guard: GuardState;
  toll: TollState;
  grove: GroveState;
  /** Null as long as it is not on the pond. */
  webs: WebState[];
  ferry: FerryState | null;
  army: ArmyState | null;
  /** Where the ice of winter is broken. */
  holes: HoleState[];
  /** What blows over the pond in autumn, and what it has left behind. */
  wind: WindState;
  whirls: WhirlState[];
  /** Enemy the blades are locked on, or 0. */
  lockId: number;
  wave: WaveState;
  /** Three gifts to choose from. The next wave waits for as long as they are there. */
  offer: OfferState | null;
  /** Level of every gift received in this run. */
  blessings: Record<BlessingId, number>;
  /** What he fights as in this run, and what he has set out with. */
  calling: CallingId;
  /** Only there while a fist fighter is, or a master of seals. */
  fist?: FistState;
  seal?: SealState;
  arms: ArmsId;
  /** What he has sworn in this run, to a black lotus. */
  oath: OathId | null;
  /** And what he had sworn before it began (vows.ts). Never the same one. */
  vows: readonly OathId[];
  rank: RankState;
  boss: BossState | null;
  /** Set while the boss is the ronin's reflection. */
  rival: RivalState | null;
  /** Set while the boss is the dragon. */
  dragon: DragonState | null;
  /** Set while the boss is the giant. */
  giant: GiantState | null;
  /** Set while the boss is the nine-tailed fox. */
  fox: FoxState | null;
  gallery: GalleryState;
  stats: RunStats;
}

export type DamageSource = 'katana' | 'halfmoon' | 'hurl' | 'turned' | 'parry' | 'issen' | 'ride' | 'crane' | BladeArchetype | 'recall' | 'cleave' | 'wheel' | 'bell' | 'crescent' | 'core' | 'gale' | 'thunder' | 'levin' | 'sky' | 'moon' | 'heaven' | 'peaks' | 'guard' | 'myriad' | 'bamboo' | 'army' | 'ice' | 'wind' | 'rumble' | 'burst' | 'quake' | 'chain' | 'star' | 'circle' | 'grand' | 'unseal';

/** Why a skill does not come: it needs a full wind, or a hit with another one before it, or both arms are up already. For a master of
 * seals: it needs a circle that stands, or enough beats, or it is too far off. */
export type Refusal = 'blows' | 'hit' | 'held' | 'circle' | 'beats' | 'away';

/** Things that happened during a tick. Views react to them; state alone must stay sufficient to draw. */
export type GameEvent =
  | { type: 'runStart' }
  | { type: 'slash'; x: number; z: number; facing: number; combo: 0 | 1 | 2; form: CutForm; range: number; halfAngle: number; duration: number; burst: boolean; drawn: boolean }
  /** A rising cut has thrown somebody into the air; and there they come down again. */
  | { type: 'tossed'; enemyId: number; x: number; z: number }
  | { type: 'landed'; enemyId: number; x: number; z: number; radius: number; alive: boolean }
  /**
   * Somebody who flies has struck somebody else, or a stone lantern (0), along this unit vector.
   * `count` says how many this wave has struck by now.
   */
  | { type: 'collide'; enemyId: number; otherId: number; x: number; z: number; dirX: number; dirZ: number; count: number }
  /** Left in peace, he begins to take his sword home. */
  | { type: 'sheathe'; x: number; z: number; facing: number; duration: number }
  /** The sword is home in its scabbard, and the next cut will be drawn from there. */
  | { type: 'sheathed'; x: number; z: number }
  | { type: 'hit'; technique?: 'flank'|'backstab'|'finisher'; enemyId: number; x: number; y: number; z: number; dirX: number; dirZ: number; damage: number; crit: boolean; warded: boolean; strong: boolean; source: DamageSource }
  /**
   * A flying blade has wounded what it undoes, along this unit vector; `depth` is the share of all the wounds it can bear.
   * `climax`: that caught it in the middle of an attack, or its stone has given way.
   */
  | { type: 'counter'; enemyId: number; family: BladeArchetype; kind: EnemyKind; x: number; y: number; z: number; dirX: number; dirZ: number; depth: number; climax: boolean }
  /** A lord goes down on his knees, for so many seconds; and somebody has dealt him the last stroke along (dirX, dirZ). */
  | { type: 'kneel'; enemyId: number; kind: EnemyKind; x: number; z: number; seconds: number }
  | { type: 'lastStroke'; enemyId: number; kind: EnemyKind; x: number; y: number; z: number; dirX: number; dirZ: number }
  /** The soul of a lord is his; `first`: it has not been before. */
  | { type: 'guardTaken'; kind: LordKind; x: number; z: number; facing: number; first: boolean }
  /** One Flash has called a lord who serves him. Then the reflection goes through somebody, and each of them strikes. */
  | { type: 'guardRise'; kind: LordKind; x: number; z: number; facing: number }
  | { type: 'guardPass'; fromX: number; fromZ: number; x: number; z: number; facing: number; count: number }
  | { type: 'guardStrike'; kind: LordKind; x: number; z: number; facing: number; count: number }
  | { type: 'kill'; enemyId: number; kind: EnemyKind; workshopRole?: import('./workshops/types').Role; x: number; y: number; z: number; trait: EliteTrait | null }
  /** An aegis has fallen, and its shield with it. */
  | { type: 'wardBreak'; x: number; z: number; radius: number }
  | { type: 'core'; x: number; y: number; z: number; radius: number; duration: number }
  | { type: 'coreBurst'; x: number; y: number; z: number; radius: number }
  /** A shade goes up in smoke at one place and will stand at the other after `duration` seconds. */
  | { type: 'slip'; enemyId: number; fromX: number; fromZ: number; x: number; z: number; duration: number }
  | { type: 'devour'; x: number; y: number; z: number; value: number }
  | { type: 'gaugeFull' }
  /** Souls have filled the edge of the katana, and the finishing cut that lets them fly. */
  | { type: 'edgeFull' }
  | { type: 'crescent'; x: number; z: number; facing: number }
  | { type: 'bladeGained'; bladeId: number; archetype: BladeArchetype; tier: BladeTier }
  /** `consumedId` equals `bladeId` when a full fan has no pair and souls raise one blade alone. */
  | { type: 'bladeMerged'; bladeId: number; consumedId: number; archetype: BladeArchetype; tier: BladeTier }
  /** A blade has reached the last tier; `first` of its family. */
  | { type: 'awaken'; bladeId: number; family: BladeArchetype; first: boolean }
  /** An awakened blade has struck there on its way along this unit vector, and its power is loose. */
  | { type: 'relic'; family: BladeArchetype; bladeId: number; x: number; z: number; dirX: number; dirZ: number }
  | { type: 'lock'; enemyId: number }
  | { type: 'volleyLaunch'; count: number; targetId: number }
  | { type: 'bladeLaunch'; bladeId: number; archetype: BladeArchetype }
  /** He has marked a foe for a blade, the `order`th of this volley, from 0. */
  | { type: 'mark'; bladeId: number; enemyId: number; order: number }
  /** He lets them go. */
  | { type: 'loosed'; count: number }
  /** A blade has struck the foe that bore its mark. */
  | { type: 'markStruck'; bladeId: number; enemyId: number; x: number; y: number; z: number }
  | { type: 'bladeImpact'; bladeId: number; archetype: BladeArchetype; x: number; y: number; z: number; radius: number }
  | { type: 'recallStart'; count: number }
  | { type: 'bladeReturn'; bladeId: number }
  | { type: 'recallCleave'; x: number; z: number; radius: number }
  /** The blades take up another formation. */
  | { type: 'formation'; formation: FormationId }
  /** The bell takes a blow that comes along this unit vector: the blade on that side rings, and everyone near reels back. */
  | { type: 'bellRing'; x: number; z: number; dirX: number; dirZ: number; radius: number; bladeId: number }
  /** It can take another. */
  | { type: 'bellReady' }
  | { type: 'wheelReady' }
  | { type: 'wheelForm'; x: number; z: number; count: number }
  /** Twice in every turn. */
  | { type: 'wheelTurn'; x: number; z: number }
  | { type: 'wheelRelease'; x: number; z: number; count: number }
  | { type: 'dash'; x: number; z: number; dirX: number; dirZ: number; duration: number }
  /** He steps on to a blade, and off it again. `shoots`: it goes on ahead without him. */
  | { type: 'rideStart'; bladeId: number; archetype: BladeArchetype; x: number; z: number; dirX: number; dirZ: number }
  | { type: 'rideEnd'; bladeId: number; x: number; z: number; dirX: number; dirZ: number; shoots: boolean }
  /** The last of those he called out has fallen. `unscathed`: he did not lose a drop of blood. */
  | { type: 'duelWon'; kind: EnemyKind; time: number; unscathed: boolean }
  /** The spirit crane joins him, sets out for somebody, and strikes. `guards`: that one was about to strike him from behind. */
  | { type: 'craneCome'; x: number; y: number; z: number }
  | { type: 'craneStoop'; enemyId: number; guards: boolean }
  | { type: 'craneStrike'; enemyId: number; x: number; y: number; z: number; dirX: number; dirZ: number; guards: boolean }
  /** One Flash: he sets off along this unit vector, through all of these, and will stand at the other point. */
  | { type: 'issen'; x: number; z: number; toX: number; toZ: number; dirX: number; dirZ: number; enemyIds: number[] }
  /** His sword is back in its sheath and the cut tells, on this many. */
  | { type: 'issenLand'; x: number; z: number; dirX: number; dirZ: number; count: number }
  /** His sword intent is full. */
  | { type: 'intentReady' }
  /**
   * A skill of the fist fighter or of the master of seals has come this far: see `STAGES` in their tables. He is at (x, z), it goes as
   * far as the other point, and `count` have felt it. For a quake it is the place where the ground broke. With `circle` it is about
   * that one, which lies at the other point and has so many beats to come.
   */
  | { type: 'act'; skill: SwordSkill | FistSkill | SealSkill; stage: number; x: number; z: number; toX: number; toZ: number; facing: number; family: BladeArchetype; count: number; circle?: { id: number; radius: number; left: number } }
  /** One of her three strokes has landed there, and how it was written. */
  | { type: 'stroke'; combo: 0 | 1 | 2; form: CutForm; x: number; z: number; toX: number; toZ: number; count: number }
  /** The wind of his hits is full, or the beats of her circles are enough; and souls have made them stronger, for the `force`th time. */
  | { type: 'blowsFull' }
  | { type: 'force'; force: number; x: number; z: number }
  /** He has asked for a skill that he cannot use now, and why. */
  | { type: 'refused'; slot: import('../slots').Slot; reason: Refusal }
  /** He raises his hand; the swords come out of the water; they become one over there; and it comes down. */
  | { type: 'myriad'; x: number; z: number }
  | { type: 'myriadRise'; x: number; z: number }
  | { type: 'myriadGather'; x: number; z: number; radius: number }
  | { type: 'myriadFall'; x: number; z: number; radius: number }
  | { type: 'dodge'; x: number; z: number }
  /** That dodge came at the last moment, and the pond goes still. */
  | { type: 'still'; x: number; z: number; duration: number }
  | { type: 'playerHit'; by: Bane; damage: number; dirX: number; dirZ: number; workshopMove?: import('./workshops/types').Move; workshopFoe?: import('./workshops/types').CraftFoe }
  | { type: 'playerHeal'; amount: number }
  /** The mail has taken this much of a blow, and has this much left. */
  | { type: 'mailStruck'; kept: number; left: number }
  | { type: 'playerDeath' }
  | { type: 'autoSlash'; enabled: boolean }
  | { type: 'enemySpawn'; enemyId: number; kind: EnemyKind; x: number; z: number; trait: EliteTrait | null }
  /** An attack is coming; it is released after `duration` seconds unless something interrupts it. */
  | { type: 'enemyWindup'; enemyId: number; attack: AttackId; x: number; z: number; duration: number }
  | { type: 'enemyAttack'; enemyId: number; attack: AttackId; x: number; z: number }
  /** An umbrella has run into a stone lantern, there, along this unit vector. */
  | { type: 'crash'; enemyId: number; x: number; z: number; dirX: number; dirZ: number }
  /** A toad has swallowed this many souls, and now holds `belly`; or they have come out again there, with interest. */
  | { type: 'swallow'; enemyId: number; x: number; y: number; z: number; souls: number; belly: number }
  | { type: 'spill'; enemyId: number; x: number; y: number; z: number; souls: number }
  /** Somebody who came through a gate has fallen there. It takes the soul back, and now holds this many. */
  | { type: 'claim'; enemyId: number; x: number; y: number; z: number; held: number }
  /** The rival, or one of its shadows, goes through everything on a strip in one step. */
  | { type: 'rivalCut'; x: number; z: number; facing: number; length: number; shadow: boolean }
  /** One of its blades leaves the fan, strikes the ground, or all of them set out for home. */
  | { type: 'fangLaunch'; x: number; z: number }
  | { type: 'fangLand'; x: number; z: number }
  | { type: 'fangRecall'; count: number; x: number; z: number }
  | { type: 'shoot'; x: number; y: number; z: number; kind: ProjectileState['kind'] }
  | { type: 'projectileEnd'; x: number; y: number; z: number; kind: ProjectileState['kind'] }
  /** His cut has sent bolts back, and one of them is gone: into somebody, or burnt out. */
  /** He raises his sword against a blow that is about to land. */
  | { type: 'guard'; x: number; z: number; facing: number; enemyId: number }
  /** It has met his sword at this point, and swings off to one side or the other. */
  | { type: 'parry'; perfect?: boolean; chain?: number; enemyId: number; attack: AttackId; x: number; z: number; facing: number; side: 0 | 1 }
  | { type: 'boltTurned'; perfect?: boolean; x: number; z: number; facing: number; count: number }
  | { type: 'returnEnd'; x: number; y: number; z: number; hit: boolean }
  /** The hands of a water ghost have come up there, whether he was in reach or not. */
  | { type: 'grasp'; enemyId: number; x: number; z: number }
  /** They have him, or he is free again: by a dash if `torn`, else because the ghost had to let go. */
  | { type: 'seized'; enemyId: number; x: number; z: number }
  | { type: 'freed'; enemyId: number; x: number; z: number; torn: boolean }
  /** One pull has cost him this much. */
  | { type: 'drain'; by: Bane; damage: number; x: number; z: number }
  /** A mountain breaker has thrown it out of the water. */
  | { type: 'dredge'; enemyId: number; x: number; z: number }
  | { type: 'groundImpact'; x: number; z: number; radius: number; hostile: boolean }
  /** The great bell has been hit along this unit vector. It sounds if it is `full`, and only clanks if not. */
  | { type: 'toll'; by: TollCause; full: boolean; x: number; z: number; dirX: number; dirZ: number }
  /** It has its voice back. */
  | { type: 'tollReady'; x: number; z: number }
  /** The boat of the dead comes out of the mist here. */
  | { type: 'ferryCome'; x: number; z: number }
  /** One of its lanterns has been cut down along this unit vector, `souls` come free, and so many still hang there. */
  | { type: 'lampCut'; lamp: number; x: number; y: number; z: number; dirX: number; dirZ: number; souls: number; left: number }
  /** The ferryman lifts his pole. It comes down after so many seconds. */
  | { type: 'poleLift'; x: number; z: number; duration: number }
  | { type: 'poleStrike'; x: number; z: number; radius: number }
  /** It has reached the far side, with so many lanterns. */
  | { type: 'ferryGone'; left: number }
  /** The ice breaks, freezes over again with so many foes in it, and has him by the feet as well. */
  | { type: 'iceBreak'; holeId: number; x: number; z: number; radius: number }
  | { type: 'iceSealed'; holeId: number; x: number; z: number; radius: number; caught: number }
  | { type: 'chilled'; x: number; z: number }
  /** This one is sealed in ice; and it has fallen like that, and bursts. */
  | { type: 'iced'; enemyId: number; x: number; z: number; duration: number }
  | { type: 'iceBurst'; enemyId: number; x: number; z: number; height: number }
  /** The leaves run ahead of the wind; and there it is. */
  | { type: 'windRise'; heading: number; duration: number }
  | { type: 'windBlow'; heading: number; duration: number }
  /** A whirl of leaves winds up, is set off by him, and falls apart. */
  | { type: 'whirl'; whirlId: number; x: number; z: number }
  | { type: 'whirlRuns'; whirlId: number; x: number; z: number; heading: number; duration: number }
  | { type: 'whirlSpent'; whirlId: number; x: number; z: number }
  /** The soldiers of the night come out of the mist here. */
  | { type: 'armyCome'; x: number; z: number; heading: number }
  /** The mallet is raised. The gong sounds after so many seconds; and now it does, and they look at him. */
  | { type: 'gongLift'; x: number; z: number; duration: number }
  | { type: 'gongSound'; x: number; z: number }
  /** He has stood still until they looked away, so many times by now; or he has not. */
  | { type: 'gazeHeld'; x: number; z: number; held: number }
  | { type: 'armyRoused'; x: number; z: number }
  | { type: 'spearThrow'; from: { x: number; z: number }; x: number; z: number; duration: number }
  | { type: 'spearFall'; x: number; z: number; radius: number }
  /** The one who leads them bows to him from here; and then they are gone. */
  | { type: 'armyBow'; x: number; z: number }
  | { type: 'armyGone'; held: number; seen: number }
  /** A shoot of bamboo breaks out of the ground. Something goes through a stalk, and what is above `at` will be down after so many seconds, `length` metres along this heading. */
  | { type: 'bambooRise'; stalkId: number; x: number; z: number }
  | { type: 'bambooCut'; stalkId: number; by: BambooCause; x: number; z: number; at: number; heading: number; length: number; lands: number }
  /** It is down, on this many. */
  | { type: 'bambooFall'; stalkId: number; by: BambooCause; x: number; z: number; heading: number; length: number; count: number }
  /** He has dashed past a stalk along this unit vector, and it throws him on. */
  | { type: 'bambooSpring'; stalkId: number; x: number; z: number; dirX: number; dirZ: number }
  /** A spider has hung a web here. A blade sticks in it; or it is torn, and so many blades come free, on their way to her if it was his doing. */
  | { type: 'webSpun'; webId: number; enemyId: number; x: number; z: number; heading: number }
  | { type: 'snared'; webId: number; bladeId: number; x: number; y: number; z: number; dirX: number; dirZ: number }
  | { type: 'webTorn'; webId: number; by: WebCause; x: number; z: number; heading: number; at: number; blown: 1 | -1; freed: number }
  /** He has walked into one, and it clings to him. */
  | { type: 'webbed'; x: number; z: number }
  /** The warden of a season draws a figure on the pond (the first as his sword goes in), and each strikes a moment later. */
  | { type: 'artDraw'; season: BiomeId; round: number; enemyId: number; x: number; z: number }
  | { type: 'artStrike'; season: BiomeId; x: number; z: number; figures: readonly TelegraphState[] }
  /** The dragon goes through the face of the water, on its way up or down. */
  | { type: 'splash'; x: number; z: number; up: boolean; size: number }
  /** Ribs come up in a ring, with a gap at this heading. They close after so many seconds, on somebody or on nobody, or fall down before that. */
  | { type: 'cageRise'; x: number; z: number; radius: number; gap: number; closes: number }
  | { type: 'cageShut'; x: number; z: number; radius: number; caught: boolean }
  | { type: 'cageFall'; x: number; z: number; radius: number }
  /** One of her tails goes out, and so many are left. */
  | { type: 'tailLost'; enemyId: number; left: number; x: number; y: number; z: number }
  /** A tail comes down on a strip. */
  | { type: 'lash'; x: number; z: number; facing: number; length: number; width: number }
  /** She goes into the mist. Where it clears, so many of her sit round the dais. */
  | { type: 'mazeRise'; x: number; z: number; count: number }
  /** One of them leaps, and strikes along a strip. */
  | { type: 'denLeap'; x: number; z: number; facing: number; length: number; width: number; real: boolean }
  /** His steel has found a shadow: it turns to fire that bursts after so many seconds. */
  | { type: 'shadeCut'; x: number; z: number; radius: number; duration: number }
  | { type: 'shadeBurst'; x: number; z: number; radius: number }
  /** His steel has found the fox herself, and all the others are gone. */
  | { type: 'foxFound'; enemyId: number; x: number; z: number }
  /** It spits water along a strip. */
  | { type: 'jet'; x: number; z: number; facing: number; length: number; width: number }
  /** A wall of water sets out. */
  | { type: 'billow'; x: number; z: number; dirX: number; dirZ: number }
  | { type: 'waveStart'; number: number; boss: boolean }
  | { type: 'waveClear'; number: number }
  | { type: 'bossSpawn'; enemyId: number; name: string; epithet: string }
  | { type: 'bossPhase'; phase: 2 }
  | { type: 'bossDefeated'; x: number; z: number }
  /** The boss of this wave is gone, and with it its season. */
  | { type: 'zoneClear'; number: number; nextBiome: BiomeId }
  | { type: 'rankUp'; index: number }
  | { type: 'offer'; lotuses: readonly Omit<LotusState, 'held'>[]; oath: Omit<PledgeState, 'held'> | null }
  | { type: 'sworn'; oath: OathId; x: number; z: number }
  | { type: 'blessing'; blessing: BlessingId; level: number; x: number; z: number }
  /** Two gifts wake what they hold together. */
  | { type: 'bond'; bond: BondId; x: number; z: number }
  /** Lightning leaps from one enemy, or from an awakened thunder sword, to the next. */
  | { type: 'thunder'; divine: boolean; fromX: number; fromY: number; fromZ: number; x: number; y: number; z: number }
  /** Lightning out of a storm strikes the pond. */
  | { type: 'skyfall'; x: number; z: number; radius: number }
  /** His sword has met a bolt out of the sky, and `laden` blows of his blades carry lightning now. */
  | { type: 'boltCaught'; x: number; z: number; great: boolean; laden: number }
  /** Clouds close over him: heaven tries him for his new rank, with so many bolts. */
  | { type: 'ordeal'; rank: number; bolts: number }
  /** The last of them has fallen. `flawless`: none has touched him. */
  | { type: 'ordealPassed'; rank: number; caught: number; bolts: number; flawless: boolean }
  /** During an eclipse the flame leaps from one lantern to another; `from` is -1 when it is first lit. */
  | { type: 'lightMoves'; from: number; to: number }
  /** The season and its omen change, from (x, z) outwards. `passage`: at the end of a zone rather than at someone's wish. */
  | { type: 'biome'; biome: BiomeId; omen: OmenId | null; x: number; z: number; passage: boolean };

export interface RunOptions {
  /** Read a pre-expansion save or train a pond encounter. Never comes from a board tape. */
  pondOnly?: boolean;
  /** Local climb from a previous release or a sandbox lesson. Never selected by leaderboard replay. */
  workshop?: import('./workshops/types').WorkshopOptions;
  seed?: number;
  biome?: BiomeId;
  arms?: ArmsId;
  /** The swordsman, unless it says otherwise. The trial of the day has no say in it. */
  calling?: CallingId;
  /** What holds from the first wave on: vows.ts. Never in the trial of the day, which is the same for everybody. */
  vows?: readonly OathId[];
}

/** Shortcuts for the automated browser check and the debug panel. They never run in normal play. */
export interface SimDebug {
  school(build: import('./schoolBuild').Build, effects: boolean): void;
  glass(): void;
  arts(): void;
  drill(pattern?: 'cleave' | 'leap' | 'barrage', formation?: FormationId): void;
  holdDashDirection(on: boolean): void;
  setInvulnerable(on: boolean): void;
  grantBlade(archetype: BladeArchetype, tier: BladeTier): void;
  /** Clears the field and jumps to the given wave. Every fifth is a boss. */
  gotoWave(number: number): void;
  spawn(kind: EnemyKind, x: number, z: number, trait?: EliteTrait): number;
  hurtBoss(fraction: number): void;
  /** Opens three lotuses at once. */
  offer(oath?: OathId): void;
  /** The spirit crane comes at once, without a boss having fallen. */
  callCrane(): void;
  /** Takes the soul of a lord into his service, rested. */
  takeLord(kind: LordKind): void;
  bless(blessing: BlessingId): void;
  swear(oath: OathId): void;
  /** Hangs an omen over the current season, or takes it away. */
  omen(id: OmenId | null): void;
  /** Heaven tries him at once, as it would for this rank. */
  ordeal(rank: number): void;
}

export interface Sim {
  /** Live state. Read it, never write to it. Array contents are replaced as entities come and go. */
  readonly state: SimState;
  /** Advances exactly one tick of TICK seconds. */
  step(input: PlayerInput): void;
  /** Returns the events since the last call, oldest first, and clears them. */
  /** Optionally transfer an empty, caller-owned array for the following tick. */
  drainEvents(reuse?: GameEvent[]): GameEvent[];
  startRun(options?: RunOptions): void;
  /** Begins a duel with a foe out of the book, in the season that reigns. */
  startDuel(kind: EnemyKind, seed?: number): void;
  /** Whoever is asked for stands there, the swordsman if nobody is. */
  toTitle(calling?: CallingId): void;
  /** Opens a page of the record. `acting`: the foe on it shows what it can do. Any run is over. */
  show(exhibit: Exhibit, acting: boolean): void;
  /** Changes the scenery only; the wave in progress carries on. */
  setBiome(biome: BiomeId): void;
  readonly debug: SimDebug;
}
