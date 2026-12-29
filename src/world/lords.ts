import { HZ, type Pose } from './protocol';
import type { Outing } from './runs';
import { distance, offset, toward, type Point } from './shore';

/** The lords of the Tower who also hold a dungeon each. They are moved by their own room and by nothing else. */
export const lordKinds = ['dragon', 'giant', 'fox'] as const;
export type LordKind = (typeof lordKinds)[number];
export const isLord = (kind: string): kind is LordKind => (lordKinds as readonly string[]).includes(kind);

/** A piece of the floor. Whoever stands on it is met, and the page draws it from these numbers and no others. */
export type Plate = Point & {
  /** A slice of a disc, a straight strip that begins at its point, or a strip along an arc around its point. */
  shape: 'fan' | 'lane' | 'band';
  face: number;
  /** How far a fan or a lane goes, or how far out the middle line of a band lies. */
  reach: number;
  /** Half of the angle over which a fan or a band opens. */
  half?: number;
  /** Across a lane or a band. */
  width?: number;
};
/** A blow of a lord. Its whole plate is shown before anything happens there. */
export type Stroke = Plate & {
  id: number;
  /** Ticks, as in the frame: when it was first shown, when it strikes, and when that is over. */
  from: number;
  lands: number;
  ends: number;
  /** One that runs strikes only where its front is: along a lane, round a fan, or as a ring that closes on its middle. */
  run?: 'on' | 'in' | 'left' | 'right';
  /** Water, bone and fire. No guard turns them, so one has to be elsewhere, or dash. */
  firm?: true;
};
/** What the server says while one fights them. The page has the same lines in both languages, src/i18n. */
export const tips = {
  dragonWater: 'Nhìn mặt nước, vệt nước chỉ chỗ nó trồi lên.',
  dragonSwims: 'Nó bơi quanh sân. Đuổi theo hoặc chờ nó tới.',
  dragonBites: 'Đỡ hoặc né cú đớp.',
  dragonOpen: 'Đầu rồng nằm đó. Tấn công!',
  dragonCoils: 'Nó đang quây vòng. Đừng đứng trên thân rồng.',
  dragonRolls: 'Rời khỏi thân rồng, vào trong hoặc ra ngoài vòng.',
  dragonDives: 'Dưới nước không gì chạm tới nó. Theo dõi vệt nước.',
  dragonBursts: 'Nó sắp trồi lên. Rời vòng đỏ!',
  dragonSpent: 'Nó đuối sức. Tấn công!',
  dragonRoars: 'Giao Long nổi giận. Đánh khi nó gầm.',
  dragonCalls: 'Nó sắp gọi lũ. Tìm khe hở.',
  dragonFlood: 'Vào khe hở, hoặc lướt xuyên lũ.',
  giantWaits: 'Nó không rời chỗ. Chờ bàn tay đánh xuống.',
  giantPalm: 'Tay nó giáng xuống. Đỡ, hoặc rời vòng đỏ.',
  giantDig: 'Tay nó chui lên từ dưới đất. Rời vòng đỏ!',
  giantSweep: 'Cánh tay quét ngang. Đỡ, hoặc lướt xuyên qua.',
  giantClap: 'Hai tay sắp vỗ vào nhau. Rời dải đỏ!',
  giantGnaw: 'Nó cúi xuống cắn. Đỡ, hoặc lùi ra.',
  giantOpen: 'Bàn tay nằm đó. Tấn công!',
  giantBites: 'Đầu nó nằm đó. Tấn công!',
  giantShuts: 'Bàn tay quặp lại! Đỡ, hoặc lùi ra.',
  giantRoars: 'Vạn Cốt nổi giận, đòn này nối đòn kia.',
  giantCalls: 'Nó gọi xương dưới đất lên.',
  giantCage: 'Lồng xương khép lại. Ra theo khe hở.',
  giantBows: 'Nó kiệt sức, đầu gục xuống. Tấn công!',
  foxCircles: 'Nó lượn quanh bạn. Bám theo mà đánh.',
  foxCrouches: 'Nó sắp vồ. Đỡ, hoặc rời vòng đỏ.',
  foxLashes: 'Đuôi nào sáng trước thì quất trước. Bước vào chỗ vừa quất xong.',
  foxFires: 'Lửa bay tới chỗ bạn vừa đứng. Đi liên tục!',
  foxOpen: 'Nó thở dốc. Tấn công!',
  foxVeils: 'Nó sắp tan vào sương.',
  foxHides: 'Chỉ con thật soi bóng dưới nước. Tự tay chém nó!',
  foxBurns: 'Nhầm bóng! Rời vòng lửa dưới chân.',
  foxLeaps: 'Chúng lần lượt lao tới. Đỡ, hoặc rời dải đỏ.',
  foxFound: 'Đúng con thật! Nó choáng, tấn công!',
  foxRoars: 'Cửu Vĩ Hồ nổi giận, sương dày thêm bóng.',
};
export type Tip = keyof typeof tips;
/** What a lord does. The page knows the motion that belongs to each. */
export type LordView = {
  /** What it is seen doing, and in which of its blows. */
  motion: 'spawn' | 'move' | 'windup' | 'attack' | 'recover' | 'roar';
  act: string;
  since: number;
  until: number;
  strokes: Stroke[];
  /** What to do about it, which is also the hint of the run. */
  tip: Tip;
  /** Nothing reaches it for now. */
  away?: true;
  /** Below half of its health it is another one. */
  roused?: true;
};

/** Ticks for which a blow of the body is shown, and one that comes out of the ground, as with the five guardians. */
export const shown = { body: 40, ground: HZ };
/** Ticks that the dragon takes to go under water, and to come up again to call the flood. */
export const swell = { sinks: 24, rises: 22 };
/** Metres from one side of a front to the other. */
export const thick = 1;
const turn = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

export function touches({ shape, half = Math.PI, width = 0, ...at }: Plate, p: Point) {
  const d = distance(at, p),
    aside = turn(toward(at, p) - at.face);
  if (shape === 'fan') return d <= at.reach && Math.abs(aside) <= half;
  if (shape === 'lane') {
    const along = d * Math.cos(aside);
    return along >= 0 && along <= at.reach && Math.abs(d * Math.sin(aside)) <= width / 2;
  }
  // Round at both ends.
  if (Math.abs(aside) <= half) return Math.abs(d - at.reach) <= width / 2;
  return distance(p, offset(at, at.face + half * Math.sign(aside), at.reach)) <= width / 2;
}
/** Where the front of a blow is on this tick, or the whole plate of one that does not run. */
export function front(s: Stroke, t: number): Plate | undefined {
  if (t < s.lands || t > s.ends) return;
  if (!s.run) return s;
  const { x, z, face, reach, half = Math.PI, width, run } = s,
    part = (t - s.lands) / (s.ends - s.lands);
  if (run === 'on') return { shape: 'lane', ...offset(s, face, reach * part - thick / 2), face, reach: thick, width };
  if (run === 'in') return { shape: 'band', x, z, face, half, reach: reach * (1 - part), width: thick };
  return { shape: 'lane', x, z, face: face + (run === 'left' ? 1 : -1) * half * (2 * part - 1), reach, width: thick };
}
/** Whether it strikes somebody who stands here on this tick. */
export function strikes(s: Stroke, p: Point, t: number) {
  const at = front(s, t);
  return !!at && touches(s, p) && touches(at, p);
}
/** What share of its way a front has behind it when its near side comes to somebody. */
function met({ run, half = Math.PI, ...s }: Stroke, p: Point) {
  const d = distance(s, p),
    aside = turn(toward(s, p) - s.face);
  if (run === 'on') return (d * Math.cos(aside) - thick / 2) / s.reach;
  if (run === 'in') return 1 - (d + thick / 2) / s.reach;
  if (d <= thick / 2) return 0;
  return ((run === 'left' ? aside : -aside) - Math.asin(thick / 2 / d) + half) / (2 * half);
}
/** The tick on which it reaches somebody who stays where he is, or none if it never does. */
export function arrives(s: Stroke, p: Point) {
  if (!touches(s, p)) return;
  if (!s.run) return s.lands;
  for (let t = Math.max(s.lands, Math.floor(s.lands + met(s, p) * (s.ends - s.lands))); t <= s.ends; t++) if (strikes(s, p, t)) return t;
}
/** The next blow that will find somebody here: when, and from where it comes. Without `all`, only those a guard turns. */
export function nextBlow(strokes: readonly Stroke[], p: Point, t: number, all = false) {
  let first: (Point & { id: number; warn: number }) | undefined;
  for (const s of strokes) {
    if ((s.firm && !all) || s.ends < t) continue;
    const warn = arrives(s, p);
    if (warn === undefined || warn < t || (first && first.warn <= warn)) continue;
    first = { x: s.x, z: s.z, id: s.id, warn };
  }
  return first;
}
/** Every blow that somebody inside sees coming. */
export const strokesIn = (run?: Outing): readonly Stroke[] => (run && run.kind !== 'hunt' && run.lord?.strokes) || [];
/** The lord himself among the actors of a frame. His shadows are of his kind too and come after him. */
export const lordAmong = (actors: Iterable<Pose>) => {
  let lord: Pose | undefined;
  for (const a of actors) if (isLord(a.kind) && (!lord || Number(a.id.slice(1)) < Number(lord.id.slice(1)))) lord = a;
  return lord;
};
