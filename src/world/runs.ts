import { carryEcho, echoRun } from './heritage';
import { ashSaid, flag, type Hero } from './build';
import { requireRule } from './rules';
import { animals } from './animals';
import type { Grade, HuntView } from './hunts';
import { lordFell, lordSaid, pickOpened, picks } from './relics';
import { enabled } from './journey';
import { isLord, type LordView } from './lords';
import { HZ } from './protocol';
import { joined, say, textOf, thing, type PlainCode, type Said, type Saying } from './say';
import { distance, offset, toward, type Point } from './shore';
/** Everybody who is fought behind these doors. What is told of one of them, here or on the server, hangs on this name and
 * never on a place in a list, so that a fight can come or go without moving the others. */
export const fights = {
  keeper: 'Thợ giữ than',
  shade: 'Bóng lò',
  ferryman: 'Người đưa đò',
  twins: 'Đôi hộ đăng',
  bell: 'Chủ chuông',
  dragon: 'Giao Long',
  giant: 'Vạn Cốt',
  fox: 'Cửu Vĩ Hồ',
};
export type Fight = keyof typeof fights;
type Expedition = { name: string; need: string; entry: PlainCode; fights: Fight[]; minutes: number; badge: string };
export const expeditions = {
  kiln: { name: 'Lò chìm', need: 'warden', entry: 'refusals.beatWarden', fights: ['keeper', 'shade'], minutes: 12, badge: 'Vân than' },
  palace: {
    name: 'Điện Vọng Chuông',
    need: 'kiln',
    entry: 'refusals.passKiln',
    fights: ['ferryman', 'twins', 'bell'],
    minutes: 30,
    badge: 'Nét chuông',
  },
  // Each of the lords of the Tower holds one by himself, and so can come without the others. Its name is his kind.
  dragon: {
    name: 'Vực Rồng',
    need: 'palace',
    entry: 'lords.dragonEntry',
    fights: ['dragon'],
    minutes: 10,
    badge: 'Vảy rồng',
  },
  giant: {
    name: 'Đồi Xương',
    need: 'dragon',
    entry: 'lords.giantEntry',
    fights: ['giant'],
    minutes: 10,
    badge: 'Đốt xương',
  },
  fox: {
    name: 'Động Hồ Ly',
    need: 'giant',
    entry: 'lords.foxEntry',
    fights: ['fox'],
    minutes: 10,
    badge: 'Lửa hồ ly',
  },
} satisfies Record<string, Expedition>;
export type Dungeon = keyof typeof expeditions;
/** The doors somebody sees. Those of the lords have a switch of their own. */
export const doorsOf = (h: Hero) => (Object.keys(expeditions) as Dungeon[]).filter((kind) => !isLord(kind) || enabled(h, 'lords'));
/** A ticket says how far somebody has come, and this who stands there. */
export const fightAt = (kind: Dungeon, step: number): Fight => expeditions[kind].fights[step];
/** What a door is called. `things.fox` is the one of the bamboo forest. */
export const doorSaid = (kind: Dungeon): Saying => (isLord(kind) ? say(`lords.${kind}Place`) : thing(kind));
export const readyPrompt = (kind: Dungeon) => say('tidings.dungeonReady', { dungeon: doorSaid(kind) });
export type Ticket = {
  id: string;
  v: 1;
  kind: Dungeon;
  hard: boolean;
  step: number;
  seed: number;
  expires: number;
  members: string[];
};
export type BossEffort = { ticks: number; hits: number; solved: boolean; defended: boolean };
export type Passage = {
  ticket: Ticket;
  won: boolean;
  earned: string[];
  /** Members who help at a stage that is not their own next one. They are paid like everybody else and keep their own
   * checkpoint, and nothing here counts as the end of a dungeon they have not walked through. */
  guests?: string[];
  ending?: string;
  proof?: Record<string, BossEffort>;
};
export type RunBook = { tickets: Partial<Record<Dungeon, Ticket>>; clears: Partial<Record<Dungeon, number>>; medals: string[] };
export const newRuns = (): RunBook => ({ tickets: {}, clears: { kiln: 0, palace: 0 }, medals: [] });
export type LobbyView = Gathering & ({ kind: Dungeon; step: number; hard: boolean } | { kind: 'hunt'; grade: Grade });
type Gathering = {
  names: string[];
  ready: boolean[];
  left: number;
  mine: number;
  search: boolean;
  /** Seconds this member has been searching without anybody else. */
  waited?: number;
  /** Somebody else is searching for this stage with the other kind of signals. */
  apart?: true;
  /** What each member would like to do, in the order of the names. */
  roles: Role[];
  language: string;
};
/** A wish that helps strangers divide the work. It changes no number and closes no door. */
export const roles = { lead: 'Dẫn đường', blade: 'Phá trận', cover: 'Hộ vệ' };
export type Role = keyof typeof roles;
/** One line for each fight and role. */
export const duties: Record<Fight, Record<Role, string>> = {
  keeper: {
    lead: 'Đứng sao cho trụ than nằm giữa bạn và thủ lĩnh, dụ cú nện.',
    blade: 'Giữ đủ kiếm bay, dồn đòn ngay khi lõi lộ.',
    cover: 'Đứng sát thủ lĩnh và đỡ khi cả đội chém lõi.',
  },
  shade: {
    lead: 'Chạm một van rồi gọi người dụ đòn.',
    blade: 'Dập van giúp người dẫn, dồn đòn khi lõi lộ.',
    cover: 'Đứng cạnh van còn lại, dụ thủ lĩnh chém trúng van.',
  },
  ferryman: {
    lead: 'Chạm thuyền rồi dẫn nó tới neo.',
    blade: 'Chờ sát neo, tự tay chém khi chuông sáng.',
    cover: 'Giữ thủ lĩnh quay lưng về phía thuyền, hoặc đỡ cú nện.',
  },
  twins: {
    lead: 'Thắp hai đèn, gọi tên hộ đăng cần đánh.',
    blade: 'Đánh đúng hộ đăng đang được gọi tên.',
    cover: 'Đủ hai đèn thì đỡ hoặc lướt qua đòn báo đỏ.',
  },
  bell: {
    lead: 'Đi Nước, Lửa, Băng đúng thứ tự.',
    blade: 'Dồn đòn khi lõi lộ, dừng khi khiên dựng lại.',
    cover: 'Đỡ hoặc né đòn chuông gần người đi ấn.',
  },
  dragon: {
    lead: 'Theo dõi vệt nước, báo chỗ nó trồi lên và khe hở của lũ.',
    blade: 'Bám sát đầu rồng, dồn đòn khi nó đuối sức.',
    cover: 'Đứng gần đầu rồng, đỡ cú đớp cho cả đội.',
  },
  giant: {
    lead: 'Đứng xa nó để dụ tay đánh xuống chỗ trống.',
    blade: 'Dồn đòn vào bàn tay vừa đánh, trước khi nó rút về.',
    cover: 'Đỡ bàn tay giáng và cánh tay quét cho cả đội.',
  },
  fox: {
    lead: 'Nhìn mặt nước tìm con thật, báo chỗ nó ngồi.',
    blade: 'Dồn đòn khi nó choáng hoặc thở dốc.',
    cover: 'Đứng gần nó, đỡ cú vồ cho cả đội.',
  },
};
/** What the hard difficulty adds to each fight, besides health. */
export const perils: Record<Fight, string> = {
  keeper: 'Hai trụ than, cú nện phải trúng cả hai.',
  shade: 'Ba van, tắt lại nếu chậm.',
  ferryman: 'Thuyền trôi quanh sân, phải đuổi theo.',
  twins: 'Hai hộ đăng đổi khiên nhanh hơn.',
  bell: 'Khiên dựng lại thì đi ngược ba ấn.',
  dragon: 'Lũ dâng hai lần, khe lần sau nằm chỗ khác.',
  giant: 'Bàn tay đang hở quặp lại một lần trước khi rút về.',
  fox: 'Giữa mê trận, sương phủ thêm lần nữa và chúng đổi chỗ.',
};
/** What the floor does, for whoever commands it. */
export const omens: Partial<Record<Fight, string>> = {
  ferryman:
    'Nước chảy theo mũi tên trên sàn, cuốn chậm cả người lẫn thuyền. Cú nện không ai đỡ sẽ đánh thuyền về chỗ cũ.',
  bell: 'Cứ hai đòn, chuông gọi lại một thế. Nước đẩy lùi, lửa cháy trên sàn, băng làm trượt chân. Dấu hiện trước một giây.',
  dragon: 'Rồng lặn thì không gì chạm tới. Vệt nước chỉ chỗ nó trồi lên. Lũ là bức tường nước có một khe hở.',
  giant: 'Nó đứng yên một chỗ, không gì chạm tới. Chỉ bàn tay vừa đánh mới hở, cho tới khi rút về.',
  fox: 'Tan vào sương, nó hiện ra thành nhiều con và Tự đánh dừng lại. Chỉ con thật soi bóng dưới nước. Đánh nhầm thì lửa bùng dưới chân người đánh.',
};
/** A place on the floor, what it is called, and the same as a code. */
export type Rune = Point & { label: string; said?: Saying; done: boolean };
/** What stands on the floor of the dungeons, by its line in the dictionary. */
export type Mark =
  | `${'west' | 'east' | 'north' | 'south'}${'Pillar' | 'Valve' | 'Lamp'}`
  | ('coalPillar' | 'boat' | 'anchor' | 'water' | 'fire' | 'ice');
const boat = say('dungeons.boat');
/** The mark that is led about, drawn as the boat itself. A server from before the codes only sends what it is called. */
export const boatOf = (marks: Rune[]) => marks.find((m) => (m.said ? m.said.code === boat.code : m.label === textOf(boat)));
/** Water, fire or ice on the floor. Its shape is shown before it does anything, from `lands` until `ends` it works. */
export type Ground = Point & {
  kind: 'water' | 'fire' | 'ice';
  /** The way the water runs. A lane begins at its point, the other two lie around theirs. */
  face: number;
  /** Length of a lane, radius of the others. */
  reach: number;
  width?: number;
  /** Ticks, as in the frame. */
  lands: number;
  ends: number;
  /** A blow of the bell. The lanes of the ferryman are none. */
  blow?: true;
};
/** Ticks from the first sight of it until it works. */
export const notice = (g: Pick<Ground, 'blow'>) => (g.blow ? HZ : 1.5 * HZ);
/** Metres a second. A lane runs five times slower than anybody walks. */
export const flow = (g: Pick<Ground, 'blow'>) => (g.blow ? 6 : 1.2);
/** The same shape is felt by the rules and drawn on the floor. */
export function covers(g: Ground, p: Point, margin = 0) {
  const d = distance(g, p);
  if (g.kind !== 'water') return d <= g.reach + margin;
  const turn = toward(g, p) - g.face,
    along = d * Math.cos(turn);
  return along >= -margin && along <= g.reach + margin && Math.abs(d * Math.sin(turn)) <= g.width! / 2 + margin;
}
/** Three days, so somebody who plays a few minutes at the same hour every evening keeps the last guardian. */
export const ticketHours = 72;
export const court = { x: 0, z: 27 };
/** Where the giant stands, at the edge of the court, and the point a little before him about which his arm goes round. */
export const rooted = { home: offset(court, Math.PI, 12.2), turns: offset(court, Math.PI, 10.5) };
export type RunView = {
  kind: Dungeon;
  boss: string;
  step: number;
  hint: string;
  seconds: number;
  marks: Rune[];
  /** The hint as codes, and what the guardians are called, by the number of each. */
  said?: { hint: Saying[]; foes: Record<string, Saying> };
  ground?: Ground[];
  shield: boolean;
  alive: number;
  /** Only in company. */
  role?: Role;
  choice?: boolean;
  /** What the lord of the Tower who is fought here does. */
  lord?: LordView;
};
/** A private room as its fighters see it. */
export type Outing = RunView | HuntView;
export const hardMedal = (kind: Dungeon) => 'Vượt hiểm · ' + expeditions[kind].name;
/** Tu vi for each guardian, first on the story and then on the hard difficulty. The first one falls fastest and can be
 * fought again and again by giving the checkpoint up, so part of its pay waits further in. Set with
 * scripts/verify/world-dungeons.mjs: no guardian alone pays more than ten percent above a hunt. */
const pay: Record<Fight, [story: number, hard: number]> = {
  keeper: [20, 32],
  shade: [28, 40],
  ferryman: [20, 30],
  twins: [26, 38],
  bell: [26, 40],
  dragon: [26, 40],
  giant: [26, 40],
  fox: [26, 40],
};
export const spoils = (kind: Dungeon, step: number, hard: boolean) => ({
  xp: pay[fightAt(kind, step)][+hard],
  ash: hard ? 7 : 5,
});
/** What has been won and still waits. Before the first guardian there is nothing to keep, so a door that was only
 * entered binds nobody to its difficulty. */
export const ticketFor = (h: Hero, kind: Dungeon, now: number) => {
  const t = h.journey?.runs?.tickets[kind];
  return t && t.v === 1 && t.step > 0 && t.expires > now ? t : undefined;
};
/** Whether this stage is the next one of this player. Anybody else comes as a helper. */
export function isNext(h: Hero, at: Pick<Ticket, 'kind' | 'step' | 'hard'>, now: number) {
  const t = ticketFor(h, at.kind, now);
  return t ? t.step === at.step && t.hard === at.hard : !at.step;
}
/** Gives up the stages won so far, so that the dungeon starts again on either difficulty. What was paid stays paid. */
export function dropTicket(h: Hero, kind: Dungeon, now: number) {
  requireRule(!allowed(h, kind) && ticketFor(h, kind, now), 'refusals.noCheckpoint');
  delete h.journey!.runs!.tickets[kind];
  return say('receipts.ticketDropped', { dungeon: doorSaid(kind) });
}
/** Why this dungeon is still closed. */
export function allowed(h: Hero, kind: Dungeon): Saying | undefined {
  if (!h.journey?.active || !h.journey.features.includes('runs') || !h.journey.runs) return say('refusals.runsClosed');
  if (!doorsOf(h).includes(kind)) return say('refusals.runClosed');
  if (!h.quests.includes(expeditions[kind].need)) return say(expeditions[kind].entry);
}
/** The door that somebody has come to and has not been through yet. */
export const nextDoor = (h: Hero) => doorsOf(h).find((kind) => !allowed(h, kind) && !h.quests.includes(kind));
/** What was decided before the last guardian, for the chapter that asks again. Both choices stay open there. */
export function vowed(h: Hero) {
  const boat = h.quests.includes('run-boat'),
    bell = h.quests.includes('run-bell');
  if (!boat && !bell) return '';
  const deed = boat && bell ? 'từng giữ thuyền, cũng từng phá chuông' : boat ? 'đã giữ thuyền' : 'đã phá chuông';
  return 'Trong Điện Vọng Chuông, con ' + deed + '.';
}
/** Where somebody stands after a stage that was not won for them. */
export const again = (t: Pick<Ticket, 'step'>, guest = false) =>
  say(guest ? 'receipts.progressKept' : t.step ? 'receipts.againFromSave' : 'receipts.againFromStart');
export function passage(h: Hero, id: string, e: Passage): Said {
  const t = e.ticket,
    b = h.journey?.runs;
  if (!b || allowed(h, t.kind)) return [];
  const spec = expeditions[t.kind];
  const fight = fightAt(t.kind, t.step),
    place = { dungeon: doorSaid(t.kind), lord: lordSaid(fight) },
    guest = e.guests?.includes(id);
  if (!e.won) {
    if (guest) return say('receipts.helping', place);
    const before = b.tickets[t.kind];
    if (before && t.step && t.step === before.step) carryEcho(h, before.id, t.id);
    b.tickets[t.kind] = structuredClone(t);
    return say(t.step ? 'receipts.doorSaved' : 'receipts.atDoor', place);
  }
  if (!e.earned.includes(id)) return [say('receipts.notEnough'), again(t, guest)];
  // Both guardians of the kiln belong to one visit. The bell only asks who fought at it.
  if (!guest || t.kind === 'palace') echoRun(h, id, e, Date.now());
  const last = t.step === spec.fights.length - 1,
    left = lordFell(h, fight),
    had = picks(h);
  const { xp, ash } = spoils(t.kind, t.step, t.hard);
  h.xp += xp;
  h.ash += ash;
  const barn = animals(h),
    pet = barn?.pet;
  if (pet) barn.trips[pet]++;
  if (last && !guest) {
    delete b.tickets[t.kind];
    flag(h, t.kind);
    b.clears[t.kind] = (b.clears[t.kind] ?? 0) + 1;
    const badge = t.hard ? hardMedal(t.kind) : spec.badge;
    if (!b.medals.includes(badge)) b.medals.push(badge);
    if (e.ending) flag(h, 'run-' + e.ending);
  } else if (!guest) b.tickets[t.kind] = { ...structuredClone(t), step: t.step + 1 };
  return joined(
    say('receipts.lordFell', { lord: place.lord }),
    say('receipts.gain', { xp }),
    ashSaid(ash),
    pet && say('receipts.trips', { pet: thing(pet) }),
    guest
      ? say('receipts.helpedOut')
      : last
        ? say('receipts.dungeonDone', { dungeon: place.dungeon })
        : say('receipts.stageSaved', { step: t.step + 2 }),
    left,
    pickOpened(h, had),
  );
}
