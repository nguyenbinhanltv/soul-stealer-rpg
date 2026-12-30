import type { Hero, Preset } from './build';
import { enabled, type Site } from './journey';
import { isLord } from './lords';
import { HZ, type Frame } from './protocol';
import { requireRule } from './rules';
import { numbered, say, type Saying } from './say';
import { doorsOf, expeditions, fightAt, fights, type Dungeon, type Fight } from './runs';
import { distance, places } from './shore';

/** What lies in the two places beside the weapon and the charm. None of these gives a number: each changes one rule of a
 * fight, and `rule` says all of it. `takes` is the part of the usual rule that goes with it, for the card. `lord` is whose
 * treasure it is. The others are the first set, which everybody picks from. */
type Piece = { place: 'robe' | 'jade'; name: string; rule: string; takes?: string; lord?: Fight };
export const robes = {
  leaf: { place: 'robe', name: 'Áo Lá Trúc', rule: 'Quái ngoài bãi chỉ để ý tới bạn sau khi bạn ra tay.' },
  cloud: { place: 'robe', name: 'Áo Mây Trôi', rule: 'Đỡ chuẩn xong là lướt lại được ngay.' },
  ember: { place: 'robe', name: 'Áo Giữ Than', rule: 'Còn tư thế thì không đòn nào của bạn bị ngắt.', lord: 'keeper' },
  shade: { place: 'robe', name: 'Áo Bóng Lò', rule: 'Lướt được hai lần liền, lần thứ hai chỉ để né.', lord: 'shade' },
  ferry: { place: 'robe', name: 'Áo Đưa Đò', rule: 'Ngoài bãi, mỗi lúc chỉ một con quái ra đòn vào bạn.', lord: 'ferryman' },
  bone: {
    place: 'robe',
    name: 'Áo Vạn Cốt',
    rule: 'Đòn của quái đáng lẽ hạ bạn chỉ để bạn còn 1 HP, hồi đầy rồi mới được thêm lần nữa.',
    lord: 'giant',
  },
} as const satisfies Record<string, Piece>;
export const jades = {
  drop: { place: 'jade', name: 'Ngọc Giọt Sương', rule: 'Nhặt hồn là lướt lại được ngay.' },
  calm: {
    place: 'jade',
    name: 'Ngọc Lặng',
    rule: 'Tĩnh Thủy không tự tắt, nhưng chỉ dùng được cho một đòn.',
    takes: 'Tĩnh Thủy tăng mọi đòn trong 1,7 giây.',
  },
  twin: {
    place: 'jade',
    name: 'Ngọc Song Đăng',
    rule: 'Trong một giây rưỡi sau khi đỡ chuẩn, không đòn nào khác chạm được bạn.',
    lord: 'twins',
  },
  bell: {
    place: 'jade',
    name: 'Ngọc Vọng Chuông',
    rule: 'Trong hai giây sau khi mất máu, đánh trúng kẻ gây ra là lấy lại một phần ba.',
    lord: 'bell',
  },
  tide: {
    place: 'jade',
    name: 'Ngọc Giao Long',
    rule: 'Nước không cuốn được bạn và băng không làm bạn trượt chân.',
    lord: 'dragon',
  },
  veil: {
    place: 'jade',
    name: 'Ngọc Hồ Ly',
    rule: 'Ngoài bãi, bốn giây không đánh trúng ai thì bạn lướt là quái đang đuổi mất dấu bạn.',
    lord: 'fox',
  },
} as const satisfies Record<string, Piece>;
export type Robe = keyof typeof robes;
export type Jade = keyof typeof jades;
export type Relic = Robe | Jade;
export type Place = Piece['place'];
export const relics: Record<Relic, Piece> = { ...robes, ...jades };
export const relicIds = Object.keys(relics) as Relic[];
export const isRelic = (id: string): id is Relic => Object.hasOwn(relics, id);
/** The first set: two robes and two jades. */
export const firstSet = relicIds.filter((id) => relics[id].lord === undefined);

/** The number by which a saved book knows each lord. The books of everybody hold them, so none of these ever changes. */
export const lordNumber: Record<Fight, number> = { keeper: 0, shade: 1, ferryman: 2, twins: 3, bell: 4, dragon: 5, giant: 6, fox: 7 };
/** Whom a number in a book means, if anybody. */
export const lordOf = (lord: number) => (Object.keys(lordNumber) as Fight[]).find((fight) => lordNumber[fight] === lord);
export const lords = Object.keys(lordNumber).length;
/** Those behind the doors that somebody sees, and whoever was beaten before a door was shut again. */
export const lordsOf = (h: Hero) => {
  const seen: number[] = doorsOf(h).flatMap((kind) => expeditions[kind].fights.map((fight) => lordNumber[fight]));
  return [...new Set([...seen, ...(h.journey?.relics?.won ?? [])])];
};
export function treasureOf(lord: number) {
  const fight = lordOf(lord);
  return relicIds.find((id) => fight && relics[id].lord === fight)!;
}
export const lordSaid = (fight: Fight): Saying => (isLord(fight) ? say(`lords.${fight}`) : numbered('lord', lordNumber[fight]));
export const lordName = (lord: number) => fights[lordOf(lord)!];
export const soulName = (lord: number) => 'Hồn ' + lordName(lord);
const soulSaid = (lord: number) => say('relics.soul', { lord: lordSaid(lordOf(lord)!) });
const relicSaid = (id: Relic) => say(`relics.${id}`);
/** Share of the health that the soul of one lord adds for good, in percent. */
export const soulWorth = 1;

/** Treasures and waiting souls are not written down: both follow from `won`, so neither can be there twice. */
export type RelicBook = {
  /** The numbers of the lords that were beaten, each once. */
  won: number[];
  /** Whose souls were taken in. */
  taken: number[];
  /** What was picked out of the first set. */
  own: Relic[];
  /** Enemies felled by hand in the bamboo, up to `forestNeed`. */
  forest: number;
};
export const newRelics = (): RelicBook => ({ won: [], taken: [], own: [], forest: 0 });
export const forestNeed = 200;
/** What opens the first set. Each of these gives one free pick, and one person alone can do them all. */
export const deeds = ['forest', 'gate', 'kiln', 'palace'] as const;
export type Deed = (typeof deeds)[number];
const book = (h: Hero) => (enabled(h, 'relics') ? h.journey!.relics : undefined);
export const deedDone = (h: Hero, deed: Deed) =>
  deed === 'forest' ? (book(h)?.forest ?? 0) >= forestNeed : h.quests.includes(deed);
export const picks = (h: Hero) =>
  Math.max(0, deeds.filter((d) => deedDone(h, d)).length - (book(h)?.own.length ?? firstSet.length));

/** Said once a deed is done, when there were `had` picks before it. */
export const pickOpened = (h: Hero, had: number) => (picks(h) > had ? say('receipts.pickOpened') : undefined);

const beaten = (b: RelicBook, fight: Fight) => {
  const lord = lordNumber[fight];
  if (b.won.includes(lord)) return false;
  b.won.push(lord);
  b.won.sort();
  return true;
};
/** Opens the book. Whoever beat a lord before there was one is not asked to do it again. */
export function openRelics(h: Hero) {
  const j = h.journey!,
    b = (j.relics ??= newRelics());
  for (const kind of Object.keys(expeditions) as Dungeon[]) {
    const { length } = expeditions[kind].fights,
      done = h.quests.includes(kind) ? length : Math.min(length, j.runs?.tickets[kind]?.step ?? 0);
    for (let step = 0; step < done; step++) beaten(b, fightAt(kind, step));
  }
}
/** The first victory over a lord. Says what it left, and nothing the second time. */
export function lordFell(h: Hero, fight: Fight): Saying | undefined {
  const b = book(h),
    lord = lordNumber[fight];
  if (!b || !beaten(b, fight)) return;
  return say('receipts.relicsWon', { relic: relicSaid(treasureOf(lord)), soul: soulSaid(lord) });
}
export function forestKill(h: Hero, camp?: number) {
  const b = book(h);
  if (b && camp !== undefined && camp >= 0 && camp < 6 && b.forest < forestNeed) b.forest++;
}
export const owned = (h: Hero) => {
  const b = book(h);
  return b
    ? relicIds.filter((id) => {
        const { lord } = relics[id];
        return lord ? b.won.includes(lordNumber[lord]) : b.own.includes(id);
      })
    : [];
};
/** The souls that wait to be taken in. */
export const waitingSouls = (h: Hero) => {
  const b = book(h);
  return b ? b.won.filter((lord) => !b.taken.includes(lord)) : [];
};
export const soulShare = (h: Hero) => 1 + ((book(h)?.taken.length ?? 0) * soulWorth) / 100;
/** What the set in use, or another one, has in the two places. Empty while the feature is off. */
export function wornRelics(h: Hero, set: Preset = h.presets[h.active]): { robe?: Robe; jade?: Jade } {
  if (!book(h)) return {};
  const { robe, jade } = set;
  return { robe: robe && Object.hasOwn(robes, robe) ? robe : undefined, jade: jade && Object.hasOwn(jades, jade) ? jade : undefined };
}
/** Why none of this can be sold, sent, traded or melted. */
export const boundReason = (h: Hero, id: string) =>
  book(h) && (isRelic(id) || /^soul/.test(id)) ? say('refusals.bound') : undefined;

/** The change itself, without asking where somebody stands, so that a page can show it first. */
export function applyRelic(h: Hero, command: string): Saying {
  const b = book(h),
    [op, id] = command.split(':');
  requireRule(b, 'refusals.relicsClosed');
  if (op === 'soul') {
    const lord = Number(id);
    requireRule(String(lord) === id && lordOf(lord) && b.won.includes(lord), 'refusals.noSoul');
    requireRule(!b.taken.includes(lord), 'refusals.soulTaken');
    b.taken.push(lord);
    b.taken.sort();
    return say('receipts.soulTaken', { soul: soulSaid(lord), n: soulWorth });
  }
  const set = h.presets[h.active];
  if (op === 'off') {
    requireRule((id === 'robe' || id === 'jade') && set[id], 'refusals.placeEmpty');
    delete set[id];
    return say(id === 'robe' ? 'receipts.robeOff' : 'receipts.jadeOff');
  }
  requireRule(id && isRelic(id), 'refusals.noRelic');
  const { place } = relics[id];
  if (op === 'take') {
    requireRule(firstSet.includes(id) && !b.own.includes(id), 'refusals.notToChoose');
    requireRule(picks(h) > 0, 'refusals.noChoice');
    b.own.push(id);
  } else requireRule(op === 'wear' && owned(h).includes(id), 'refusals.relicMissing');
  Object.assign(set, { [place]: id });
  return say(op === 'take' ? 'receipts.relicTaken' : 'receipts.relicWorn', { relic: relicSaid(id) });
}
/** Souls are taken in anywhere out of a fight, which the region has asked already. Gear changes at the forge. */
export function relicCommand(h: Hero, site: Site, command: string) {
  requireRule(command.startsWith('soul:') || (site.area === 'shore' && distance(site, places.forge) <= 12), 'refusals.atForgeSoon');
  return applyRelic(h, command);
}

/** How many ticks Tĩnh Thủy lasts, and with the jade that keeps it for a blow: longer than anybody waits for one. */
export const breath = { lasts: Math.round(1.7 * HZ), kept: 3600 * HZ };
type Breath = Pick<Frame, 'still' | 'combat'>;
/** The moments right after the dodge, with that jade or without. */
export const freshBreath = ({ still }: Breath) => still > 0 && (still <= breath.lasts || still > breath.kept - breath.lasts);
/** Whether picture and music sink into still water. A breath that is only being kept does so in a fight and not on the way
 * home. */
export const underWater = (f: Breath) => freshBreath(f) || (f.still > 0 && !!f.combat);
