import { newHeritage, echoField, wantsEcho, memoryCommand, type Heritage } from './heritage';
import { newSchool, type School } from './teaching';
import { newRecord, type RecordBook } from './versus';
import { purse, type Wallet } from './market';
import { newFriends, type Friendship } from './community';
import { newRuns, type RunBook } from './runs';
import { newLog, type HuntLog } from './expedition';
import { animals, newStable, stable, keep, type Mount, type Stable } from './animals';
import { newArts, walkArt, type Arts } from './arts';
import { syncBench, work, type Bench } from './workshop';
import { newStory, relevant, storyField, tale, type Story } from './story';
import type { Hero } from './build';
import { newBook, doors, proof, confirmDoor, type RealmBook } from './progression';
import { answerTrial } from './realmTrials';
import { requireRule } from './rules';
import { meritCommand, newMerits, type Merits } from './merits';
import { distance, places, type Point } from './shore';
import type { Area } from './build';

export const features = [
  'realm',
  'story',
  'routes',
  'gear',
  'jobs',
  'pets',
  'arts',
  'runs',
  'guild',
  'pvp',
  'market',
  'auto',
  'teaching',
  'home',
  'echoes',
] as const;
export type Feature = (typeof features)[number];
export const enabled = (hero: Hero, flag: Feature) => !!hero.journey?.active && hero.journey.features.includes(flag);
export type Journey = {
  schema: 1;
  features: Feature[];
  active: boolean;
  book: RealmBook;
  story: Story;
  bench?: Bench;
  arts?: Arts;
  stable?: Stable;
  hunt?: HuntLog;
  runs?: RunBook;
  friends?: Friendship;
  wallet?: Wallet;
  record?: RecordBook;
  school?: School;
  heritage?: Heritage;
  merits?: Merits;
};
export function unlock(h: Hero, flags: Feature[], inherited: number) {
  if (!flags.length && !h.journey) return;
  const j = (h.journey ??= { schema: 1, book: newBook(inherited), story: newStory(), features: [], active: false });
  j.active = flags.includes('realm');
  j.features = flags;
  j.story ??= newStory();
  if (j.active) j.merits ??= newMerits();
  syncBench(h);
  if (enabled(h, 'story')) j.heritage ??= newHeritage();
  if (['guild', 'market', 'pvp', 'teaching'].some((f) => flags.includes(f as Feature))) h.journey!.friends ??= newFriends();
  if (enabled(h, 'teaching')) h.journey!.school ??= newSchool();
  if (enabled(h, 'pvp')) h.journey!.record ??= newRecord();
  if (enabled(h, 'market')) h.journey!.wallet ??= purse();
  if (enabled(h, 'runs')) h.journey!.runs ??= newRuns();
  if (enabled(h, 'auto')) h.journey!.hunt ??= newLog();
  if (enabled(h, 'pets')) h.journey!.stable ??= newStable();
  if (enabled(h, 'arts')) h.journey!.arts ??= newArts();
}
export type Site = Point & { area: Area };
export type FieldEvent = {
  id: string;
  source: string;
  place?: string;
  mount?: Mount;
  winter?: boolean;
  kind: 'guard' | 'cut' | 'lure' | 'reply' | 'light' | 'temper' | 'visit';
};
export function fieldStep(h: Hero, e: FieldEvent) {
  const j = h.journey;
  if (!j?.active) return;
  const b = j.book;
  const a = b.trials;
  if ((e.kind === 'cut' || e.kind === 'lure') && !a.bamboo.steps.length) return doors[0];
  if (e.kind === 'reply' && b.passed >= 1 && a.rhythm.steps.length < 2) return doors[1];
  if (b.passed >= 2 && ['lure', 'reply', 'light'][a.return.steps.length] === e.kind) return doors[2];
}
export function wantsField(h: Hero, e: FieldEvent) {
  if (e.kind === 'visit') {
    const b = animals(h);
    return !!(e.mount && e.place && b?.mount === e.mount && !b.visits[e.mount].includes(e.place));
  }
  if (e.kind === 'temper') {
    const b = h.journey?.bench;
    return !!(
      enabled(h, 'gear') &&
      b &&
      b.items.some(
        (x) =>
          x.level >= 8 &&
          (!b.proof || (x.level === 9 && !b.badges.includes(x.id))) &&
          (b.refs[h.active].weapon?.id === x.id || b.refs[h.active].charm?.id === x.id),
      )
    );
  }
  return wantsEcho(h, e) || !!fieldStep(h, e) || (enabled(h, 'story') && relevant(h.journey!.story, e));
}
export function applyField(h: Hero, e: FieldEvent) {
  const gate = fieldStep(h, e);
  requireRule(h.journey && wantsField(h, e), 'Thế này đã lưu');
  if (e.kind === 'visit') {
    const count = h.journey.stable!.visits[e.mount!].push(e.place!);
    return stable[e.mount!] + ' · Cột mốc thứ ' + count;
  }
  if (e.kind === 'temper') {
    const b = h.journey.bench!;
    b.proof = true;
    for (const x of b.items)
      if (
        x.level === 9 &&
        !b.badges.includes(x.id) &&
        (b.refs[h.active].weapon?.id === x.id || b.refs[h.active].charm?.id === x.id)
      )
        b.badges.push(x.id);
    return 'Đỡ chuẩn · Đã hoàn thành bài thử rèn';
  }
  if (enabled(h, 'story')) storyField(h.journey.story, e);
  const memory = echoField(h, e);
  if (memory && !gate) return memory;
  if (!gate) return e.kind === 'light' ? 'Đã qua hồ' : e.kind === 'guard' ? 'Bình tâm · Đỡ chuẩn' : 'Trúc cháy · Đã hạ tre';
  const trial = h.journey.book.trials[gate.id];
  proof(h.journey.book, gate.id, trial.steps.length, 'field');
  return gate.name + ' · Thực chiến ' + trial.steps.length + '/' + gate.hints.length;
}
export function journeyCommand(hero: Hero, site: Site, command: string, now: number) {
  const j = hero.journey;
  requireRule(j?.active, 'Chưa mở tu luyện');
  const near = (point: Point, radius: number) => site.area === 'shore' && distance(site, point) <= radius;
  if (command.startsWith('merit:')) return meritCommand(hero, site, command.slice(6), now);
  if (command.startsWith('memory:')) return memoryCommand(hero, site, command.slice(7), now);
  if (enabled(hero, 'pets') && command.startsWith('pet:')) return keep(hero, site, command.slice(4));
  if (enabled(hero, 'arts') && command.startsWith('art:')) return walkArt(hero, site, command.slice(4));
  if (enabled(hero, 'gear') && command.startsWith('shop:')) return work(hero, site, command.slice(5), now);
  if (enabled(hero, 'story') && command.startsWith('story:')) return tale(hero, site, command.slice(6));
  if (command.startsWith('door:')) {
    requireRule(near(places.shrine, 8), 'Đến bia đá để phá cảnh');
    return confirmDoor(hero, command.slice(5), now);
  }
  if (command.startsWith('lesson:')) {
    requireRule(near(places.dummy, 3), 'Đến gần hình nhân ở Bến Đèn');
    return answerTrial(j.book, command);
  }
  requireRule(false, 'Thao tác không hợp lệ');
}
