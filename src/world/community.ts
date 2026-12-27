import type { Hero } from './build';
import { requireRule } from './rules';

export const ranks = ['Tân binh', 'Thành viên', 'Phó bang', 'Bang chủ'];
export const crests = ['Trúc', 'Sen', 'Chuông', 'Hạc'];
export const notices = [
  'Thắp đèn ở bến',
  'Cùng săn ở Trúc Lâm',
  'Gặp tại lò rèn',
  'Dẫn khách qua hồ',
  'Đi phụ bản',
  'Giữ đèn',
];
export const complaints = ['Quấy rối', 'Gian lận', 'Tranh chấp trao đổi', 'Tên không phù hợp'];
export type Peer = { id: string; name: string };
export type GuildMember = Peer & { rank: number; since: number; points: number; display?: string };
export type GuildListing = {
  id: string;
  name: string;
  crest: number;
  count: number;
  closed: boolean;
  asked: boolean;
  invited: boolean;
};
export type Guild = {
  id: string;
  name: string;
  crest: number;
  owner: string;
  active: number;
  members: GuildMember[];
  requests: Peer[];
  invited: string[];
  log: string[];
  message: number;
  closing?: number;
  successor?: { id: string; end: number; voters?: string[] };
  points: number;
  stage: number;
  flags: number;
};
export type Report = {
  id: string;
  at: number;
  from: string;
  target: Peer;
  reason: number;
  ref?: string;
  review?: import('./market').Review;
};
export type Friendship = {
  blocks: Peer[];
  muted: string[];
  quiet: boolean;
  contact: number[];
  reported: number[];
  earned: string[];
  lamps: number;
  hunted: number;
  guild?: { id: string; rank: number; since: number };
  restricted?: number;
};
export const newFriends = (): Friendship => ({
  blocks: [],
  muted: [],
  quiet: false,
  contact: [],
  reported: [],
  earned: [],
  lamps: 0,
  hunted: 0,
});
export type HallView = {
  war?: import('./versus').Banner;
  market?: import('./market').MarketView;
  at: number;
  directory: GuildListing[];
  guildPage: import('./pages').Cut;
  look: import('./pages').Look;
  guild?: Guild;
  cases?: Report[];
  near: Peer[];
  staff: boolean;
  linkedAt?: number;
};
export const social = (h: Hero) => h.journey?.friends;
export function blocked(a: Hero, aid: string, b: Hero, bid: string) {
  return !!(social(a)?.blocks.some((p) => p.id === bid) || social(b)?.blocks.some((p) => p.id === aid));
}
export function reachable(a: Hero, aid: string, b: Hero, bid: string, now = Date.now()) {
  return (
    aid !== bid &&
    !blocked(a, aid, b, bid) &&
    !social(b)?.quiet &&
    (social(a)?.restricted ?? 0) <= now &&
    (social(b)?.restricted ?? 0) <= now
  );
}
export function contact(h: Hero, now: number) {
  const s = social(h)!;
  s.contact = s.contact.filter((t) => t > now - 60000);
  requireRule(s.contact.length < 6, 'Đã gửi sáu lời mời trong phút này');
  s.contact.push(now);
}
export const cleanName = (raw: string) => raw.normalize('NFC').trim().replace(/ +/g, ' ');
export function guildName(raw: string) {
  const name = cleanName(raw);
  requireRule(/^[\p{L}0-9][\p{L}\p{M}0-9 ]{2,19}$/u.test(name), 'Tên bang cần 3–20 chữ hoặc số');
  return name;
}
export const projects = ['Nhà đèn', 'Cột cờ', 'Bia lưu danh'];
export const projectGoal = (stage: number) => [30, 60, 90][stage] ?? 0;
