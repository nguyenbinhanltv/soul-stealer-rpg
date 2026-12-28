import { craft, current, resolveHero, type Hero } from './build';
import { craftOf } from './callings';
import { engravings, wideHelps } from './workshop';

export function previewCraft(hero: Hero, command: string) {
  const before = structuredClone(hero);
  const after = structuredClone(hero);
  const message = craft(after, command === 'lantern' ? 'shrine' : command);
  return { before, after, message };
}

const names = { Dawn: 'Bình Minh', Mist: 'Sương Mai' };
const labels = { power: 'Lực', tempo: 'Tốc', max: 'HP tối đa', poise: 'Tư thế' } as const;
const fields = ['power', 'tempo', 'max', 'poise'] as const;
const round = (value: number) => Number(value.toFixed(4));

/** Explain the break points of schoolBuild.stat before workshop and calling bonuses.
 * Only resolveHero supplies the final numbers, including rounding of maximum HP. */
function softened(hero: Hero, stats: ReturnType<typeof resolveHero>) {
  const basePower = stats.power / (1 + stats.gear.weapon * 0.005);
  return {
    power: basePower > 115,
    tempo: stats.tempo > 110,
    max: stats.health > 16,
    poise: stats.poise - craftOf(hero).poise > 12,
  };
}

export function compareGear(before: Hero, after: Hero) {
  const a = resolveHero(before), b = resolveHero(after);
  const changes: [string, number, number][] = [];
  const effects: string[] = [];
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

export function gearCost(before: Hero, after: Hero) {
  const cost: string[] = [];
  if (before.ash > after.ash) cost.push((before.ash - after.ash) + ' tro');
  if (before.seals > after.seals) cost.push((before.seals - after.seals) + ' ấn');
  const petals = (before.bag?.petals ?? 0) - (after.bag?.petals ?? 0);
  if (petals > 0) cost.push(petals + ' cánh hoa');
  return cost;
}

export function gearLabel(h: Hero) {
  const p = current(h), { gear } = resolveHero(h);
  const weapon = p.weapon === 'sun' ? 'Nhật kiếm' : p.weapon === 'mist' ? 'Vũ kiếm' : 'Kiếm trúc';
  const charm = p.charm === 'coal' ? 'Bùa lửa' : p.charm === 'pearl' ? 'Ngọc trai' : 'Dây buộc';
  const rank = (n: number) => n ? ' +' + n : '';
  return 'Bộ ' + ['I', 'II', 'III'][h.active] + ' · ' + weapon + rank(gear.weapon) + ' · ' + charm + rank(gear.charm);
}
