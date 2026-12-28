import { craft, current, resolveFrom, resolveHero, strength, type Hero, type Part } from './build';
import { craftOf } from './callings';
import { hasStature } from './progression';
import { applyRelic, relics, wornRelics, type Relic } from './relics';
import { engravings, wideHelps } from './workshop';

/** Any change of gear, made on a copy. */
export function previewOf(hero: Hero, change: (copy: Hero) => string) {
  const before = structuredClone(hero);
  const after = structuredClone(hero);
  const message = change(after);
  return { before, after, message };
}
export const previewCraft = (hero: Hero, command: string) =>
  previewOf(hero, (copy) => craft(copy, command === 'lantern' ? 'shrine' : command));
export const previewRelic = (hero: Hero, command: string) => previewOf(hero, (copy) => applyRelic(copy, command));

/** The places whose piece another one replaces, or nothing. */
export function changedRelics(before: Hero, after: Hero) {
  const a = wornRelics(before),
    b = wornRelics(after);
  return (['robe', 'jade'] as const).filter((place) => a[place] !== b[place]).map((place): { place: typeof place; old?: Relic; now?: Relic } => ({ place, old: a[place], now: b[place] }));
}

const names = { Dawn: 'Bình Minh', Mist: 'Sương Mai' };
const labels = { power: 'Lực', tempo: 'Tốc', max: 'HP tối đa', poise: 'Tư thế' } as const;
const units = { power: 'lực', tempo: 'tốc', max: 'HP', poise: 'tư thế' } as const;
const fields = ['power', 'tempo', 'max', 'poise'] as const;
const round = (value: number) => Number(value.toFixed(4));
export const figure = (n: number) => n.toLocaleString('vi-VN', { maximumFractionDigits: 2 });
/** What one source gives, or takes, in words. */
export const given = (part: Part) =>
  fields.filter((key) => part[key]).map((key) => (part[key] > 0 ? '+' : '−') + figure(Math.abs(part[key])) + ' ' + units[key]);

/** Explain the break points of schoolBuild.stat before workshop, realm and calling bonuses.
 * Only resolveHero supplies the final numbers, including rounding of maximum HP. */
function softened(hero: Hero, stats: ReturnType<typeof resolveHero>) {
  return {
    power: resolveFrom(hero, ['weapon', 'charm']).power > 115,
    tempo: stats.tempo > 110,
    max: stats.health > 16,
    poise: stats.poise - craftOf(hero).poise > 12,
  };
}

export function compareGear(before: Hero, after: Hero) {
  const a = resolveHero(before), b = resolveHero(after);
  const changes: [string, number, number][] = [];
  const effects: string[] = [];
  const worth = [before, after].map((h) => strength(h).total);
  if (hasStature(after) && worth[0] !== worth[1]) changes.push(['Lực chiến', worth[0], worth[1]]);
  const soft = softened(after, b);
  for (const key of fields) {
    if (round(a[key]) === round(b[key])) continue;
    changes.push([labels[key], round(a[key]), round(b[key])]);
    if (soft[key]) effects.push(labels[key] + ' đã giảm phần vượt ngưỡng');
  }
  if (a.resonance !== b.resonance) {
    if (a.resonance) effects.push('Vỡ bộ ' + names[a.resonance]);
    if (b.resonance) effects.push('Ghép bộ ' + names[b.resonance]);
  }
  if (a.gear.wide !== b.gear.wide || (b.gear.wide && wideHelps(before) !== wideHelps(after))) {
    effects.push(!b.gear.wide ? 'Gỡ Lưỡi rộng' : engravings.wide +
      (wideHelps(after) ? ' khi quét' : ' · chưa có tác dụng, cần nhát quét Đột phá II'));
  }
  if (a.gear.light !== b.gear.light) effects.push(b.gear.light ? engravings.light : 'Gỡ Nhẹ chân');
  if (before.style !== after.style && !changes.length) effects.push('Chỉ đổi hình');
  return { changes, effects, cost: gearCost(before, after) };
}

/** What the new gear takes away, in words, whatever it gives in return. Empty when nothing is given up. The card of
 * WorldCompare says the same with its red lines and "Vỡ bộ". */
export function losses(before: Hero, after: Hero) {
  const a = resolveHero(before),
    b = resolveHero(after);
  const lost = fields.flatMap((key) => {
    const less = round(a[key]) - round(b[key]);
    return less > 0 ? [figure(less) + ' ' + units[key]] : [];
  });
  if (a.resonance && a.resonance !== b.resonance) lost.push('bộ ' + names[a.resonance]);
  if (a.gear.wide && !b.gear.wide) lost.push('nét Lưỡi rộng');
  if (a.gear.light && !b.gear.light) lost.push('nét Nhẹ chân');
  for (const { old } of changedRelics(before, after)) if (old) lost.push(relics[old].name);
  // Another class can be worth less with more of everything.
  const less = strength(before).total - strength(after).total;
  if (!lost.length && hasStature(after) && less > 0) lost.push(less + ' Lực chiến');
  return lost;
}

export function gearCost(before: Hero, after: Hero) {
  const cost: string[] = [];
  if (before.ash > after.ash) cost.push((before.ash - after.ash) + ' tro');
  if (before.seals > after.seals) cost.push((before.seals - after.seals) + ' ấn');
  const petals = (before.bag?.petals ?? 0) - (after.bag?.petals ?? 0);
  if (petals > 0) cost.push(petals + ' cánh hoa');
  return cost;
}

export function weaponName(h: Hero) {
  const { weapon } = current(h);
  return weapon === 'sun' ? 'Nhật kiếm' : weapon === 'mist' ? 'Vũ kiếm' : 'Kiếm trúc';
}
export function charmName(h: Hero) {
  const { charm } = current(h);
  return charm === 'coal' ? 'Bùa lửa' : charm === 'pearl' ? 'Ngọc trai' : 'Dây buộc';
}
export function gearLabel(h: Hero) {
  const { gear } = resolveHero(h);
  const rank = (n: number) => n ? ' +' + n : '';
  const { robe, jade } = wornRelics(h);
  const others = [robe, jade].flatMap((id) => (id ? [' · ' + relics[id].name] : [])).join('');
  return 'Bộ ' + ['I', 'II', 'III'][h.active] + ' · ' + weaponName(h) + rank(gear.weapon) + ' · ' + charmName(h) + rank(gear.charm) + others;
}
