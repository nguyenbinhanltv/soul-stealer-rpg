import type { Hero } from './build';
import { newBook, doors, proof, confirmDoor, type RealmBook } from './progression';
import { answerTrial } from './realmTrials';
import { requireRule } from './rules';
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
] as const;
export type Feature = (typeof features)[number];
export const enabled = (hero: Hero, flag: Feature) => !!hero.journey?.active && hero.journey.features.includes(flag);
export type Journey = {
  schema: 1;
  features: Feature[];
  active: boolean;
  book: RealmBook;
};
export function unlock(h: Hero, flags: Feature[], inherited: number) {
  if (!flags.length && !h.journey) return;
  const j = (h.journey ??= { schema: 1, book: newBook(inherited), features: [], active: false });
  j.active = flags.includes('realm');
  j.features = flags;
}
export type Site = Point & { area: Area };
export type FieldEvent = { id: string; source: string; kind: 'cut' | 'lure' | 'reply' | 'light' };
export function fieldStep(h: Hero, e: FieldEvent) {
  const j = h.journey;
  if (!j?.active) return;
  const b = j.book;
  const a = b.trials;
  if ((e.kind === 'cut' || e.kind === 'lure') && !a.bamboo.steps.length) return doors[0];
  if (e.kind === 'reply' && b.passed >= 1 && a.rhythm.steps.length < 2) return doors[1];
  if (b.passed >= 2 && ['lure', 'reply', 'light'][a.return.steps.length] === e.kind) return doors[2];
}
export function applyField(h: Hero, e: FieldEvent) {
  const gate = fieldStep(h, e);
  requireRule(gate && h.journey, 'Thế này đã lưu');
  const trial = h.journey.book.trials[gate.id];
  proof(h.journey.book, gate.id, trial.steps.length, 'field');
  return gate.name + ' · Thực chiến ' + trial.steps.length + '/' + gate.hints.length;
}
export function journeyCommand(hero: Hero, site: Site, command: string, now: number) {
  const j = hero.journey;
  requireRule(j?.active, 'Chưa mở tu luyện');
  const near = (point: Point, radius: number) => site.area === 'shore' && distance(site, point) <= radius;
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
