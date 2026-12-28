import { grant, pouchSize, type Hero, type Reward } from './build';
import { requireRule } from './rules';
import { add, stock } from './workshop';
import { bruteCamp, camps } from './shore';

export type Gather = 'ore' | 'reed';
export type Stamp = { run: string; seconds: number };
export type HuntEvent = Stamp & { id: string; reason?: string; gather?: Gather; waits: number; passed: number };
type Report = Stamp & {
  xp: number;
  ash: number;
  kills: number;
  amount: number;
  gather?: Gather;
  reason?: string;
  waits: number;
  passed: number;
};
export type HuntLog = { known: number[]; fraction: number; earned: number[]; gathered: number[]; reports: Report[] };
export const newLog = (): HuntLog => ({ known: [], fraction: 0, earned: [], gathered: [], reports: [] });
export function journal(h: Hero) {
  return h.journey?.active && h.journey.features.includes('auto') ? h.journey.hunt : undefined;
}
export const ordinary = (i: number) => Number.isInteger(i) && i >= 0 && i < camps.length && i !== bruteCamp;
const day = 86400000;
export function budget(log: HuntLog, now: number) {
  const recent = log.earned.filter((t) => t > now - day);
  return {
    day: 360 - recent.length,
    minute: 9 - recent.filter((t) => t > now - 60000).length,
    materials: 8 - log.gathered.filter((t) => t > now - day).length,
    next: recent.length >= 360 ? recent[0] + day : 0,
  };
}
export const packed = (h: Hero) => (h.bag?.pouch.length ?? 0) >= pouchSize;
export function canHunt(h: Hero, now: number) {
  const log = journal(h);
  if (!log) return 'Chưa mở tự săn';
  if (!h.linked) return 'Cần liên kết tài khoản trong Nhật ký, mục Khôi phục khi máy chủ mở đăng nhập';
  if (!h.journey?.story.choices.length) return 'Hoàn tất chương I bằng tay trước';
  if (!log.known.length) return 'Hạ quái ở một bãi thường để nhớ đường';
  if (packed(h)) return 'Túi đã đầy · Cất bớt vật phẩm';
  const b = budget(log, now);
  return b.day <= 0 ? 'Hết hạn mức · Mở lại lúc ' + new Date(b.next).toISOString().slice(11, 16) + ' UTC' : '';
}
export const nodeFor = (id: Gather, i: number) => (id === 'reed' ? i === 0 : i === 6 || i === 7);
export function parseHunt(h: Hero, arg: string, now: number) {
  const reason = canHunt(h, now);
  requireRule(!reason, reason);
  const m = /^trip:(10|20|40):(25|40|60):(8|12|16):([01]):([01]):(none|reed|ore):([01248]):([0-8](?:,[0-8]){0,2})$/.exec(
    arg,
  );
  requireRule(m, 'Chọn lại tuyến săn');
  const route = m[8].split(',').map(Number),
    log = journal(h)!;
  requireRule(
    new Set(route).size === route.length && route.every((i) => ordinary(i) && log.known.includes(i)),
    'Chỉ chọn các bãi thường đã đi tay',
  );
  const gather = m[6] === 'none' ? undefined : (m[6] as Gather);
  if (gather) {
    requireRule(
      h.journey?.bench && h.journey.features.includes('jobs') && route.some((i) => nodeFor(gather, i)),
      'Chọn bãi có vật liệu và mở Sổ nghề',
    );
    requireRule(budget(log, now).materials > 0, 'Đã nhặt đủ 8 vật liệu trong 24 giờ');
  } else requireRule(m[7] === '0', 'Chưa chọn vật liệu');
  return {
    minutes: +m[1],
    retreat: +m[2],
    radius: +m[3],
    cast: m[4] === '1',
    loop: m[5] === '1',
    gather,
    limit: +m[7],
    route,
  };
}

function report(log: HuntLog, s: Stamp) {
  let r = log.reports.find((r) => r.run === s.run);
  if (!r) {
    r = { run: s.run, seconds: 0, xp: 0, ash: 0, kills: 0, amount: 0, waits: 0, passed: 0 };
    log.reports.unshift(r);
    log.reports.length = Math.min(3, log.reports.length);
  }
  r.seconds = Math.max(r.seconds, s.seconds);
  return r;
}
// Called only after acquiring the character row and recording a unique settlement source.
export function huntCredit(h: Hero, r: Reward, now: number, roll: () => number) {
  const log = journal(h);
  if (!log || !h.linked || !r.automatic || r.kind !== 'mob' || !ordinary(r.camp ?? -1)) return '';
  const summary = report(log, r.automatic);
  summary.kills++;
  log.fraction += 3;
  if (log.fraction < 5) return '';
  log.fraction -= 5;
  log.earned = log.earned.filter((t) => t > now - day);
  const b = budget(log, now);
  if (b.minute <= 0 || b.day <= 0) return '';
  log.earned.push(now);
  const before = h.ash;
  const note = grant(h, { kind: 'mob', source: r.source, family: r.family }, roll);
  summary.xp++;
  summary.ash += h.ash - before;
  return 'Tự săn · ' + note;
}
export function recordHunt(h: Hero, e: HuntEvent, now: number) {
  const log = h.journey?.hunt;
  if (!log) return '';
  const r = report(log, e);
  r.waits = e.waits;
  r.passed = e.passed;
  if (e.reason) {
    r.reason = e.reason;
    return 'Tự săn · ' + e.reason + ' · ' + r.xp + ' tu vi · ' + r.ash + ' tro';
  }
  const b = h.journey?.bench;
  if (
    !e.gather ||
    !h.linked ||
    !journal(h) ||
    !b ||
    !h.journey?.features.includes('jobs') ||
    r.reason ||
    e.seconds < (r.amount + 1) * 300
  )
    return '';
  log.gathered = log.gathered.filter((t) => t > now - day);
  if (log.gathered.length >= 8 || log.gathered.some((t) => t > now - 300000)) return '';
  log.gathered.push(now);
  add(b, e.gather, 1, true);
  r.gather = e.gather;
  r.amount++;
  return stock[e.gather] + ' · +1 khóa';
}

export type Trip = ReturnType<typeof parseHunt> & {
  run: string;
  start: number;
  index: number;
  end: number;
  target: string;
  why: string;
  path?: import('./navigation').Walk;
  empty: number;
  retry: number;
  waits: number;
  passed: number;
  gatherAt: number;
  stall: number;
  nearest: number;
  /** Camps of the route left to somebody who fights there by hand, each with the tick until which. */
  kept: Record<number, number>;
};
export type HuntView = { camp: number; seconds: number; state: 'về bến' | 'chờ' | 'đánh' | 'tới bãi' };
