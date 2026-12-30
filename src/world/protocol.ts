import type { Area, Hero, Family, Weapon } from './build';
import type { Calling } from './callings';
import type { Heard } from './frames';
import type { Saying } from './say';
import type { boarding, Point } from './shore';
import type { Slot } from '../slots';
/** The newest one. It has four skills, tells whose each event is, and gives every circle a number. */
export const VERSION = 3;
/** One button for all skills. Whoever has not been given the feature `skills` is still spoken to like this. */
export const FORMER = 2;
export const known = (v: unknown): v is number => v === VERSION || v === FORMER;
export const HZ = 60;
export const wardenLimit = 20;
/** A quiet two-second bow, layered on the existing ronin title stance. */
export const greetingClip = 'title';
export const greetingTicks = 2 * HZ;
export const key = { slash: 1, dash: 2, cast: 4, auto: 8 } as const;
/** Since version 3, beside those above: each slot when it is pressed. */
export const slotKeys = { q: 16, e: 32, r: 64, f: 128 } as const satisfies Record<Slot, number>;
/** `held`, since version 3: the slots that are down now, in the bits of `heldKeys`. A skill is let go when its bit is gone. */
export type Input = { x: number; z: number; keys: number; held?: number };
export const heldKeys = { q: 1, e: 2, r: 4, f: 8 } as const satisfies Record<Slot, number>;
/** The highest values that make sense. */
export const mostKeys = (v: number) => (v === FORMER ? { keys: 15, held: 0 } : { keys: 255, held: 15 });
export const neutral = (): Input => ({ x: 0, z: 0, keys: 0 });
export type Intent =
  | { op: 'input'; data: Input }
  | { op: 'action'; id: string; arg: string; version: number }
  | { op: 'pong'; nonce: number }
  | { op: 'sync' | 'leave' };
export type Request = Intent & { seq: number; epoch: string };
export type Kind = 'ronin' | 'husk' | 'wisp' | 'brute' | 'gate' | 'warden' | 'dummy' | 'dragon' | 'giant' | 'fox';
export type Pose = Point & {
  id: string;
  kind: Kind;
  hp: number;
  max: number;
  face: number;
  anim: string;
  until: number;
  name: string;
  style: string;
  warn: number;
  radius: number;
  /** Missing on a swordsman and on enemies. */
  calling?: Calling;
  /** What somebody of another calling fights with, as everybody sees it. Missing for the first one. */
  weapon?: Weapon;
  /** The bits of `looks`. Missing is none, and an older page does not read it. */
  look?: number;
  /** Optional visible charm in the area trial, after the public appearance field. */
  charm?: 'coal' | 'pearl';
};
/** An older page reads what stands at 13 and 14, so anything new goes behind them. */
export type Compact = [
  ...[id: string, kind: Kind, x: number, z: number, face: number, hp: number, max: number, anim: string, until: number],
  ...[name: string, style: string, warn: number, radius: number, calling?: Calling, weapon?: Weapon, look?: number | Pose['charm']],
  charm?: Pose['charm'],
];
/** 1 to 3 for a blow of the chain, whatever its shape. */
export const blowOf = (anim: string) => (anim.startsWith('slash_') ? Number(anim[6]) : 0);
export function pack(a: Pose, look = 0): Compact {
  const row: Compact = [
    a.id,
    a.kind,
    Math.round(a.x * 100),
    Math.round(a.z * 100),
    Math.round(a.face * 100),
    a.hp,
    a.max,
    a.anim,
    a.until,
    a.name,
    a.style,
    a.warn,
    a.radius,
  ];
  if (a.calling && a.calling !== 'sword') {
    row[13] = a.calling;
    if (a.weapon && a.weapon !== 'reed') row[14] = a.weapon;
  }
  if (look) {
    // A hole would reach the page as null.
    row[13] ??= 'sword';
    row[14] ??= 'reed';
    row[15] = look;
  }
  return row;
}
export function unpack(row: Compact): Pose {
  const [id, kind, x, z, face, hp, max, anim, until, name, style, warn, radius, by, held, raw, item] = row;
  const look = typeof raw === 'number' ? raw : undefined;
  const charm = item ?? (typeof raw === 'string' ? raw : undefined);
  const calling = by === 'sword' ? undefined : by,
    weapon = held === 'reed' ? undefined : held;
  return {
    ...{ id, kind, x: x / 100, z: z / 100, face: face / 100, hp, max, anim, until, name, style, warn, radius },
    ...{ calling, weapon, look },
    ...(charm && { charm }),
  };
}
export type Effect = Point & {
  /** Since version 3, `broken`: a skill that came to nothing, because he was struck or did something else before it could. And `act`:
   * how far one has come, by `amount`. What the stages are stands in the rules of its calling. */
  type: 'hit' | 'heal' | 'cast' | 'parry' | 'dash' | 'soul' | 'swing' | 'fall' | 'death' | 'bolt' | 'rush' | 'palm' | 'ascend' | 'pulse' | 'fade' | 'shield' | 'broken' | 'act';
  to?: Point;
  amount?: number;
  family?: Family;
  /** Who did it, if not a swordsman. Of a hit only a match says so. */
  by?: Calling;
  /** A third blow thrust far or swept all around, and one that came straight out of a dash. Of the beats of a circle the
   * first one is chained, and of the two blows of a rush the second. */
  form?: 'narrow' | 'wide';
  chained?: true;
  /** A perfect dodge. Ice breaking also uses an amount-less parry. */
  evaded?: true;
  /** Per-viewer hints. Ownership IDs and the other attackers' shares stay on the server. */
  remote?: boolean;
  hostile?: true;
  hurt?: boolean;
  /** Since version 3, of everything that belongs to a skill: which one, and the tick in which it began. */
  skill?: string;
  began?: number;
  /** Who used it: his number among `slots`. Missing if he is out of sight. */
  who?: number;
  /** Never sent: who that is. His page looks it up while the numbers still hold, which a new frame may hand out anew. */
  actor?: string;
  /** Never sent either: his own page tells of it `ahead` of the region, or the region says what that page has shown and sounded already. */
  told?: 'ahead' | 'echo';
  /** Nor these, with the flag `feel`: in how many seconds the blow lands whose trace it is, and what is heard at this place and not seen. */
  lands?: number;
  heard?: Heard;
  /** Which circle on the ground, and how wide it is. */
  ring?: number;
  radius?: number;
};
export type Member = Point & {
  id: string;
  name: string;
  area: Area;
  hp: number;
  max: number;
  goal: string;
  online?: boolean;
  boat?: ReturnType<typeof boarding>;
  /** In the arena, so their place on the map is the one they will come back to. */
  arena?: true;
  /** Calling and step, in words that compare between two ways of climbing. */
  craft?: string;
};
/** `from` lets the region forget a call once its sender has left the party. */
export type Signal = Point & { text: string; said?: Saying; area: Area; from?: string };
export type GateInfo = {
  result?: 'won' | 'lost';
  share?: 'full' | 'late' | 'effort' | 'missed';
  phase: 'ready' | 'calling' | 'fight' | 'rest';
  left: number;
  layer: number;
  cracks: number;
  open: boolean;
  credit: number;
  /** Seconds before this fighter needs to earn another beat to stay eligible. */
  creditLeft?: number;
  recorded?: boolean;
  hp: number;
  max: number;
};
export const fallTicks = (hostile: boolean) => Math.round((hostile ? 1.2 : 0.8) * HZ);
export type TreeState = { index: number; angle: number; time: number; hostile?: true };
// Stable slot numbers between keyframes avoid repeating names, UUIDs and static actor data.
export type Motion = [number, number, number, number, number, string, number, number, number];
export type Frame = {
  practice?: import('./teaching').Training;
  op: 'frame';
  tick: number;
  /** Server estimate of the one-way trip, in simulation ticks. */
  transit?: number;
  /** Percentage remaining. Omitted at full poise. */
  poise?: number;
  ack: number;
  /** Walking ticks already applied for ack. Sent only while a player is steering in a preview area. */
  walkAge?: number;
  area: Area;
  /** Omitted on ordinary regions, including the first frame after crossing back. */
  areaPreview?: true;
  ward?: { x: number; z: number; left: number };
  riding?: boolean;
  animals?: import('./animals').AnimalRow[];
  petHint?: string;
  /** The same as a code. */
  found?: Saying;
  walking?: string;
  /** In the arena, waiting or fighting, and in no region. */
  arena?: true;
  duel?: import('./versus').DuelView;
  challenge?: import('./versus').ChallengeView;
  lobby?: import('./runs').LobbyView;
  run?: import('./runs').Outing;
  trip?: import('./expedition').HuntView;
  winter: boolean;
  iceOpen: boolean;
  camps: number[];
  /** Seconds to the first expected return per cleared camp. Omitted if none are waiting. */
  campWait?: number[];
  full: boolean;
  actors: Compact[];
  slots: number[];
  motion: Motion[];
  removed: number[];
  events: Effect[];
  aimed?: string[];
  gate: GateInfo;
  rift?: import('./rift').RiftView;
  /** Missing at rest with the bell ready. No identities are sent outside interest range. */
  warden?: { wait: number } | {
    count: number;
    joined: boolean;
    untouched: boolean;
    entrants?: number;
    phase?: 1 | 2;
    move?: 'fan' | 'ring';
    opening?: number;
  };
  trees: TreeState[];
  dash: number;
  cast: number;
  /** Since version 3: ticks until each skill is ready again, without those that are. */
  rests?: Partial<Record<Slot, number>>;
  /** Since version 3: why the last press of a slot did nothing. */
  refused?: [slot: Slot, why: import('./skills').Reason];
  /** Since version 3, and only for whoever has all the skills of his calling. */
  craft?: import('./crafts/craft').Seen;
  /** Since version 3: the circles of this fighter that are on the ground. */
  rings?: number[];
  noTarget?: true;
  refund?: number;
  guard: boolean;
  still: number;
  /** Ticks left to steer the third blow after a parry, and to answer whoever was dodged. */
  turn?: number;
  chase?: number;
  auto: boolean;
  dead: number;
  fallen?: string;
  /** The same as a code. */
  fell?: Saying;
  blessing?: number;
  ambushes?: number[];
  combat: boolean;
  souls: number;
  online: number;
  shards: number;
  held: boolean;
};
/** What the server says, as codes and what goes into them. The sentence is for a page from before the codes, and for one
 * that does not know the code. A server from before them sends the sentence alone. */
export type Spoken = { message: string; said?: Saying[] };
export type Reply =
  | Frame
  | { op: 'welcome'; me: string; epoch: string; hero: Hero; receipt: string; said?: Saying[]; at?: number }
  | { op: 'hall'; view: import('./community').HallView }
  | { op: 'arena'; view: import('./versus').ArenaView }
  | { op: 'friends'; view: import('./versus').FriendsView }
  | ({ op: 'hero'; hero: Hero } & Spoken)
  | ({ op: 'notice'; refused?: true } & Spoken)
  | { op: 'saving'; active: boolean }
  | { op: 'team'; members: Member[]; invite?: { name: string; id: string }; ping?: Signal }
  | { op: 'ping'; nonce: number }
  | ({ op: 'blocked' } & Spoken);
export const label: Record<Kind, string> = {
  husk: 'Xác đuối',
  brute: 'Thạch quỷ',
  wisp: 'Ma đèn',
  gate: 'Quỷ Môn',
  warden: 'Thạch Vệ',
  dummy: 'Hình nhân',
  dragon: 'Giao Long',
  giant: 'Vạn Cốt',
  fox: 'Cửu Vĩ Hồ',
  ronin: 'Kiếm sĩ',
};
