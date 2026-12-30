import type { Hero } from './build';
import { requireRule } from './rules';
import type { PlainCode, Saying } from './say';

/** Recruit, member, deputy and master, by the number that the book of a guild keeps. */
export const ranks = [0, 1, 2, 3] as const;
export const crests: readonly PlainCode[] = ['guild.crest0', 'guild.crest1', 'guild.crest2', 'guild.crest3'];
export const notices = [0, 1, 2, 3, 4, 5] as const;
export const greetings: readonly PlainCode[] = [
  'dealings.greeting0',
  'dealings.greeting1',
  'dealings.greeting2',
  'dealings.greeting3',
  'dealings.greeting4',
];
/** Lantern colours of a guild. The first is the light every lantern has. */
export const dyes = [0, 1, 2, 3] as const;
/** When a guild or a member is usually here, one bit for each part of the day. */
export const dayparts: readonly (readonly [PlainCode, string])[] = [
  ['guild.morning', '5–11'],
  ['guild.noon', '11–14'],
  ['guild.afternoon', '14–18'],
  ['guild.evening', '18–23'],
  ['guild.night', '23–5'],
];
export const hoursOf = (n = 0) => dayparts.filter((_, i) => n & (1 << i)).map(([name]) => name);
export const complaints: readonly PlainCode[] = ['guild.harassment', 'guild.cheating', 'guild.dispute', 'guild.badName'];
export type Peer = { id: string; name: string };
/** `points` is the lifetime total on the board. `work` counts only what was given to the work in progress. `trial` is
 * until when a recruit stays one, `shown` when their copy was last put up. */
export type GuildMember = Peer & {
  rank: number;
  since: number;
  points: number;
  work?: number;
  gave?: { day: string; n: number };
  display?: string;
  shown?: number;
  trial?: number;
  hours?: number;
};
export const trialTime = 72 * 3600000;
/** What somebody may do. Whoever came before there were recruits has no trial and counts as a member, and so does a
 * recruit whom nobody has raised in 72 hours. */
export const standing = (m: { rank: number; trial?: number }, now: number) => m.rank || ((m.trial ?? 0) > now ? 0 : 1);
/** Promotion may end probation early. The three days of membership still apply at sign-up and entry. */
export const canHoldLamp = (m: Pick<GuildMember, 'rank' | 'trial' | 'since'>, now: number) =>
  !!standing(m, now) && now - m.since >= 72 * 3600000;
export type GuildListing = {
  id: string;
  name: string;
  crest: number;
  count: number;
  closed: boolean;
  asked: boolean;
  invited: boolean;
  hours?: number;
  greet?: number;
};
export type Exhibit = Peer & { what: string };
/** The day in front of a line in the book of a guild. The result of a war stands there without one. */
export const dayOf = (line: string) => /^\d{4}-\d\d-\d\d · /.exec(line)?.[0] ?? '';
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
  /** What the lines of the book say, for whoever reads them in another language. An older release writes and removes lines
   * without it, so each one goes with a line of the same words, and a line may have none. */
  told?: { line: string; said: Saying[] }[];
  message: number;
  closing?: number;
  successor?: { id: string; end: number; voters?: string[] };
  points: number;
  stage: number;
  flags: number;
  hours?: number;
  /** Who has taken on what the board asks for now. */
  takers?: string[];
  /** Lamps hung at the guild house for ash. */
  lights?: number;
  greet?: number;
  dye?: number;
};
export type Report = {
  id: string;
  at: number;
  from: string;
  target: Peer;
  reason: number;
  ref?: string;
  /** Until when its target is restricted, so that a wrong restriction can be lifted from here. */
  held?: number;
  review?: import('./market').Review;
  parcel?: import('./market').Parcel;
};
export type Friendship = {
  blocks: Peer[];
  muted: string[];
  quiet: boolean;
  /** Their shadow in the arena may carry their name. */
  shade?: true;
  contact: number[];
  reported: number[];
  earned: string[];
  lamps: number;
  hunted: number;
  /** Newcomers led to the shrine whose thanks were not given to a work yet, and how many it were in which week. */
  led?: number;
  leads?: { week: number; n: number };
  /** What each member carries of the guild. `stage` is the number of finished works, 0 to 3. */
  guild?: {
    id: string;
    rank: number;
    since: number;
    trial?: number;
    crest?: number;
    stage?: number;
    closing?: number;
    lights?: number;
    dye?: number;
    shown?: Exhibit[];
  };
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
  /** What the lines of its book say, each in the place of its line. */
  told?: (Saying[] | null)[];
  /** The oldest open ones. `later` counts those that did not fit. */
  cases?: Report[];
  later?: number;
  /** With the guild of each one who takes invitations. */
  near: (Peer & { guild?: GuildListing })[];
  /** Guild mates in this region who can be asked into a party. */
  mates?: string[];
  staff: boolean;
  linkedAt?: number;
};
export const social = (h: Hero) => h.journey?.friends;
export function blocked(a: Hero, aid: string, b: Hero, bid: string) {
  return !!(social(a)?.blocks.some((p) => p.id === bid) || social(b)?.blocks.some((p) => p.id === aid));
}
/** Neither has blocked the other and neither is restricted. */
export function permitted(a: Hero, aid: string, b: Hero, bid: string, now = Date.now()) {
  return (
    aid !== bid &&
    !blocked(a, aid, b, bid) &&
    (social(a)?.restricted ?? 0) <= now &&
    (social(b)?.restricted ?? 0) <= now
  );
}
/** Closed invitations stop a first contact. They do not stop the answer to one's own request. */
export const reachable = (a: Hero, aid: string, b: Hero, bid: string, now = Date.now()) =>
  permitted(a, aid, b, bid, now) && !social(b)?.quiet;
export function contact(h: Hero, now: number) {
  const s = social(h)!;
  s.contact = s.contact.filter((t) => t > now - 60000);
  requireRule(s.contact.length < 6, 'dealings.sixInvites');
  s.contact.push(now);
}
export const cleanName = (raw: string) => raw.normalize('NFC').trim().replace(/ +/g, ' ');
export function guildName(raw: string) {
  const name = cleanName(raw);
  requireRule(/^[\p{L}0-9][\p{L}\p{M}0-9 ]{2,19}$/u.test(name), 'dealings.badGuildName');
  return name;
}
/** The works of a guild. Whoever helped has the name written down among what they earned, so these stay as they are. */
export const projects = ['Nhà đèn', 'Cột cờ', 'Bia lưu danh'];
export const projectGoal = (stage: number) => [30, 60, 90][stage] ?? 0;
export const lightPrices = [120, 240, 360, 480];
/** Points for the work: ten hand kills, a bound blank, a newcomer led to the shrine. Thirty lamps, ten blanks or three
 * people finish the first one. */
export const shares = { light: 1, blank: 3, guide: 10 };
/** How many newcomers a week count for one guide. */
export const leadsAWeek = 3;
/** The copies on the shelf of the guild, the latest first. */
export const exhibits = (g: Pick<Guild, 'members'>): Exhibit[] =>
  g.members
    .filter((m) => m.display)
    .sort((a, b) => (b.shown ?? 0) - (a.shown ?? 0))
    .slice(0, 3)
    .map(({ id, name, display }) => ({ id, name, what: display! }));
/** Help with the work in progress. An older book holds only the total, so everybody in it who ever gave counts, as they
 * did before. The next gift writes the shares down for all. */
export const helped = (g: Guild, m: GuildMember) =>
  m.work ?? (g.points && g.members.every((x) => x.work === undefined) ? m.points : 0);
