import { equippedArt } from './arts';
import { craft, current, resolveFrom, resolveHero, strength, type Family, type Hero, type Part } from './build';
import { callingOf, craftOf } from './callings';
import { enabled } from './journey';
import { hasStature } from './progression';
import { applyRelic, relics, wornRelics, type Relic } from './relics';
import { voiceOf } from './voice';
import { engravings, gearNames, total, wideHelps, type Line, type Material } from './workshop';

/** Any change of gear, made on a copy. */
export function previewOf(hero: Hero, change: (copy: Hero) => unknown) {
  const before = structuredClone(hero);
  const after = structuredClone(hero);
  change(after);
  return { before, after };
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

/** What a set decides besides its gear. */
const chosen = (h: Hero) => {
  const { root, pair, third, sweep, spread } = current(h),
    { art = 'none', alternate = false } = equippedArt(h) ?? {};
  return { root, pair, third, sweep, spread, art, alternate };
};
type Chosen = ReturnType<typeof chosen>;
export type Choice = { [K in keyof Chosen]: { of: K; old: Chosen[K]; now: Chosen[K] } }[keyof Chosen];
/** Where the two sets fight in another way. Another calling has moves of its own, so nothing of it compares. */
export function changedChoices(before: Hero, after: Hero) {
  if (callingOf(before) !== callingOf(after)) return [];
  const a = chosen(before),
    b = chosen(after);
  return (Object.keys(a) as (keyof Chosen)[])
    .filter((of) => String(a[of]) !== String(b[of]) && (of !== 'alternate' || a.art === b.art))
    .map((of) => ({ of, old: a[of], now: b[of] }) as Choice);
}
/** The families that are no longer in the pair. */
export const dropped = (old: readonly Family[], now: readonly Family[]) => old.filter((f) => !now.includes(f));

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
    effects.push(!b.gear.wide ? 'Gỡ Lưỡi rộng' : voiceOf(before)(engravings.wide) +
      (wideHelps(after) ? ' khi quét' : ' · chưa có tác dụng, cần nhát quét Đột phá II'));
  }
  if (a.gear.light !== b.gear.light) effects.push(b.gear.light ? engravings.light : 'Gỡ Nhẹ chân');
  if (before.style !== after.style && !changes.length) effects.push('Chỉ đổi hình');
  return { changes, effects: effects.map(voiceOf(before)), cost: gearCost(before, after) };
}

const toneOf = (h: Hero) => (line: Line) => 'nét ' + voiceOf(h)(engravings[line].split(' · ')[0]);
const stored = (h: Hero) => [...(h.journey?.bench?.items ?? []), ...(h.journey?.bench?.waiting ?? [])];
/** Pieces that are gone for good and engravings that were taken off, worn or not. */
function ruined(before: Hero, after: Hero) {
  const kept = new Map(stored(after).map((it) => [it.id, it])),
    off = new Set<Line>(),
    v = voiceOf(before),
    tone = toneOf(before),
    gone: string[] = [];
  for (const it of stored(before)) {
    const now = kept.get(it.id),
      name = v(gearNames[it.model]) + ' +' + it.level,
      lines = it.lines.filter((line, i) => line !== 'plain' && now?.lines[i] !== line);
    if (!now) gone.push(name + (lines.length ? ' có ' + lines.map(tone).join(', ') : ''));
    else
      for (const line of lines) {
        gone.push(tone(line) + ' của ' + name);
        off.add(line);
      }
  }
  return { gone, off };
}
/** What the new gear takes away, in words, whatever it gives in return. Empty when nothing is given up. What only another
 * set does, or another robe or jade, is in `changedChoices` and `changedRelics`. */
export function losses(before: Hero, after: Hero) {
  const a = resolveHero(before),
    b = resolveHero(after);
  const lost = fields.flatMap((key) => {
    const less = round(a[key]) - round(b[key]);
    return less > 0 ? [figure(less) + ' ' + units[key]] : [];
  });
  if (a.resonance && a.resonance !== b.resonance) lost.push('bộ ' + names[a.resonance]);
  const pieces = enabled(after, 'relics') ? ruined(before, after) : undefined;
  for (const line of ['wide', 'light'] as const)
    if (a.gear[line] && !b.gear[line] && !pieces?.off.has(line)) lost.push(toneOf(before)(line));
  if (!pieces) return lost;
  lost.push(...pieces.gone);
  // Another class can be worth less with more of everything.
  const less = strength(before).total - strength(after).total;
  if (!lost.length && hasStature(after) && less > 0) lost.push(less + ' Lực chiến');
  if (callingOf(before) !== callingOf(after)) lost.push('lối đánh của ' + craftOf(before).name);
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

/** Whether anything is paid, also out of the chest of the forge. */
export function paid(before: Hero, after: Hero) {
  const a = before.journey?.bench,
    b = after.journey?.bench;
  if (gearCost(before, after).length) return true;
  return !!a && !!b && (b.spent > a.spent || (Object.keys(a.supply) as Material[]).some((k) => total(b, k) < total(a, k)));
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
  const v = voiceOf(h);
  const { robe, jade } = wornRelics(h);
  const others = [robe, jade].flatMap((id) => (id ? [' · ' + relics[id].name] : [])).join('');
  return 'Bộ ' + ['I', 'II', 'III'][h.active] + ' · ' + v(weaponName(h)) + rank(gear.weapon) + ' · ' + v(charmName(h)) + rank(gear.charm) + others;
}
