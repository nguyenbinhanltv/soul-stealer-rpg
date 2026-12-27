import { echoRun } from './heritage';
import { flag, type Hero } from './build';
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
    lead: 'Chạm một van rồi gọi người tới van còn lại.',
    blade: 'Tới van còn lại trước khi van đầu tắt.',
    cover: 'Giữ thủ lĩnh ở giữa, xa hai người chạm van.',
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
export const spoils = (hard: boolean) => (hard ? { xp: 36, ash: 7 } : { xp: 24, ash: 5 });
export const ticketFor = (h: Hero, kind: Dungeon, now: number) => {
  const t = h.journey?.runs?.tickets[kind];
  return t && t.v === 1 && t.expires > now ? t : undefined;
};
export function allowed(h: Hero, kind: Dungeon) {
  if (!h.journey?.active || !h.journey.features.includes('runs') || !h.journey.runs) return 'Chưa mở phụ bản';
  return h.quests.includes(expeditions[kind].need) ? '' : expeditions[kind].entry;
}
export function passage(h: Hero, id: string, e: Passage) {
  const t = e.ticket,
    b = h.journey?.runs;
  if (!b || allowed(h, t.kind)) return '';
  const spec = expeditions[t.kind];
  const boss = spec.bosses[t.step];
  if (!e.won) {
    b.tickets[t.kind] = structuredClone(t);
    return spec.name + ' · ' + boss + ' · Đã lưu cửa vào';
  }
  if (!e.earned.includes(id)) return 'Chưa đủ công · Giữ điểm lưu trước ải';
  echoRun(h, id, e, Date.now());
  const last = t.step === spec.bosses.length - 1;
  const { xp, ash } = spoils(t.hard);
  h.xp += xp;
  h.ash += ash;
  if (last) {
    delete b.tickets[t.kind];
    flag(h, t.kind);
    b.clears[t.kind]++;
    const badge = t.hard ? hardMedal(t.kind) : t.kind === 'kiln' ? 'Vân than' : 'Nét chuông';
    if (!b.medals.includes(badge)) b.medals.push(badge);
    if (e.ending) flag(h, 'run-' + e.ending);
  } else b.tickets[t.kind] = { ...structuredClone(t), step: t.step + 1 };
  return (
    boss + ' · +' + xp + ' tu vi · +' + ash + ' tro · ' + (last ? 'Hoàn tất ' + spec.name : 'Đã lưu ải ' + (t.step + 2))
  );
}
