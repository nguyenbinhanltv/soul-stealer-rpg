import { carryEcho, echoRun } from './heritage';
import { flag, type Hero } from './build';
import { requireRule } from './rules';
import { animals, stable } from './animals';
import type { Point } from './shore';
export const expeditions = {
  kiln: { name: 'Lò chìm', need: 'warden', entry: 'Đánh bại Thạch Vệ', bosses: ['Thợ giữ than', 'Bóng lò'], minutes: 12 },
  palace: {
    name: 'Điện Vọng Chuông',
    need: 'kiln',
    entry: 'Vượt Lò chìm',
    bosses: ['Người đưa đò', 'Đôi hộ đăng', 'Chủ chuông'],
    minutes: 30,
  },
};
export type Dungeon = keyof typeof expeditions;
export const readyPrompt = (kind: Dungeon) => expeditions[kind].name + ' · Mở Đồng hành để xác nhận';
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
export type RunBook = { tickets: Partial<Record<Dungeon, Ticket>>; clears: Record<Dungeon, number>; medals: string[] };
export const newRuns = (): RunBook => ({ tickets: {}, clears: { kiln: 0, palace: 0 }, medals: [] });
export type LobbyView = {
  kind: Dungeon;
  step: number;
  hard: boolean;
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
/** One line for each guardian and role, in the order of the five fights. */
export const duties: Record<Role, string>[] = [
  {
    lead: 'Đứng sao cho trụ than nằm giữa bạn và thủ lĩnh, dụ cú nện.',
    blade: 'Giữ đủ kiếm bay, dồn đòn ngay khi lõi lộ.',
    cover: 'Đứng sát thủ lĩnh và đỡ khi cả đội chém lõi.',
  },
  {
    lead: 'Chạm một van rồi gọi người dụ đòn.',
    blade: 'Dập van giúp người dẫn, dồn đòn khi lõi lộ.',
    cover: 'Đứng cạnh van còn lại, dụ thủ lĩnh chém trúng van.',
  },
  {
    lead: 'Chạm thuyền cho chuông sáng.',
    blade: 'Chờ sát neo, tự chém khi chuông sáng.',
    cover: 'Giữ thủ lĩnh quay lưng về phía neo.',
  },
  {
    lead: 'Thắp hai đèn, gọi tên hộ đăng cần đánh.',
    blade: 'Đánh đúng hộ đăng đang được gọi tên.',
    cover: 'Đủ hai đèn thì đỡ hoặc lướt qua đòn báo đỏ.',
  },
  {
    lead: 'Đi Nước, Lửa, Băng đúng thứ tự.',
    blade: 'Dồn đòn khi lõi lộ, dừng khi khiên dựng lại.',
    cover: 'Đỡ hoặc né đòn chuông gần người đi ấn.',
  },
];
export const stageOf = (kind: Dungeon, step: number) => (kind === 'kiln' ? step : step + 2);
/** What the hard difficulty adds to each guardian, besides its health. In the order of the five fights. */
export const perils = [
  'Hai trụ than, cú nện phải trúng cả hai.',
  'Ba van, tắt lại nếu chậm.',
  'Thuyền trôi quanh sân, phải đuổi theo.',
  'Hai hộ đăng đổi khiên nhanh hơn.',
  'Khiên dựng lại thì đi ngược ba ấn.',
];
export type Rune = Point & { label: string; done: boolean };
/** Three days, so somebody who plays a few minutes at the same hour every evening keeps the last guardian. */
export const ticketHours = 72;
export const court = { x: 0, z: 27 };
export type RunView = {
  kind: Dungeon;
  boss: string;
  step: number;
  hint: string;
  seconds: number;
  marks: Rune[];
  shield: boolean;
  alive: number;
  /** Only in company. */
  role?: Role;
  choice?: boolean;
};
export const hardMedal = (kind: Dungeon) => 'Vượt hiểm · ' + expeditions[kind].name;
/** Tu vi for each guardian, first on the story and then on the hard difficulty. The first one falls fastest and can be
 * fought again and again by giving the checkpoint up, so part of its pay waits further in. Set with
 * scripts/verify/world-dungeons.mjs: no guardian alone pays more than ten percent above a hunt. */
const pay: Record<Dungeon, number[][]> = {
  kiln: [
    [20, 28],
    [32, 40],
  ],
  palace: [
    [20, 26, 26],
    [30, 38, 40],
  ],
};
export const spoils = (kind: Dungeon, step: number, hard: boolean) => ({
  xp: pay[kind][+hard][step],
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
  requireRule(!allowed(h, kind) && ticketFor(h, kind, now), 'Không còn điểm lưu');
  delete h.journey!.runs!.tickets[kind];
  return expeditions[kind].name + ' · Đã bỏ điểm lưu';
}
export function allowed(h: Hero, kind: Dungeon) {
  if (!h.journey?.active || !h.journey.features.includes('runs') || !h.journey.runs) return 'Chưa mở phụ bản';
  return h.quests.includes(expeditions[kind].need) ? '' : expeditions[kind].entry;
}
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
  guest ? 'Tiến độ của bạn giữ nguyên' : t.step ? 'Thử lại từ điểm lưu' : 'Thử lại từ đầu';
export function passage(h: Hero, id: string, e: Passage) {
  const t = e.ticket,
    b = h.journey?.runs;
  if (!b || allowed(h, t.kind)) return '';
  const spec = expeditions[t.kind];
  const boss = spec.bosses[t.step],
    guest = e.guests?.includes(id);
  if (!e.won) {
    if (guest) return spec.name + ' · ' + boss + ' · Đi giúp đồng đội';
    const before = b.tickets[t.kind];
    if (before && t.step && t.step === before.step) carryEcho(h, before.id, t.id);
    b.tickets[t.kind] = structuredClone(t);
    return spec.name + ' · ' + boss + (t.step ? ' · Đã lưu cửa vào' : '');
  }
  if (!e.earned.includes(id)) return 'Chưa đủ công · ' + again(t, guest);
  // Both guardians of the kiln belong to one visit. The bell only asks who fought at it.
  if (!guest || t.kind === 'palace') echoRun(h, id, e, Date.now());
  const last = t.step === spec.bosses.length - 1;
  const { xp, ash } = spoils(t.kind, t.step, t.hard);
  h.xp += xp;
  h.ash += ash;
  const barn = animals(h),
    pet = barn?.pet;
  if (pet) barn.trips[pet]++;
  if (last && !guest) {
    delete b.tickets[t.kind];
    flag(h, t.kind);
    b.clears[t.kind]++;
    const badge = t.hard ? hardMedal(t.kind) : t.kind === 'kiln' ? 'Vân than' : 'Nét chuông';
    if (!b.medals.includes(badge)) b.medals.push(badge);
    if (e.ending) flag(h, 'run-' + e.ending);
  } else if (!guest) b.tickets[t.kind] = { ...structuredClone(t), step: t.step + 1 };
  return (
    boss +
    ' · +' +
    xp +
    ' tu vi · +' +
    ash +
    ' tro · ' +
    (pet ? stable[pet] + ' +1 chuyến · ' : '') +
    (guest ? 'Đã giúp đồng đội' : last ? 'Hoàn tất ' + spec.name : 'Đã lưu ải ' + (t.step + 2))
  );
}
