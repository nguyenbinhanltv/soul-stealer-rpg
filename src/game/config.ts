/** Tuning values shared by the simulation, the views and the HUD. */
import { Math } from './exact';
import type { ArmsId, BiomeId, BladeArchetype, BladeTier, BlessingId, BondId, CallingId, CutForm, EnemyKind, FormationId, LordKind, OathId, OmenId } from './types';

export const TICK = 1 / 60;

export const ARENA = {
  /** The ronin and every enemy stay inside this circle. */
  radius: 15,
  /** Enemies rise from the water between these distances from the centre. */
  spawnMin: 9,
  spawnMax: 14,
} as const;

/**
 * The eight stone lanterns standing in the pond. They block movement and bolts.
 * scripts/blender/models/diorama.py places anchor_lantern_01..08 by the same rule.
 */
export const LANTERNS: readonly { x: number; z: number; radius: number }[] = Array.from({ length: 8 }, (_, i) => {
  const angle = Math.PI / 8 + (i * Math.PI) / 4;
  return { x: Math.sin(angle) * 8.2, z: Math.cos(angle) * 8.2, radius: 0.5 };
});

/** Hồng Chung, the great bell at the head of the stepping stones, between two lanterns. */
export const TOLL = {
  name: 'Hồng Chung',
  meaning: 'Great bell',
  /** Where it hangs, and the room that its rack takes up. scripts/blender/models/bell.py builds it round its own middle. */
  x: 8.4,
  z: -0.3,
  radius: 0.9,
  /** Metres from his middle to his shoulder. */
  shoulder: 0.4,
  /** Seconds of fighting until it has its voice back. */
  rest: 32,
  /** Metres a second at which the toll goes over the water, and how far. */
  speed: 15,
  reach: 25,
  /** How long whoever hears it reels, how hard it shakes the balance of a boss, and how long it rings in their ears. */
  reels: 1.5,
  poise: 30,
  lasts: 4,
  /** What each of those who fall meanwhile leaves on top. */
  souls: 1,
} as const;

/** Everything that stops bodies and bolts. */
export const OBSTACLES: readonly { x: number; z: number; radius: number }[] = [...LANTERNS, TOLL];

export const PLAYER = {
  radius: 0.4,
  maxHp: 120,
  speed: 6.4,
  accel: 60,
  dashSpeed: 25,
  dashDuration: 0.2,
  dashInvuln: 0.3,
  dashCooldown: 0.85,
  hurtInvuln: 0.7,
} as const;

/** Linh Hạc: a crane that watches his back from the fall of his first boss on. */
export const CRANE = {
  name: 'Linh Hạc',
  meaning: 'Spirit crane',
  /** Where it sets out, in metres: beside him, just outside the picture, and above the pond. */
  comes: { aside: 13, height: 5.4 },
  /** It keeps to this circle round him: wide enough never to hide him, and low enough never to leave the picture. */
  circle: { radius: 4.7, height: 3.4, bob: 0.25 },
  /** Metres per second as a rule and at most, and radians per second. */
  speed: 5.6,
  hurries: 15,
  turn: 2.3,
  /** Cosine of the angle from which on somebody counts as behind him. */
  eye: 0.2,
  /** How fast it comes down, the seconds that takes at least and at most, what it wants to be early by, and how far away its own prey may be. */
  stoop: { speed: 26, least: 0.3, most: 0.55, spare: 0.05, range: 12 },
  /** One that is struck reels, unless it is a boss. */
  strike: { damage: 42, push: 5, stagger: 1, poise: 12 },
  /** Seconds until it is up again, from there until it can stoop again, and until it looks for prey of its own. */
  rises: 0.8,
  rest: 5,
  patience: 2.5,
} as const;

/**
 * Luận Kiếm: a foe out of the book, fought alone and against the clock. How many of them rise at once, as strong as in which wave,
 * and the seconds in which a good fight is over. The blades are always these.
 */
export const DUEL = {
  name: 'Luận Kiếm',
  meaning: 'Crossing swords',
  blades: [
    ['slash', 3],
    ['pierce', 3],
    ['crush', 3],
  ],
  foes: {
    husk: { count: 14, wave: 17, par: 11 },
    wisp: { count: 5, wave: 16, par: 9 },
    kasa: { count: 5, wave: 16, par: 9 },
    brute: { count: 3, wave: 11, par: 5 },
    gate: { count: 1, wave: 15, par: 22 },
    warden: { count: 1, wave: 8, par: 32 },
    toad: { count: 4, wave: 15, par: 14 },
    spider: { count: 3, wave: 16, par: 14 },
    mada: { count: 4, wave: 18, par: 6 },
    rival: { count: 1, wave: 6, par: 46 },
    dragon: { count: 1, wave: 6, par: 40 },
    giant: { count: 1, wave: 6, par: 40 },
    fox: { count: 1, wave: 6, par: 40 },
  },
} as const satisfies { name: string; meaning: string; blades: readonly (readonly [BladeArchetype, BladeTier])[]; foes: Record<EnemyKind, { count: number; wave: number; par: number }> };

/** Ngự Kiếm Phi Hành: he holds on to the dash, and rides the best blade at his side. */
export const RIDE = {
  name: 'Ngự Kiếm Phi Hành',
  meaning: 'Riding the sword',
  /** Seconds the blade carries him at most, and at least once he has stepped on to it. */
  lasts: 2.2,
  least: 0.22,
  /** Metres per second, the share of that at which he sets off, and the seconds until he is at full speed. */
  speed: 13,
  sets: 0.7,
  gathers: 0.3,
  /** Radians per second. */
  turn: 4.4,
  /** Metres: how long the blade grows under his feet, how high it flies, and where on it he stands, as a share from grip to point. */
  length: 2.3,
  height: 0.42,
  stands: 0.44,
  /** What those in his way feel: a share of the blow of that blade. */
  ram: { reach: 0.75, harm: 1, push: 8, stagger: 0.4 },
  /** The blade on its own, after he has leapt off. */
  dart: { speed: 32, range: 10, harm: 2, push: 6, stagger: 0.4 },
} as const;

export const SLASH = {
  /** Auto-slash starts when an enemy's edge is this close. */
  triggerRange: 2.2,
  range: 2.6,
  halfAngle: 1.3,
  damage: 15,
  comboMul: [1, 1.1, 1.65],
  /** Seconds per slash at attack speed 1. */
  duration: [0.4, 0.4, 0.52],
  /** Point in the slash at which it lands, as a fraction of its duration. */
  hitAt: 0.34,
  critChance: 0.12,
  critMul: 2,
  /** Playing without auto-slash is harder, so a held burst swings faster and hits harder. */
  burstSpeed: 1.25,
  burstDamage: 1.3,
} as const;

/** Tam Thức: his step decides what becomes of the third cut. */
export const TAM_THUC = { name: 'Tam Thức', meaning: 'Three forms', rule: 'Your third cut follows your step: in, out or aside' } as const;

export interface FormSpec {
  /** Metres it reaches, and either how wide it opens to both sides or half the width of a straight strip. */
  range: number;
  halfAngle: number;
  halfWidth: number;
  /** Times the damage of a first slash. */
  damage: number;
  push: number;
  stagger: number;
  /** Metres per second along the cut with which he goes with it until it lands. */
  stride: number;
}

export const FORMS: Record<CutForm, FormSpec> = {
  fall: { range: SLASH.range, halfAngle: SLASH.halfAngle, halfWidth: 0, damage: SLASH.comboMul[2], push: 5, stagger: 0, stride: 0 },
  /** Xuyên Vân, through the clouds. */
  thrust: { range: 4.6, halfAngle: 0, halfWidth: 0.55, damage: 1.6, push: 7.5, stagger: 0.25, stride: 6 },
  /** Hồi Phong, the returning wind. */
  whirl: { range: 3, halfAngle: 3.15, halfWidth: 0, damage: 1.4, push: 6.5, stagger: 0.3, stride: -5.5 },
  /** Thăng Long, the rising dragon. */
  rise: { range: 2.8, halfAngle: 1.05, halfWidth: 0, damage: 1.5, push: 1.6, stagger: 0, stride: 0 },
};

/**
 * Huyền Nguyệt, the skill on Q. Frames and lengths are those that it has in the open world (src/world/crafts/sword.ts), and
 * tests/moon.test.ts compares the two. What it takes, shakes and throws is the Tower's own. A frame is a tick, counted from the press.
 */
export const HUYEN_NGUYET = {
  name: 'Huyền Nguyệt',
  meaning: 'Dark moon',
  lasts: 28,
  opens: 16,
  /** From when on a dash ends it. */
  frees: 18,
  rests: 330,
  /** Metres to somebody it is for, and how far off it opens with nobody there. Beyond `cone`, in radians, nobody draws it off the way he steers. */
  far: 6,
  ahead: 4,
  cone: 0.7,
  /** The one he has picked himself is worth so many metres. */
  picked: 3,
  /** Metres from its middle to either horn, and half the width of the cut between them. */
  wide: 2.1,
  deep: 0.5,
  /** Frames for which it hangs, and the metres from him at which it does not hold any more. */
  hangs: 240,
  holds: 12,
  /** Shutting it: frames until its horns meet and those that his hand takes, and how far round its middle. */
  shut: { closes: 12, lasts: 20, radius: 1.65 },
  /** Times the damage of a first slash. */
  cut: { damage: 1, push: 1.6, stagger: 0.25, poise: 3 },
  close: { damage: 1.5, push: 0, stagger: 0.55, poise: 6 },
  /** How far it has come, as an `act` tells it. The numbers are those of the open world. */
  stages: { begins: 0, opens: 1, called: 2, shuts: 3, fades: 4 },
} as const;

/** Xuyên Vân as a skill of its own, the same thrust at its full length with him behind it. The open world still has it, for a server
 * without the skills that keep his feet where they are. */
export const THRUST = {
  name: 'Xuyên Vân',
  meaning: 'Through the clouds',
  /** Seconds until he leaves, from when on it hurts, until he is there, from when on a dash ends it, and all of it. */
  leaves: 8 * TICK,
  bites: 10 * TICK,
  arrives: 15 * TICK,
  frees: 18 * TICK,
  lasts: 31 * TICK,
  /** Seconds until he can do it again. */
  rests: 5.5,
  /** Metres he goes, and half the width of the line. Beyond `cone`, in radians, nobody draws him off the way he steers. */
  length: 4.6,
  halfWidth: 0.55,
  cone: 0.7,
  /** Times the damage of a first slash. */
  damage: 1.4,
  push: 2.4,
  stagger: 0.25,
} as const;

/** Trùng Lãng: whoever is struck hard enough flies across the water and takes others along. */
export const TRUNG_LANG = { name: 'Trùng Lãng', meaning: 'Wave upon wave', rule: 'Whoever you send flying knocks over the next' } as const;

export const HURL = {
  /** Knockback speed from which somebody flies, and at which it stands again; the water slows it at this rate. */
  from: 4.9,
  until: 1.5,
  drag: 3,
  /** Collisions in one wave, all in all. */
  most: 3,
  /** Metres between two bodies that count as touching, and how squarely one has to meet the other (1: head on). */
  slack: 0.3,
  square: 0.2,
  /** What it does to the first one struck, times the power of the blades, how much more to each after that, and which share of it to the one that flies. */
  damage: 28,
  swells: 0.4,
  own: 0.5,
  poise: 8,
  stagger: 0.6,
  /** Seconds before it can be knocked over again in the middle of whatever it does. */
  rest: 2,
  /** Shares of its speed that it hands on and that it keeps. */
  passes: 0.95,
  keeps: 0.5,
  /** Against a lantern: how much worse that is, how long it reels, and how fast it comes back. */
  stone: 1.5,
  reels: 1.1,
  rebound: 1.6,
} as const;

/** Whoever the rising dragon throws: how high, how long they are in the air, how long they reel in all, and how long before it can happen to them again. */
export const TOSS = { height: 1.35, lasts: 0.62, reels: 0.95, rest: 3 } as const;

/** Cư Hợp: left alone and standing still, he takes the sword home, and the first cut from there is like no other. */
export const IAIDO = {
  name: 'Cư Hợp',
  meaning: 'Drawn cut',
  /** Metres to the edge of the closest enemy that leave him in peace, seconds until he begins, and those it takes. */
  clear: 4.4,
  settles: 0.5,
  sheathes: 1.1,
  /** He draws as soon as an edge is this close; the cut reaches further, and wide to both sides. */
  trigger: 3,
  range: 4.1,
  halfAngle: 1.4,
  /** Seconds at attack speed 1, and the point at which it lands, as a fraction of them. */
  lasts: 0.56,
  hitAt: 0.23,
  /** Times the damage of a first slash, and always critical. Whoever survives it reels, open to One Flash. */
  damage: 2.6,
  push: 4,
  stagger: 0.9,
  poise: 10,
} as const;

/** Đẩu Chuyển Tinh Di: fire that meets his cut flies back to whoever spat it. */
export const DIPPER = {
  name: 'Đẩu Chuyển Tinh Di',
  meaning: 'The Dipper turns',
  /** He turns to the bolt that will be upon him within this many seconds, and draws at it if his sword is home. */
  notice: 0.5,
  /** The blade goes on turning bolts for this long after the cut has landed. */
  sweep: 0.12,
  /** On its way back: metres per second, radians per second it can still turn, and seconds it burns. */
  speed: 17,
  homing: 5,
  lasts: 2.4,
  /** Times the damage of a first slash, always critical, and what it does to the poise of a boss. */
  damage: { wisp: 2.2, lantern: 0.7, skull: 2, foxfire: 1.2 },
  poise: { wisp: 14, lantern: 3, skull: 8, foxfire: 5 },
  push: 5,
  stagger: 0.9,
  /** At least this share of its life goes when a wisp is struck by fire. */
  snuffs: { plain: 1, elite: 0.5 },
} as const;

/** Phản Kiếm: a blow that meets his sword at the right moment is turned aside, and whoever dealt it reels. */
export const PARRY = {
  name: 'Phản Kiếm',
  meaning: 'Answering blade',
  /** A press counts if the blow is due within `notice` seconds. The picture gives a sign `shows` seconds ahead. */
  notice: 0.28,
  shows: 0.5,
  /** A press counts only after this many seconds without one. */
  calm: 0.4,
  /** Seconds the sword stays up, and those it takes to swing aside with a blow. */
  holds: 0.32,
  lasts: 0.34,
  /** His next slash is the third cut if it comes within this time. */
  answer: 0.5,
  /** Metres in front of him where the blades meet, and how fast he is pushed back. */
  reach: 0.95,
  recoil: 2.6,
  /** Times the damage of a first slash, always critical, and the seconds for which whoever dealt the blow reels. */
  damage: 1.2,
  push: 5,
  stagger: 1.15,
  /** What it does to the balance of a boss: the more, the heavier and rarer the blow. */
  poise: { cut: 20, iai: 30, bite: 34, cleave: 45, gnaw: 45, sweep: 55 },
  fervor: 0.05,
} as const;

/** The katana answers to the blades behind it: every tier in the fan beyond the first two adds this share to its damage. */
export const RESONANCE = 0.09;

export const MAX_BLADES = 6;
export const MAX_TIER: BladeTier = 5;

export interface BladeSpec {
  name: string;
  meaning: string;
  /** Grip to point in metres, before TIER_SCALE. Matches the models in scripts/blender/models/blades.py. */
  length: number;
  damage: number;
  /** Launch speed in metres per second. */
  speed: number;
  /** Hit radius around the blade in flight. */
  reach: number;
  /** Area damage where it lands; 0 for none. */
  impactRadius: number;
  /** Seconds a struck enemy is staggered. */
  stagger: number;
}

export const BLADES: Record<BladeArchetype, BladeSpec> = {
  slash: { name: 'Nguyệt Đao', meaning: 'Moon sabre', length: 1.15, damage: 20, speed: 24, reach: 1.15, impactRadius: 0, stagger: 0.15 },
  pierce: { name: 'Kinh Lôi', meaning: 'Thunder sword', length: 1.5, damage: 30, speed: 36, reach: 0.7, impactRadius: 0, stagger: 0.2 },
  crush: { name: 'Phá Sơn', meaning: 'Mountain breaker', length: 1.2, damage: 34, speed: 18, reach: 0.9, impactRadius: 2.6, stagger: 0.7 },
};

/** Damage and size by tier, index 0 unused. A merged blade is a little stronger than the two that made it. */
export const TIER_DAMAGE = [0, 1, 2.1, 4.3, 8.8, 18] as const;
export const TIER_SCALE = [0, 1, 1.06, 1.14, 1.22, 1.34] as const;

export const VOLLEY = {
  aimTime: 0.28,
  /** Delay between consecutive blades leaving the fan. */
  stagger: 0.06,
  /** Blades come back on their own after this long in the field. */
  autoRecall: 2.6,
  recallMul: 1.35,
  /** With at least this many blades returning, the last one triggers a cleave around the ronin. */
  cleaveMinBlades: 3,
  cleaveRadius: 3.8,
  cleaveDamage: 26,
  cooldown: 2.2,
  lockRange: 13,
} as const;

/**
 * Kiếm Chỉ: he holds on to the volley instead of letting it go, points two fingers, and marks a foe for every blade.
 * The blades have not left yet when it begins, so a tap loses nothing.
 */
export const POINT = {
  name: 'Kiếm Chỉ',
  meaning: 'Sword fingers',
  after: 0.2,
  /** Seconds from one mark to the next, and how long he can hold them at most. */
  gap: 0.13,
  most: 2.6,
  /** How much more a blade does to the foe that bears its mark. */
  force: 1.5,
  /** Seconds between two of them leaving. */
  stagger: 0.05,
} as const;

/** Kiếm Trận: he can change at any time how his blades stand, and each formation has a volley of its own. */
export const FORMATION_ORDER: readonly FormationId[] = ['peacock', 'bell', 'geese'];
export const FORMATIONS: Record<FormationId, { name: string; meaning: string; rule: string }> = {
  peacock: { name: 'Khổng Tước', meaning: 'Peacock', rule: 'All blades strike one enemy, each harder than the last' },
  bell: { name: 'Kim Chung', meaning: 'Golden bell', rule: 'Once closed, the ring takes a blow for you. Each blade finds its own prey' },
  geese: { name: 'Nhạn Hành', meaning: 'Wild geese', rule: 'You run faster. The blades sweep side by side' },
};

/** On the way out every blade does this much more to an enemy for each one that has struck it before in the same volley. */
export const PEACOCK = { gather: 0.1 } as const;

/**
 * With at least `needs` blades around him the bell closes in `close` seconds. Then it takes a whole blow, throws back whoever stands
 * within `reach`, and rests. Every volley opens it, so to be safe he has to hold his blades back.
 */
export const BELL = {
  needs: 2,
  close: 1.5,
  rest: 12,
  /** He cannot be hurt for this long afterwards, so that one attack is one blow. */
  cover: 0.35,
  reach: 3.2,
  damage: 24,
  push: 10,
  stagger: 0.6,
  poise: 10,
  /** Radians per second, and the delay between one blade leaving it and the next. */
  turn: 0.8,
  gap: 0.04,
} as const;

/**
 * He runs this much faster. The blades leave together, fly `range` metres at this speed and shove what they cut. They keep `lane` metres
 * apart to sweep a crowd, and close up to `close` metres for a lone enemy.
 * None of them turns after its prey, so they cut deeper: `edge` times their usual damage, and a heavy blade, which also comes down at the end, `heavy` times.
 */
export const GEESE = { haste: 1.1, range: 9.5, speed: 21, lane: 1.1, close: 0.45, push: 2.4, edge: 1.2, heavy: 0.9 } as const;

/**
 * Tương Khắc: every family of flying blades undoes what some enemies are made of. There it cuts `edge` times as deep and leaves a
 * wound that never closes.
 */
export const COUNTER = {
  name: 'Tương Khắc',
  edge: 1.25,
  /** Souls that a husk gives up on top of its own, once a sabre has loosened them. */
  souls: 1,
  /** Torn paper is flung back. A wisp is dazed for this long and cannot spit for a while; how long an umbrella reels, see RUSH. */
  push: 6,
  daze: 0.9,
  hush: 2,
  /** How much deeper every blow goes into stone that is cracked all over, and how long a brute staggers when the last crack opens. */
  crack: 0.36,
  collapse: 1.8,
} as const;

export const COUNTERS: Record<BladeArchetype, { name: string; meaning: string; rule: string }> = {
  slash: { name: 'Nhiếp Hồn', meaning: 'Soul harvest', rule: 'Moon sabres cut souls loose, even out of a belly' },
  pierce: { name: 'Liệt Chỉ', meaning: 'Torn paper', rule: 'Thunder swords tear paper, whatever it is about to do' },
  crush: { name: 'Toái Thạch', meaning: 'Broken stone', rule: 'Breakers crack stone and shells: every blow goes deeper' },
};

/** The family that undoes an enemy, and how many wounds of that kind there is room for. His own reflection has no such weakness. */
export const UNDOING: Record<EnemyKind, { by: BladeArchetype | null; most: number }> = {
  husk: { by: 'slash', most: 1 },
  wisp: { by: 'pierce', most: 3 },
  kasa: { by: 'pierce', most: 3 },
  toad: { by: 'slash', most: 2 },
  spider: { by: 'crush', most: 2 },
  mada: { by: 'slash', most: 2 },
  brute: { by: 'crush', most: 3 },
  gate: { by: 'crush', most: 4 },
  warden: { by: 'crush', most: 10 },
  dragon: { by: 'pierce', most: 8 },
  giant: { by: 'slash', most: 8 },
  fox: { by: 'pierce', most: 8 },
  rival: { by: null, most: 0 },
};

/**
 * Thần Binh: at the last tier a flying blade awakens to a power of its own. Each family lets its power loose once in every volley, where
 * the first of its awakened blades strikes, and every further one of them makes it stronger by the share `more`.
 */
export const RELIC = { name: 'Thần Binh', meaning: 'Divine weapon', more: 0.3 } as const;

export const RELICS: Record<BladeArchetype, { name: string; meaning: string; rule: string }> = {
  slash: { name: 'Thủy Nguyệt', meaning: 'Moon in the water', rule: 'Where the moon sabre strikes, a moon rises and draws them in' },
  pierce: { name: 'Thiên Lôi', meaning: 'Heaven’s thunder', rule: 'The thunder sword calls lightning that leaps to all around it' },
  crush: { name: 'Thái Sơn', meaning: 'Mount Tai', rule: 'Where the mountain breaker lands, peaks burst from the pond' },
};

/** Damage is a share of that of the blade. The moon cuts everyone within `radius` every `beat` seconds, and draws in light enemies from `draw` metres. */
export const MOON = { radius: 2.5, lasts: 2.1, beat: 0.3, damage: 0.2, draw: 5.2, pull: 2.6, poise: 2 } as const;
/** Lightning leaps from the sword to the closest enemies within `reach`. */
export const HEAVEN = { reach: 5.5, most: 8, damage: 0.5, push: 2, stagger: 0.3, poise: 12 } as const;
/** The ridge runs on in the direction of the blow and throws everyone aside. */
export const PEAKS = { length: 6.6, halfWidth: 1.15, speed: 22, damage: 0.7, push: 8, stagger: 0.8, poise: 18 } as const;

/** Kiếm Luân: with enough fervor the blades form a wheel around the ronin, then each hunts prey of its own. */
export const WHEEL = {
  name: 'Kiếm Luân',
  meaning: 'Blade wheel',
  /** Fervor from which it can be formed, and below which the chance lapses again. */
  ready: 0.5,
  lapses: 0.3,
  /** Fervor it burns per second, on top of the usual drain. */
  burn: 0.22,
  /** Seconds before it may be let go, and after which it ends in any case. */
  shortest: 0.7,
  longest: 7,
  /** Distance of the grips from the hub, and how far the edges cut. */
  radius: 2,
  reach: 3.5,
  /** Radians per second at full speed. */
  spin: 8.5,
  /** An enemy is cut at most this often, each time by this share of the damage of all blades together. */
  beat: 0.2,
  damage: 0.4,
  poise: 2,
  /** Light enemies this close are drawn in at this speed. */
  draw: 7,
  pull: 2.4,
  /** Delay between consecutive blades leaving it. */
  stagger: 0.05,
} as const;

/**
 * Kiếm Ý: what skill leaves in him, as opposed to what souls do. It lasts for as long as the run, and each
 * deed adds this share of a full one.
 */
export const INTENT = {
  name: 'Kiếm Ý',
  meaning: 'Sword intent',
  gains: { issen: 0.12, still: 0.15, bell: 0.1, freed: 0.1, undone: 0.05, turned: 0.05, parry: 0.06, counter: 0.02, crescent: 0.05, cleave: 0.035, soul: 0.003, gate: 0.15, held: 0.07, bow: 0.15 },
  /** Seconds a key pressed too early still counts. */
  buffer: 0.35,
} as const;

/** Vạn Kiếm Quy Tông: with a full intent, every sword in the pond answers him. All times are seconds from the raising of his hand. */
export const MYRIAD = {
  name: 'Vạn Kiếm Quy Tông',
  meaning: 'Ten thousand swords return to one',
  /** They come out of the water. Until then his enemies stand in awe. */
  rises: 0.75,
  /** Everyone this close is struck on every other beat, by this share of the damage of all his blades. */
  rain: { from: 1.15, beats: 8, every: 0.2, reach: 15, damage: 0.45, push: 1.2, stagger: 0.2, poise: 5 },
  /** They leave their prey and become one, over a place that is settled a little later. Then it comes down. */
  gathers: 2.75,
  settles: 3.2,
  falls: 3.45,
  /** He lowers his hand, and can dash again from the last blow on. */
  ends: 4.05,
  /** All of `damage` in the middle, and `edge` of that at the rim. */
  great: { radius: 4.6, damage: 3, edge: 0.45, push: 9, stagger: 1.5, poise: 60 },
} as const;

/** Tĩnh Thủy: a dodge at the last moment stills the pond, and with it every enemy. */
export const STILL = {
  name: 'Tĩnh Thủy',
  meaning: 'Still water',
  /** The dash must have begun at most this many seconds before the blow. */
  window: 0.18,
  /** How long it lasts, and the part at its end in which the pond wakes up. */
  lasts: 1.7,
  waking: 0.3,
  /** Seconds from one to the next. */
  rest: 6,
  /** Enemies take one step in this many ticks. */
  span: 4,
} as const;

/** Nhất Thiểm: a dash at an enemy that reels becomes one cut from the sheath, and he comes to a stand behind it. */
export const ISSEN = {
  name: 'Nhất Thiểm',
  meaning: 'One flash',
  /** Metres to the edge of whoever it is meant for, and how far off the line of the dash they may stand, in radians: with a direction, and without. */
  reach: 5.4,
  cone: 0.75,
  wide: 1.6,
  /** Seconds until he goes, those he takes to go through them, and when the cut tells. */
  draw: 0.07,
  pass: 0.11,
  lands: 0.36,
  lasts: 0.52,
  /** Seconds afterwards in which he still cannot be hurt. */
  cover: 0.12,
  /** Metres he stands beyond their edge, and how far to the side of his way others who reel are cut as well. */
  beyond: 1.7,
  width: 0.8,
  /** Damage before his strength, and the least it takes as a share of full health. Everyone else it fells. */
  damage: 60,
  share: { boss: 0.05, gate: 0.2, elite: 0.3, brute: 0.4 },
  push: 3,
  /** Fervor for each of them. */
  fervor: 0.04,
} as const;

/** Đoạn Hồn: a lord whose strength is spent goes down on his knees and waits for the last stroke. */
export const LAST = {
  name: 'Đoạn Hồn',
  meaning: 'The last stroke',
  /** Seconds he waits. If nobody comes for him, he falls by himself. */
  waits: 5,
  /** Metres to his edge from which a dash becomes the stroke. */
  reach: 9,
  /** Souls that it frees on top of his own. */
  souls: 8,
} as const;

/**
 * Hộ Pháp: a lord who has fallen by the last stroke serves him from then on. One Flash calls one of them, in turn, and he does what he is
 * known for once: the warden sweeps the pond, the reflection goes through a whole crowd, the dragon hunts through it, the giant claps on it,
 * the fox sends a fire after each of them.
 * `sees`: metres from the ronin within which there has to be somebody, or he does not come; there he looks for the thick of them, that wide.
 * Damage is that before his strength. Like One Flash it fells the lesser, and takes at least a `share` of full health from the others.
 */
export const GUARD = {
  name: 'Hộ Pháp',
  meaning: 'The guardian',
  /** Seconds from one call to the next, for one lord, two, three, four and all five, and from the moment a soul is his. */
  rest: [20, 16, 13, 11, 10],
  settles: 4,
  /** A lord counts for this many when they look for the thick of it. */
  lordly: 4,
  warden: {
    name: 'Khai Sơn',
    meaning: 'Opens the mountain',
    sees: 6.5,
    /** Metres behind the ronin at which he rises. */
    behind: 1.5,
    strikes: 0.62,
    lasts: 1.4,
    reach: 8,
    halfAngle: 1.15,
    blow: { damage: 130, push: 11, stagger: 1, poise: 34 },
    share: { boss: 0.05, gate: 0.25, elite: 0.4, brute: 0.5 },
  },
  rival: {
    name: 'Thập Bộ',
    meaning: 'Ten steps',
    sees: 6.5,
    halfAngle: 0.7,
    /** It goes through the first after this long, and through another every so often, if there is one so close to where it stands. */
    starts: 0.24,
    every: 0.1,
    most: 6,
    leap: 6.5,
    /** Those who stand this close to each other are a crowd. */
    crowd: 4,
    beyond: 1.1,
    /** With nobody else left it draws a star through one who endures it. Each cut after the first is worth this much of it. */
    again: 0.3,
    /** Seconds after the last of them until its sword is home, and all of them are struck at once. */
    lands: 0.32,
    lasts: 0.6,
    blow: { damage: 120, push: 2.5, stagger: 1.2, poise: 30 },
    share: { boss: 0.03, gate: 0.12, elite: 0.2, brute: 0.25 },
  },
  dragon: {
    name: 'Long Đằng',
    meaning: 'The dragon leaps',
    sees: 12,
    halfAngle: 0.7,
    /** It comes out of the water so far behind him, leaps over his head, and goes after them at this speed. */
    behind: 6,
    speed: 14,
    turn: 5.2,
    over: 3,
    hunts: 0.9,
    deep: -2.4,
    /** Seconds until it is down with them, until it dives, and until its head is gone. */
    down: 0.75,
    dives: 2.1,
    lasts: 2.5,
    width: 1.4,
    /** Once its head is this far from one who has endured it, it may come back for him. */
    returns: 2.6,
    blow: { damage: 95, push: 5, stagger: 0.9, poise: 26 },
    share: { boss: 0.03, gate: 0.12, elite: 0.2, brute: 0.25 },
  },
  giant: {
    name: 'Hợp Chưởng',
    meaning: 'Palms together',
    sees: 6.5,
    halfAngle: 0.7,
    /** He gets up behind the ronin, only this share of his real size, and claps on the thickest of them. Until `aims` his hands follow it. */
    behind: 2.6,
    size: 0.6,
    aims: 0.5,
    strikes: 0.78,
    lasts: 1.7,
    /** Everybody this close to where his palms meet is drawn in between them. */
    radius: 3.3,
    blow: { damage: 130, push: 9, stagger: 1.2, poise: 34 },
    share: { boss: 0.05, gate: 0.25, elite: 0.4, brute: 0.5 },
  },
  fox: {
    name: 'Cửu Hỏa',
    meaning: 'Nine fires',
    sees: 8,
    halfAngle: 0.7,
    /** She sits down behind him. A fire leaves each of her tails, one after the other, and takes this long to whomever it is meant for. */
    behind: 1.7,
    fires: 9,
    starts: 0.42,
    every: 0.075,
    flies: 0.3,
    lasts: 1.75,
    /** What one of them does. */
    blow: { damage: 46, push: 2, stagger: 0.35, poise: 5 },
    share: { boss: 0.006, gate: 0.03, elite: 0.06, brute: 0.08 },
  },
} as const;

/** Phệ Hồn Trảm: once souls have filled the katana's edge, the finishing cut lets them fly as a crescent. */
export const CRESCENT = {
  name: 'Phệ Hồn Trảm',
  meaning: 'Soul-devouring cut',
  /** Souls that fill the edge. */
  souls: 12,
  /** Metres per second, how far it flies, and half its width. */
  speed: 21,
  range: 13,
  halfSpan: 1.9,
  damage: 110,
  push: 7,
  stagger: 0.5,
  poise: 8,
} as const;

/** After some waves three lotuses open, and he takes the gift of the one he stands in. */
export const OFFER = {
  /** The waves of a zone they open before. The very first of a run has none. */
  before: [1, 2, 4],
  /** The offer is made around a point at most this far from the middle of the pond. */
  within: 3,
  /** How far from it the lotuses stand: the middle one, and those at the sides at this angle. */
  middle: 2.9,
  reach: 3.5,
  angle: 1.05,
  /** Seconds after which they can be entered, and after which they close by themselves. */
  opens: 0.9,
  closes: 15,
  /** How close he has to stand to the middle of one, and for how long: longer than it takes to run across. */
  radius: 1.1,
  hold: 0.45,
  /** Seconds from the choice to the next wave. */
  after: 2,
} as const;

/** Each gift can be received this many times and grows every time. */
export const MAX_BLESSING = 3;
/** Twins side by side. */
export const BLESSING_ORDER: readonly BlessingId[] = ['gale', 'thunder', 'moons', 'swords', 'mirror', 'ember', 'lotus', 'bones'];

export interface BlessingSpec {
  name: string;
  meaning: string;
  /** What it does, and what it does when he receives it again. */
  first: string;
  again: string;
}

export const BLESSINGS: Record<BlessingId, BlessingSpec> = {
  gale: { name: 'Phong Bộ', meaning: 'Wind step', first: 'Your dash cuts everyone in its way', again: 'Your dash cuts deeper and is ready sooner' },
  thunder: { name: 'Lôi Ấn', meaning: 'Thunder seal', first: 'Critical cuts leap on to another enemy', again: 'Lightning leaps to one enemy more' },
  moons: { name: 'Tam Nguyệt', meaning: 'Three moons', first: 'Two lesser crescents fly beside the great one', again: 'The lesser crescents cut deeper' },
  mirror: { name: 'Minh Kính', meaning: 'Clear mirror', first: 'Still water lasts longer and returns sooner', again: 'Still water lasts longer and returns sooner' },
  ember: { name: 'Hồn Hỏa', meaning: 'Soul fire', first: 'Fervor rises faster and burns out more slowly', again: 'Fervor rises faster and burns out more slowly' },
  lotus: { name: 'Huyết Liên', meaning: 'Blood lotus', first: 'Souls heal you almost twice as much', again: 'Souls heal you even more' },
  swords: { name: 'Ngự Kiếm', meaning: 'Sword command', first: 'Flying blades cut deeper and are ready sooner', again: 'Flying blades cut deeper and are ready sooner' },
  bones: { name: 'Thiết Cốt', meaning: 'Iron bones', first: 'More health, and every blow hurts less', again: 'More health, and every blow hurts less' },
  aftershock: { name: 'Dư Chấn', meaning: 'Aftershock', first: 'The ground answers Địa Chấn once more', again: 'The ground answers yet another time' },
  twinforce: { name: 'Hồi Kình', meaning: 'Returning force', first: 'Thốn Lôi is ready again at once when it fells a foe', again: 'Thốn Lôi comes sooner as well' },
  gather: { name: 'Tụ Linh', meaning: 'Drawn to the middle', first: 'Every beat of your circle draws enemies to its middle', again: 'Your circle draws them in harder' },
  eye: { name: 'Trận Nhãn', meaning: 'Eye of the circle', first: 'Inside your circle you are faster, and blows hurt less', again: 'Inside your circle you are faster still, and harder to hurt' },
};

/** Huyết Thệ: from some wave on a black lotus may open at his back. What it holds makes him stronger and costs him something, for the rest of the run. */
export const OATH = {
  name: 'Huyết Thệ',
  meaning: 'Blood oath',
  /** The first wave before which it can open, and how likely it is each time until he has sworn. */
  from: 9,
  chance: 0.5,
  /** How far it stands from the middle of the offer, on the side without lotuses, and at which angles from the middle one: the first that is this clear of him. */
  reach: 3.3,
  angles: [2.1, -2.1, Math.PI],
  clear: 2.4,
  /** Seconds he has to stand in it: twice as long as in the others. An oath is not sworn in passing. */
  hold: 1.1,
  /** At least this many seconds are left afterwards to choose one of the others. */
  leaves: 7,
} as const;
/** Their places stand on the tapes, so a new one comes at the end. */
export const OATH_ORDER: readonly OathId[] = ['soulless', 'frail', 'hunted'];

export interface OathSpec {
  name: string;
  meaning: string;
  gives: string;
  takes: string;
}

export interface ArmsSpec {
  name: string;
  meaning: string;
  gives: string;
  takes: string | null;
  /** Marks from duels that open them. */
  marks: number;
  blades: readonly (readonly [BladeArchetype, BladeTier])[];
  /** More or less health than usual, and how full his sword intent is, 0..1. */
  health: number;
  intent: number;
}

/**
 * Khai Phong, the whetted edge: what he sets out with. Marks from duels open other arms. They are different, not
 * stronger: tests/arms.test.ts and 400 bot runs each saw to that.
 */
export const ARMS_ORDER: readonly ArmsId[] = ['pair', 'moon', 'stone', 'trinity', 'empty'];
export const ARMS: Record<ArmsId, ArmsSpec> = {
  pair: { name: 'Song Kiếm', meaning: 'Two swords', gives: 'A moon sabre and a thunder sword', takes: null, marks: 0, blades: [['slash', 1], ['pierce', 1]], health: 0, intent: 0 },
  moon: { name: 'Độc Nguyệt', meaning: 'Lone moon', gives: 'One moon sabre of the second tier', takes: '15 less health', marks: 3, blades: [['slash', 2]], health: -15, intent: 0 },
  stone: { name: 'Cô Sơn', meaning: 'Lone mountain', gives: 'One mountain breaker, and 25 more health', takes: 'No second blade', marks: 8, blades: [['crush', 1]], health: 25, intent: 0 },
  trinity: { name: 'Tam Tài', meaning: 'Heaven, earth and man', gives: 'A blade of every family', takes: '15 less health', marks: 14, blades: [['slash', 1], ['pierce', 1], ['crush', 1]], health: -15, intent: 0 },
  empty: { name: 'Vô Kiếm', meaning: 'No sword', gives: 'Full sword intent: ten thousand swords await your call', takes: 'No blade of your own', marks: 21, blades: [], health: 0, intent: 1 },
};

/** Their places stand on the tapes, so a new one comes at the end. */
export const CALLING_ORDER: readonly CallingId[] = ['sword', 'fist', 'seal'];

export const OATHS: Record<OathId, OathSpec> = {
  soulless: { name: 'Tuyệt Hồn', meaning: 'Severed soul', gives: 'Every blow cuts far deeper', takes: 'Souls hardly heal you' },
  frail: { name: 'Khinh Sinh', meaning: 'Life held lightly', gives: 'Cuts, dash and blades come sooner', takes: 'A third of your health is gone' },
  hunted: { name: 'Chiêu Ma', meaning: 'Call of demons', gives: 'Souls count twice for your blades', takes: 'Foes are quicker and hit harder' },
};

/**
 * What the oaths do, in numbers. Sworn to a black lotus each is a fair trade, and whoever swears one goes about as far as without
 * it. `vowed` is what it takes instead when it has held from the first wave on (vows.ts): it gives the same, and is to make every
 * run harder (scripts/verify/tower-balance.mjs --vows). `heal` is for what souls heal, `mend` for all that heals, and `growth` for
 * whatever health he gains on the way.
 */
export const SWORN = {
  soulless: { damage: 1.45, heal: 0.35, mend: 1, vowed: { heal: 0.05, mend: 0.4 } },
  frail: { health: 0.67, growth: 1, attackSpeed: 1.2, cooldown: 0.72, vowed: { health: 0.5, growth: 0.5 } },
  hunted: { haste: 1.2, wounds: 1.2, souls: 2, vowed: { haste: 1.4, wounds: 2.2 } },
} as const;

/** Song Liên: every gift has a twin. Once both have reached this level they wake a bond. */
export const BOND = { name: 'Song Liên', meaning: 'Twin lotuses', level: 2 } as const;
/** Those that the gifts of the swordsman wake. */
export const BOND_ORDER: readonly BondId[] = ['storm', 'moonlit', 'tide', 'mail'];

export interface BondSpec {
  name: string;
  meaning: string;
  pair: readonly [BlessingId, BlessingId];
  effect: string;
}

export const BONDS: Record<BondId, BondSpec> = {
  storm: { name: 'Phong Lôi', meaning: 'Wind and thunder', pair: ['gale', 'thunder'], effect: 'Your dash calls lightning down on the first it cuts' },
  moonlit: { name: 'Nguyệt Kiếm', meaning: 'Moonlit blades', pair: ['moons', 'swords'], effect: 'Your blades fly out with the crescent, at no cost' },
  tide: { name: 'Thủy Hỏa', meaning: 'Water and fire', pair: ['mirror', 'ember'], effect: 'Still water stirs your fervor and keeps it alight' },
  mail: { name: 'Liên Giáp', meaning: 'Lotus mail', pair: ['lotus', 'bones'], effect: 'Healing beyond full health becomes armour' },
  upheaval: { name: 'Chấn Kình', meaning: 'Quaking force', pair: ['aftershock', 'twinforce'], effect: 'The thunder of Thốn Lôi breaks the ground as well, at no cost' },
  crossing: { name: 'Song Trận', meaning: 'Twin circles', pair: ['gather', 'eye'], effect: 'A star that joins your circle makes both ends strike, at no cost' },
};

/** What the bonds do, in numbers. */
export const BOUND = {
  /** Damage as a share of a critical cut of the katana, and metres above the pond from which the lightning comes. */
  storm: { share: 1, sky: 11 },
  /** Fervor. */
  tide: { fervor: 0.35 },
  /** Armour for each point of health too many, the most of it and what wears off per second as shares of full health. */
  mail: { share: 1, most: 0.25, wears: 0.015 },
  /** Times the damage of a first blow, and metres. */
  upheaval: { power: 1.6, reach: 2.1 },
  crossing: { power: 3 },
} as const;

/** What each level of a gift adds. Shares are of the value without it. */
export const GIFTS = {
  /** Damage and reach of the dash, and the share its cooldown loses. */
  gale: { damage: 60, reach: 1, push: 4.5, stagger: 0.3, poise: 3, haste: 0.12 },
  /** One leap per level, each with this share of the cut that called it, and a better eye for openings. */
  thunder: { share: 1, range: 5, crit: 0.06, push: 1.5, stagger: 0.25 },
  /** Damage of the two lesser crescents, as a share of the great one, and how far they fly to the sides. */
  moons: { first: 0.5, more: 0.25, angle: 0.42 },
  mirror: { lasts: 0.6, rest: 1.3 },
  ember: { gain: 0.18, drain: 0.2 },
  lotus: { heal: 0.5 },
  swords: { damage: 0.1, haste: 0.14 },
  bones: { hp: 20, armour: 0.05 },
  /** Answers more, the ticks from one to the next, and the share of the first one that each of them has. */
  aftershock: { more: 1, every: 45, share: 0.8 },
  /** The share that the cooldown of Thốn Lôi loses with each level after the first. */
  twinforce: { haste: 0.16 },
  /** How hard a beat draws something as light as a husk, in metres per second. */
  gather: { pull: 4 },
  /** The share by which she is faster within her circle, and the share of a blow that she does not feel there. */
  eye: { haste: 0.12, armour: 0.1 },
} as const;

export const SOUL = {
  /** Souls needed for the first blade; grows with each one gained. */
  baseNeed: 6,
  needGrowth: 5,
  /** Each soul adds this much fervor. It drains at this rate per second when full, and more slowly as it falls. */
  fervorPerSoul: 0.04,
  fervorDecay: 0.11,
  /** Bonuses at full fervor. */
  attackSpeed: 0.55,
  damage: 0.6,
  healPerSoul: 0.5,
} as const;

export interface EnemySpec {
  name: string;
  hp: number;
  speed: number;
  radius: number;
  height: number;
  damage: number;
  souls: number;
  points: number;
}

export const ENEMIES: Record<EnemyKind, EnemySpec> = {
  husk: { name: 'Drowned Husk', hp: 66, speed: 3.9, radius: 0.45, height: 1.6, damage: 10, souls: 1, points: 10 },
  wisp: { name: 'Lantern Wisp', hp: 50, speed: 2.4, radius: 0.4, height: 1.9, damage: 9, souls: 2, points: 15 },
  kasa: { name: 'Paper Umbrella', hp: 105, speed: 3.3, radius: 0.5, height: 1.8, damage: 20, souls: 2, points: 20 },
  toad: { name: 'Moon Toad', hp: 190, speed: 5.4, radius: 0.68, height: 1.1, damage: 18, souls: 3, points: 30 },
  spider: { name: 'Silk Spider', hp: 210, speed: 4.3, radius: 0.62, height: 1.15, damage: 16, souls: 3, points: 35 },
  mada: { name: 'Water Ghost', hp: 200, speed: 5, radius: 0.5, height: 1.35, damage: 10, souls: 3, points: 30 },
  brute: { name: 'Stone Brute', hp: 330, speed: 2.1, radius: 0.85, height: 2.5, damage: 22, souls: 5, points: 45 },
  gate: { name: 'Ghost Gate', hp: 1300, speed: 0, radius: 1.5, height: 4.6, damage: 15, souls: 6, points: 90 },
  warden: { name: 'Lantern Warden', hp: 4600, speed: 2.6, radius: 1.35, height: 4.2, damage: 9, souls: 24, points: 500 },
  dragon: { name: 'Flood Dragon', hp: 5200, speed: 5.2, radius: 1.05, height: 1.7, damage: 11, souls: 24, points: 500 },
  giant: { name: 'Ten Thousand Bones', hp: 5000, speed: 0, radius: 1.6, height: 7, damage: 10, souls: 24, points: 500 },
  fox: { name: 'Nine-Tailed Fox', hp: 6900, speed: 5, radius: 0.8, height: 1.7, damage: 22, souls: 16, points: 500 },
  rival: { name: 'Inner Demon', hp: 5000, speed: 4.6, radius: 0.5, height: 1.9, damage: 12, souls: 24, points: 500 },
};

/** Vạn Hồn Lục: everybody he has met and every blade he has forged. `lingers`: seconds a water ghost holds her pose. */
export const RECORD = { name: 'Vạn Hồn Lục', meaning: 'Record of ten thousand souls', lingers: 2.4 } as const;

/** The first wave that brings each of them, or may bring them: after the warden the lords come in another order in every run. */
export const FIRST_MET: Record<EnemyKind, number> = { husk: 1, wisp: 2, kasa: 3, brute: 3, gate: 4, warden: 5, toad: 6, spider: 7, mada: 8, rival: 10, dragon: 10, giant: 10, fox: 10 };

/**
 * What an umbrella does: a rush along a strip this long and wide. Afterwards it reels for a while, wide open,
 * and for longer when a stone lantern stopped it.
 */
export const RUSH = { name: 'Tán Quỷ', length: 8.5, width: 1.5, speed: 13, reel: 1.3, crash: 2.6 } as const;

/**
 * Ma Da, the ghost of somebody who drowned here and may only leave when another takes the place. Its hands come up `reach`
 * metres in front of it and close on whoever stands within `grip` of that point.
 */
export const MADA = {
  name: 'Ma Da',
  meaning: 'Water Ghost',
  /** The first wave that brings one. */
  first: 8,
  reach: 0.95,
  grip: 1.45,
  /** Seconds until it lets go by itself. It pulls `every` so many, each time for a share of its damage, and once more at the end. */
  holds: 2.4,
  pull: { every: 0.5, damage: 0.35, last: 1.1 },
  /** Seconds it reels once he has torn himself free, a sabre has cut off its hands or a breaker has thrown it out of the water. */
  reels: 1.3,
  fervor: 0.05,
} as const;

/**
 * Quỷ Môn, the gate to the world below. It rises in the last wave before a boss, `distance` metres from the middle at one of
 * these angles, and never closer than `clear` to the ronin.
 */
export const GATE = {
  name: 'Quỷ Môn',
  meaning: 'Ghost Gate',
  step: 4,
  angles: [Math.PI * 0.75, Math.PI, Math.PI * 1.25],
  distance: 9.2,
  clear: 6.4,
  /** Seconds until its doors open for the first time, how long they take to, stay open, take to shut and then stay shut. */
  first: 1.6,
  opens: 1,
  open: 3.8,
  shuts: 0.7,
  rest: [2.6, 3.6],
  /** The strip on which the wind comes out. */
  wind: { length: 8, width: 2.8 },
  /** Those it lets out: how many each time in the first zone, more in every further one, how soon and how quickly, and at most how many are about. */
  lets: { first: 3, more: 0.5, most: 5, from: 0.35, every: 0.5, about: 6 },
  /** Share of a blow that goes through shut doors, and how many blows of a mountain breaker it takes to smash them in for good. */
  through: 0.2,
  cracks: 4,
  /** Seconds in which nothing comes out of it after that. */
  daze: 3,
  /** Souls it takes back at most. */
  holds: 12,
} as const;

/**
 * Vong Thuyền, the boat of the dead. In the first wave of a zone it comes out of the mist and crosses the pond behind the dais.
 * Souls hang from its side in lanterns. A stroke cuts one of them down and frees them, and whatever flies or whirls takes along all it touches. What still hangs there on the far side is gone.
 */
export const FERRY = {
  name: 'Vong Thuyền',
  meaning: 'Boat of the dead',
  /** The wave of a zone in which it comes, the first one of a run, and how many seconds after the wave has begun. */
  step: 1,
  first: 6,
  waits: 6,
  /** It goes round the dais on open water, past the north, so many radians to either side of it: one way in one zone and the other in the next. */
  course: { radius: 11, from: 1.9 },
  /** Metres a second, and once nobody is left to fight. */
  speed: 1.45,
  hurries: 3.4,
  /** Half its length and half its width for whoever stands in its way, and how fast it pushes them aside. */
  hull: { length: 3.1, width: 0.86, push: 7 },
  /** Hồn Đăng: where the lanterns hang, in metres from the middle towards the bow, how far out and how high, and how wide one is for his steel. */
  lamps: [2.5, 1.3, 0.1, -1.1, -2.3],
  out: 1,
  height: 1.15,
  girth: 0.3,
  /** Souls in each, how many more in every further zone, and at most. */
  souls: { first: 2.5, more: 0.5, most: 5 },
  /** What it is to have cut them all down. */
  freed: { name: 'Siêu Độ', meaning: 'Deliverance' },
  /** The ferryman brings his pole down on whoever comes near, as long as he has something to lose. */
  pole: { name: 'Lái Đò', meaning: 'Ferryman', reach: 5.6, radius: 1.5, winds: 1.05, rests: [1.9, 2.7, 2.2], harm: 13 },
  /** With the last lantern gone he bows, and this share of the ronin's life comes back. */
  thanks: 0.15,
} as const;

/**
 * Băng Hồ, the frozen pond. In winter whatever is pushed slides further. Heavy blows break the ice, and a moment later it freezes over
 * again, together with whoever stands in it.
 */
export const ICE = {
  name: 'Băng Hồ',
  meaning: 'The frozen pond',
  /** Metres from the middle to the edge of the dais, where the ice begins, and how far round the giant none holds. */
  inner: 6.1,
  thaws: 7,
  /** At most so many holes, so wide; seconds they stay open, and then freeze over from the rim. Whoever goes in keeps only so much of what the blow gave him, and wades at so much of his pace. */
  hole: { most: 6, least: 1.4, widest: 3.2, stays: 3, closes: 0.7, drags: 0.2, wades: 0.15 },
  /** Whoever is caught stands still for so many seconds, elites and brutes not as long, and blows go deeper. If it falls it is `gone` at once, and its splinters strike all around. */
  frost: { name: 'Băng Phong', meaning: 'Sealed in ice', lasts: 2.6, heavy: 1.6, deeper: 1.3, gone: 0.12, burst: { radius: 2, damage: 34, push: 3.5, stagger: 0.3, poise: 4 } },
  /** The ronin only comes away more slowly, unless he dashes. */
  chill: { name: 'Hàn Băng', meaning: 'Cold feet', lasts: 1.1, pace: 0.4 },
  /** Whatever is pushed loses its speed so much more slowly, and a dash carries him on at this speed. */
  slides: 0.55,
  glides: 4.5,
} as const;

/**
 * Thu Phong, the wind of autumn. It is told by the leaves that run ahead of it, blows, and leaves a whirl of leaves behind.
 * It never hurts the ronin: all it does is take sides with whoever has it at his back.
 */
export const WIND = {
  name: 'Thu Phong',
  meaning: 'The wind of autumn',
  /** Seconds of calm between two gusts, those in which one rises, with only a breath of its force, and those for which it blows. It swells and fades in so many of them. */
  rests: [6, 9],
  rises: 1.4,
  breath: 0.15,
  blows: 3.4,
  swells: 0.35,
  fades: 0.7,
  /** Metres a second by which it moves him, and how much faster everybody walks with it, or slower against it. */
  carries: 0.5,
  pace: 0.2,
  /** How much further a dash goes with it, and somebody who is struck; and how much less far against it. */
  dash: 0.35,
  throws: { with: 0.7, against: 0.35 },
  /** At most so many whirls, so wide and so long on the pond, and how far from the middle and from him they begin. They need a moment to wind up. Each one they lift costs them so many seconds, and reels for so long. */
  whirl: { name: 'Lốc Lá', meaning: 'Whirl of leaves', most: 2, radius: 1, lives: 12, from: 3.5, to: 9, clear: 3, winds: 0.8, wanders: 0.7, costs: 3, reels: 0.95, behind: 1.9 },
  /** Set off, it runs so fast for so long, further with the wind, and takes along whoever is this close. */
  runs: { speed: 9, lasts: 1.2, further: 0.35, reach: 1.5, damage: 20, push: 6, stagger: 0.5, poise: 12 },
} as const;

/** Who marches with the soldiers of the night: with a flag, under the yoke of the gong, with its mallet, with a spear, or on the horse. The gong and the horse take room as well. */
export type Marcher = 'flag' | 'bearer' | 'gong' | 'mallet' | 'spear' | 'lord' | 'horse';

/** Two of them side by side. */
const abreast = (who: Marcher, behind: number) => [-0.8, 0.8].map((aside) => ({ who, behind, aside, radius: 0.5 }));

/**
 * Âm Binh Quá Lộ, soldiers of the night. In the third wave of a zone they march straight across the pond, over whoever is in their way.
 * When their gong sounds they look for the living: whoever moves then has their spears after him, and only his blades may fly.
 */
export const ARMY = {
  name: 'Âm Binh Quá Lộ',
  meaning: 'Soldiers of the night',
  /** The wave of a zone in which they come, the first one of a run, and how many seconds after the wave has begun. */
  step: 3,
  first: 8,
  waits: 5,
  /** Right through the middle, from the upper left in one zone and from the upper right in the next. No lantern stands in that way, nor the bell. */
  heading: 0.7853981633974483,
  /** Metres a second, and once nobody is left to fight; and how fast they change their pace. */
  speed: 2.1,
  hurries: 5,
  accel: 7,
  /** They stand still this long before the gong sounds, and after somebody has stirred. */
  halts: 0.4,
  glares: 1.1,
  /** Metres outside the rim at which they come out of the mist and go back into it. */
  beyond: 1.2,
  /** How many metres behind the first of them each goes, how far to the left of the middle, and how much room he takes. */
  column: [
    ...abreast('flag', 0),
    { who: 'bearer' as Marcher, behind: 1.5, aside: 0, radius: 0.5 },
    { who: 'gong' as Marcher, behind: 2.55, aside: 0, radius: 0.55 },
    { who: 'mallet' as Marcher, behind: 2.55, aside: 1, radius: 0.5 },
    { who: 'bearer' as Marcher, behind: 3.6, aside: 0, radius: 0.5 },
    ...abreast('spear', 5.2),
    ...abreast('spear', 6.6),
    ...abreast('spear', 8),
    { who: 'horse' as Marcher, behind: 9.6, aside: 0, radius: 0.65 },
    { who: 'lord' as Marcher, behind: 10.4, aside: 0, radius: 0.65 },
    ...abreast('spear', 12.6),
    ...abreast('spear', 14),
    ...abreast('flag', 15.4),
  ],
  /** The gong sounds so many seconds after the mallet has been raised, and the next time no sooner than `every` seconds later, while it is `within` so many metres of the middle. */
  gong: { name: 'Chiêng Gọi Hồn', meaning: 'The gong that calls souls', lifts: 1.2, every: 3.6, within: 12.5 },
  /** Then they look at him for so many seconds. He may finish what he has begun in the first of them, and sway a little. */
  gaze: { lasts: 1.25, grace: 0.3, creeps: 2.2 },
  /** What they throw at somebody who has stirred: one after the other, each where he stands at that moment. */
  spear: { name: 'Âm Thương', meaning: 'Spears of the night', count: 3, every: 0.42, falls: 0.9, radius: 1.35, harm: 12, damage: 95 },
  /** Whoever is underfoot is struck every so many seconds, and thrown to the side. */
  tread: { harm: 7, damage: 62, every: 0.45, push: 6.5, stagger: 0.35, poise: 8 },
  /** What the one who leads them does if they have never seen him stir. */
  honours: { name: 'Âm Tướng Bái', meaning: 'The general bows' },
} as const;

/**
 * Thiềm Thừ, a toad that is after the souls he has earned. Its tongue goes for those that hang in the air, and it makes off
 * with them. Whoever fells it, or cuts it open with a moon sabre, gets them back with interest.
 */
export const TOAD = {
  name: 'Thiềm Thừ',
  meaning: 'Moon Toad',
  /** Souls that fit into its belly: one for each star on its back. */
  belly: 7,
  interest: 0.5,
  /** Metres the tongue reaches, its speed on the way out and home, and how close to its tip a soul sticks to it. */
  reach: 6,
  out: 24,
  home: 15,
  sticky: 0.85,
  /** Seconds from the first soul swallowed until it croaks, and they are gone for good. That mends this share of its health. */
  digests: 11,
  mends: 0.35,
  /** Radius of the place it lands on and of the one around it when it croaks, and the ring that goes out from there. */
  pounce: 1.75,
  croak: 2.4,
  ring: { radius: 6, speed: 7.5, damage: 0.6 },
} as const;

/**
 * Nhện Tinh, the silk spider. She keeps away from him and hangs webs in between. Whatever flies low sticks in them: thunder swords,
 * and every blade on its way home but a sabre, which cuts through. A breaker comes down from above, on her side of it, and cracks her shell.
 */
export const SPIDER = {
  name: 'Nhện Tinh',
  meaning: 'Silk Spider',
  /** The first wave that brings one, and the steps of a zone in which they come. */
  first: 7,
  steps: [2, 3],
  /** Metres she keeps between him and herself. */
  lurks: 6,
  web: {
    name: 'Thiên La',
    /** Metres to either side of its middle, up, and in front of her. */
    half: 2.3,
    height: 2.2,
    ahead: 1.9,
    /** Seconds until it hangs, for which it lasts, and until nothing is left of one that has torn. */
    hangs: 0.3,
    lasts: 15,
    sinks: 0.9,
    /** Blades it can hold, one more tears it; and seconds until one works itself loose. */
    holds: 2,
    keeps: 5.5,
    /** Webs of each spider, webs altogether, metres between any two of them, and between him and a new one. */
    each: 2,
    most: 4,
    apart: 2,
    off: 1.6,
  },
  /** How long and how much what is left of a web slows him, and how long somebody who has been flung into one hangs in it. */
  clings: 1.1,
  pace: 0.42,
  wraps: 1.6,
  /** Radius of the place on which she lands. */
  pounce: 1.6,
} as const;

/**
 * Tâm Ma, the ronin's own reflection, holds one zone in three. The three figures of its art are spread over
 * `shadows` strips: the first after `first` seconds, then one `every` so often, each to be seen for `notice` seconds.
 * The last of them is no shadow.
 */
export const RIVAL = {
  name: 'Tâm Ma',
  epithet: 'Your Own Reflection',
  art: { name: 'Tam Ảnh Trảm', meaning: 'Cut of the Three Shadows', first: 0.15, every: 0.36, notice: 0.76, shadows: 7 },
  /** Blades it brings at first, and once it knows all he does. */
  blades: [3, 6],
  /** Seconds it takes to go through a strip, and to dash aside. */
  iai: 0.16,
  evade: 0.24,
} as const;

/**
 * Giao Long, the dragon that rises with the flood. Its body follows wherever its head has been, laid over this many `points` of a
 * spine with `step` metres between them (scripts/blender/models/dragon.py has the same numbers). `depth` is how deep it dives.
 */
export const DRAGON = {
  name: 'Giao Long',
  epithet: 'Dragon of the Rising Flood',
  art: { name: 'Nộ Đào', meaning: 'Raging Billows' },
  spine: { points: 30, step: 0.6 },
  depth: 3,
  /** Its body lies in a `ring` round whoever stands in the painted circle, and draws together by the share `squeeze`. */
  coil: { radius: 3.4, ring: 3.9, squeeze: 0.42 },
  /**
   * Walls of water that cross the whole pond, one `every` so many seconds. `opening` is half the width of the gap, which lies
   * between `strays` metres to one side of him and never more than `widest` from the middle. When the dragon dies they are
   * harmless at once, and gone after `falls` seconds.
   */
  billow: { count: 3, every: 1.3, speed: 9.5, starts: 17, opening: 1.75, strays: [2.6, 5], widest: 8.5, thick: 0.9, damage: 1.1, falls: 0.7 },
} as const;

/**
 * Cửu Vĩ Hồ, the nine-tailed fox who lay on the ground of the lake until it was dug out for this pond. Every ninth of her life hangs on
 * one of her tails, and goes out with it.
 */
export const FOX = {
  name: 'Cửu Vĩ Hồ',
  epithet: 'Lady of the Drowned Cave',
  art: { name: 'Mê Hồn', meaning: 'Maze of Lost Souls' },
  tails: 9,
  /** A soul that hangs on each of them. */
  souls: 1,
  /** Her tails come down over her head, one strip beside the other. */
  lash: { counts: [3, 5], length: 7.2, width: 1.35, spread: 0.34, falls: 0.1, every: 0.13 },
  /**
   * The mist comes down, and when it has settled `counts` of her sit round the dais, so far `out` from its middle. For as long as they
   * only sit there he may look for the one who is mirrored in the pond. Then they leap at him, one `every` so many seconds.
   */
  maze: {
    counts: [3, 5],
    out: 8,
    settles: 0.5,
    seeks: 3.3,
    notice: 0.85,
    every: 0.45,
    leap: 0.34,
    width: 1.5,
    harm: 1,
    /** How close his steel has to come to one of them, and how far off the way he looks one may sit for his volley to be meant for it. */
    girth: 0.75,
    sight: 0.6,
    /** Fire is all there is to a shadow. It bursts where it sat. */
    burst: { after: 0.75, radius: 2.3, harm: 0.7 },
    /** Seconds for which she reels once she has been found, and those until the last of them has faded. */
    reels: 2.1,
    fades: 0.7,
  },
} as const;

/**
 * Vạn Cốt: ten thousand bones that nobody has buried, got up as one. He stands up to his waist in the pond at `home`, and looks south.
 * His hands and his jaws come for the ronin, and lie open to him once they have struck.
 */
export const GIANT = {
  name: 'Vạn Cốt',
  epithet: 'The Unburied Host',
  art: { name: 'Bạch Cốt Lao', meaning: 'Prison of White Bone' },
  home: { x: 0, z: -11.4 },
  /** How big a target each part of him is. His ribs let `through` only this share of a blow. */
  parts: { breast: { radius: 1.6, height: 7 }, hand: { radius: 1.4, height: 1.3 }, palms: { radius: 1.6, height: 2.6 }, head: { radius: 1.45, height: 2.3 } },
  through: 0.5,
  /** Where his head comes down when he loses his balance: at most so far to the side, on the edge of the stone. */
  bows: { aside: 2, z: -6.1 },
  /** Seconds longer for which a hand lies there once a moon sabre has cut into it. */
  pinned: 0.6,
  /**
   * An arm goes round like the hand of a clock, about a point a little in front of him, between the lanterns to his left and right. `gathers`:
   * how it picks up speed. Its hand comes to rest this many metres from there, and stays longer if a sword has `stopped` it.
   */
  sweep: { z: -9.7, reach: 11.6, halfAngle: 0.8, windup: 1.15, again: 0.8, time: 0.62, gathers: 1.5, harm: 1, open: 1.35, stopped: 0.5, rests: 8 },
  /** Burning skulls set out from here, one after the other. */
  spit: { z: -8.4, every: 0.26, after: 0.2 },
  /** The strip on which his palms meet. */
  clap: { length: 8.4, width: 2.6 },
  /** Ribs that come up `every` so many seconds round wherever he is then, are solid once they have risen, and close. `gap`: half of it, as an angle. */
  cage: { count: 3, every: 1.8, radius: 4.3, closes: 1.55, rises: 0.22, gap: 0.62, thick: 0.28, harm: 1.3 },
} as const;

/**
 * Trúc Lâm, a bamboo grove that breaks out of the pond and stands until something goes through it. What his steel has cut falls
 * the way he struck, on whoever is there. What a foe breaks falls away from the blow, on friend and foe, and that is painted first.
 */
export const GROVE = {
  name: 'Trúc Lâm',
  meaning: 'Bamboo grove',
  /** The waves of a zone in which it comes up: all of it, and later once more whatever has been cut meanwhile. */
  steps: [2, 4],
  /** Where a clump may stand: `near` ones at the edge of the stone, `far` ones out on the water. None is between him and the eye, which looks from the south. */
  near: [{ x: -6, z: -1.6 }, { x: 5.3, z: -3.1 }, { x: -3.3, z: -5.2 }, { x: 3.1, z: -5.4 }],
  far: [{ x: -11, z: -1.2 }, { x: -10.6, z: -5.4 }, { x: 11.2, z: -3.9 }, { x: -4.4, z: -11.2 }, { x: 4.4, z: -11.2 }],
  /** How many of each there are in a zone, how many stalks in one, and how close together they stand. */
  clumps: { near: 2, far: 1 },
  stalks: 5,
  apart: [0.5, 0.95],
  height: [5, 6.6],
  /** Seconds for which an old stump goes under, those from the first shoot to the last, and from a shoot to a stalk that can be cut. */
  sinks: 0.7,
  comes: 1.1,
  grows: 1.5,
  /** Half the width of a stalk for whatever goes through it, and the width of the strip on which it comes down. */
  radius: 0.12,
  width: 0.9,
  /** Metres above the ground at which it is cut. */
  cut: [0.55, 1.15],
  /** Seconds until the upper part is down: cut clean, or broken by a foe. */
  falls: { cut: 0.62, foe: 1.1 },
  /** Damage to enemies grows from wave to wave like their health, and harm to the ronin like their blows. */
  damage: 45,
  harm: 12,
  push: 2.2,
  stagger: 0.75,
  poise: 6,
  breaks: { name: 'Trúc Gãy', meaning: 'Broken bamboo' },
  /** Đạp Trúc: brushed by a dash this close, a stalk throws him on, and he may dash again at once. It has to straighten up before it does so again. */
  spring: { name: 'Đạp Trúc', meaning: 'Bamboo step', reach: 0.85, rest: 5 },
  /** All of it goes before a lord, and is gone after so many seconds. */
  fades: 2.6,
} as const;

/** Elites are sturdier copies of the smaller enemies. `size` scales their radius and height. */
export const ELITE = { size: 1.2, hp: 2.4, damage: 1.35, speed: 1.12, souls: 3, points: 3 } as const;

/** Its shield lets `through` this share of a blow, and leaves whoever stood behind it reeling when it breaks. */
export const AEGIS = { name: 'Hộ Hồn', reach: 4.8, through: 0.35, reel: 1.1 } as const;
/** Damage to the ronin grows from wave to wave like that of enemies, and damage to enemies like their health. */
export const VOLATILE = { name: 'Bạo Hồn', radius: 3.2, fuse: 1.3, harm: 20, damage: 150, push: 10, stagger: 0.7 } as const;
/** It slips away from between these distances, comes out `behind` the ronin and rests for a while. */
export const SHADE = { name: 'Ảnh Hồn', nearest: 2.4, farthest: 14, behind: 1.6, duration: 1, restMin: 4.5, restMax: 7 } as const;

/**
 * Waves are counted without end. Five of them make a zone: one season, with a boss in the last.
 * Where a wave stands in its zone decides who comes; how strong they are follows from its number alone.
 */
export const WAVES_PER_ZONE = 5;
export const zoneOf = (wave: number) => Math.ceil(wave / WAVES_PER_ZONE);
/** 1 to 5: the place of a wave in its zone. */
export const stepOf = (wave: number) => ((wave - 1) % WAVES_PER_ZONE) + 1;
/** Those who hold the last wave of a zone. */
export const isLord = (kind: string): kind is LordKind => kind === 'warden' || kind === 'rival' || kind === 'dragon' || kind === 'giant' || kind === 'fox';
export const isBoss = ({ kind }: { kind: EnemyKind }) => isLord(kind);

export const isBossWave = (wave: number) => stepOf(wave) === WAVES_PER_ZONE;

/**
 * Enemy health and damage are multiplied by these for every wave after the first. From `full` on every blade
 * is at its best, and health grows by `late` instead. Damage never lets up, which is what ends a run.
 */
export const WAVE_GROWTH = { hp: 1.2, full: 21, late: 1.08, damage: 1.14 } as const;

export function foeHealth(wave: number): number {
  const early = Math.min(wave, WAVE_GROWTH.full) - 1;
  return Math.pow(WAVE_GROWTH.hp, early) * Math.pow(WAVE_GROWTH.late, wave - 1 - early);
}
export const foeDamage = (wave: number) => Math.pow(WAVE_GROWTH.damage, wave - 1);

/** Tôi Luyện: every wave he survives adds this much health, and damage as a share of the base value. */
export const TEMPER = { name: 'Tôi Luyện', meaning: 'Tempering', hp: 3, damage: 0.03 } as const;

/** Điềm: zones from this one on have an omen, dealt out in turn. */
export const OMENS_FROM = 3;

/** Nhật Luyện: one run for everybody, with an omen over it from the first wave on. What it is made of is up to its seed (daily.ts). */
export const DAILY = { name: 'Nhật Luyện', meaning: 'Trial of the day', rule: 'One run for everybody, until midnight in Greenwich. The best of your tries counts.' } as const;
export const OMEN_ORDER: readonly OmenId[] = ['storm', 'blood', 'eclipse'];

/** `rule` is told when it begins, `brief` stays on the screen, `awaits` ends the sentence that names the next season. */
export const OMENS: Record<OmenId, { name: string; meaning: string; rule: string; brief: string; awaits: string }> = {
  storm: { name: 'Lôi Vũ', meaning: 'Thunder Rain', rule: 'Lightning seeks your steel. Lead it onto them', brief: 'Lightning seeks you', awaits: 'with thunder and rain' },
  blood: { name: 'Huyết Nguyệt', meaning: 'Blood Moon', rule: 'The drowned are quicker. Souls heal twice as much', brief: 'Souls heal double', awaits: 'under a blood moon' },
  eclipse: { name: 'Nguyệt Thực', meaning: 'Eclipse', rule: 'One lantern burns for you. Fight in its light', brief: 'Seek the light', awaits: 'in the dark of an eclipse' },
};

/**
 * A bolt `every` so many seconds, less often beside a boss, to be seen for `notice` seconds and aimed `lead` seconds ahead.
 * Its harm to the ronin and its damage to enemies grow like those of the enemies themselves.
 */
export const STORM = { first: 2.5, every: 3.3, bossEvery: 4.8, notice: 1.15, lead: 0.3, radius: 2.3, harm: 9, damage: 130, push: 9, stagger: 0.8, poise: 34 } as const;
export const BLOOD = { speed: 1.4, heal: 2 } as const;

/** Dẫn Lôi: a slash at the last moment takes a bolt out of the sky, and his blades carry it on. */
export const LEVIN = {
  name: 'Lôi Kiếm',
  meaning: 'Blades of thunder',
  /** How many of their blows an ordinary bolt lasts for, a great one, and the most they can hold. */
  bolt: 4,
  great: 8,
  most: 32,
  /** Seconds for which it runs down his sword, and nothing else can touch him. */
  bears: 0.62,
  fervor: 0.12,
  /** Damage as a share of a critical cut of the katana, metres from one to the next, and how many it leaps to after the first. */
  share: 0.55,
  range: 4.5,
  leaps: 2,
  push: 3,
  stagger: 0.25,
  /** Metres above the blow from which it is seen to come. */
  above: 1.4,
} as const;

/** Độ Kiếp: a new rank, and heaven tries him for it before the next wave. Pairs are for the first rank and for the one that brings the most bolts. */
export const ORDEAL = {
  name: 'Độ Kiếp',
  meaning: 'Heaven tries you',
  bolts: { first: 3, most: 9 },
  /** Every rank that has a name of its own is tried for, and beyond those only one out of so many. */
  beyond: 3,
  /** Share of what the bolts have taken from him that he has back when it is over. */
  mends: 0.75,
  /** Seconds in which the clouds close, and in which they part again. */
  gathers: 2.4,
  passes: 2.2,
  /** Seconds from one warning to the next, and from a warning to its bolt. */
  every: [1.75, 1.05],
  notice: [1.3, 1.05],
  radius: 1.9,
  /** Metres per second at which a circle goes after him, and seconds before the bolt when it stops. */
  follows: 9,
  locks: 0.42,
  /** Others beside it, `away` from him, a little later. */
  strays: { count: [0, 3], away: [3.4, 6], after: 0.12 },
  /** The last one: far too wide to walk away from. `waits`: seconds of silence before it. */
  great: { radius: 4.8, notice: 1.9, waits: 0.7, harm: 16 },
} as const;
/** The light reaches this far around its lantern and stays there for a while. Blows are multiplied by `lit` within it, by `dark` outside. */
export const ECLIPSE = { reach: 5, stays: 16, lit: 1.4, dark: 0.9 } as const;

export const INTERMISSION = 3;
export const ZONE_PAUSE = 6.6;

export interface RankSpec {
  name: string;
  meaning: string;
  points: number;
}

/** Lasting gain per rank: maximum HP, and damage as a share of the base value. */
export const RANK_BONUS = { hp: 10, damage: 0.06 } as const;

/**
 * Conquest Rank. Each rank also raises maximum HP and damage a little. The last
 * three come with the fall of the first three bosses, one for every season.
 */
export const RANKS: readonly RankSpec[] = [
  { name: 'Lãng Khách', meaning: 'Wanderer', points: 0 },
  { name: 'Kiếm Khách', meaning: 'Swordsman', points: 500 },
  { name: 'Kiếm Hào', meaning: 'Blade Hero', points: 1150 },
  { name: 'Kiếm Thánh', meaning: 'Sword Saint', points: 2550 },
  { name: 'Kiếm Ma', meaning: 'Sword Demon', points: 6600 },
  { name: 'Hồn Chủ', meaning: 'Soul Sovereign', points: 11700 },
];

/** Beyond the last name the ranks are only numbered, and each takes this many points. */
export const ASCENT = 3000;

/** The points at which a rank begins. There is no highest one. */
export function rankFrom(index: number): number {
  const last = RANKS.length - 1;
  return RANKS[Math.min(index, last)].points + Math.max(0, index - last) * ASCENT;
}

export const BIOME_ORDER: readonly BiomeId[] = ['spring', 'summer', 'autumn', 'winter'];

export const BIOME_NAMES: Record<BiomeId, { name: string; meaning: string }> = {
  spring: { name: 'Xuân', meaning: 'Spring' },
  summer: { name: 'Hạ', meaning: 'Summer' },
  autumn: { name: 'Thu', meaning: 'Autumn' },
  winter: { name: 'Đông', meaning: 'Winter' },
};

export const BOSS_NAMES: Record<BiomeId, { name: string; epithet: string }> = {
  spring: { name: 'Thạch Đăng Vệ', epithet: 'Warden of Fallen Petals' },
  summer: { name: 'Thạch Đăng Vệ', epithet: 'Warden of the Weeping Willows' },
  autumn: { name: 'Thạch Đăng Vệ', epithet: 'Warden of the Crimson Dusk' },
  winter: { name: 'Thạch Đăng Vệ', epithet: 'Warden of the Silent Snow' },
};

/** What the warden of each season calls on once his lantern burns red. */
export const BOSS_ARTS: Record<BiomeId, { name: string; meaning: string }> = {
  spring: { name: 'Vạn Hoa Lạc', meaning: 'Ten Thousand Blossoms Fall' },
  summer: { name: 'Thanh Trúc Trận', meaning: 'Green Bamboo Weave' },
  autumn: { name: 'Hồng Diệp Trảm', meaning: 'Crimson Leaf Cut' },
  winter: { name: 'Băng Hoa Trận', meaning: 'Frost Flower' },
};
