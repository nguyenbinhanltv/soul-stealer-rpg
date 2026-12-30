import { equippedArt } from './arts';
import { craft, current, resolveFrom, resolveHero, strength, type Family, type Hero, type Part } from './build';
import { callingOf, craftOf } from './callings';
import { enabled } from './journey';
import { hasStature } from './progression';
import { applyRelic, wornRelics, type Relic } from './relics';
import { joined, say, thing, type PlainCode, type Said, type Saying } from './say';
import { engraved, total, wideHelps, type Item, type Line, type Material } from './workshop';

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

/** The pieces that ring together, by the names of their set. */
export const sets = { Dawn: 'loadout.dawn', Mist: 'loadout.mist' } as const satisfies Record<string, PlainCode>;
/** The figures of a fighter, in the order in which every page shows them. */
export const labels = {
  power: 'loadout.power',
  tempo: 'loadout.tempo',
  max: 'loadout.max',
  poise: 'field.poise',
} as const satisfies Record<string, PlainCode>;
const fields = ['power', 'tempo', 'max', 'poise'] as const;
type Field = (typeof fields)[number];
const round = (value: number) => Number(value.toFixed(4));
const amount = (key: Field, sign: string, n: number): Saying => {
  const filling = { sign, amount: Number(n.toFixed(2)) };
  if (key === 'power') return say('loadout.byPower', filling);
  if (key === 'tempo') return say('loadout.byTempo', filling);
  if (key === 'max') return say('loadout.byHealth', filling);
  return say('loadout.byPoise', filling);
};
/** What one source gives, or takes. */
export const given = (part: Part) =>
  fields.filter((key) => part[key]).map((key) => amount(key, part[key] > 0 ? '+' : '−', Math.abs(part[key])));
/** What is left when nothing but the look of the gear changes. */
export const looksOnly = say('loadout.looksOnly');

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
  const changes: [PlainCode, number, number][] = [];
  const effects: Said[] = [];
  const worth = [before, after].map((h) => strength(h).total);
  if (hasStature(after) && worth[0] !== worth[1]) changes.push(['glossary.power', worth[0], worth[1]]);
  const soft = softened(after, b);
  for (const key of fields) {
    if (round(a[key]) === round(b[key])) continue;
    changes.push([labels[key], round(a[key]), round(b[key])]);
    if (soft[key]) effects.push(say('loadout.softened', { figure: say(labels[key]) }));
  }
  if (a.resonance !== b.resonance) {
    if (a.resonance) effects.push(say('loadout.setBroken', { set: say(sets[a.resonance]) }));
    if (b.resonance) effects.push(say('loadout.setMade', { set: say(sets[b.resonance]) }));
  }
  if (a.gear.wide !== b.gear.wide || (b.gear.wide && wideHelps(before) !== wideHelps(after))) {
    const gives = say('craft.wideGives');
    effects.push(
      !b.gear.wide
        ? say('craft.wideLost')
        : wideHelps(after)
          ? say('loadout.whileSweeping', { line: gives })
          : [gives, say('craft.wideIdle')],
    );
  }
  if (a.gear.light !== b.gear.light) effects.push(b.gear.light ? say('loadout.lightGives') : say('loadout.lightLost'));
  if (before.style !== after.style && !changes.length) effects.push(looksOnly);
  return { changes, effects, cost: gearCost(before, after) };
}

type Tone = Exclude<Line, 'plain'>;
const levelled = (it: Item) => say('plan.gearAt', { gear: thing(it.model), level: it.level });
const stored = (h: Hero) => [...(h.journey?.bench?.items ?? []), ...(h.journey?.bench?.waiting ?? [])];
/** Pieces that are gone for good and engravings that were taken off, worn or not. */
function ruined(before: Hero, after: Hero) {
  const kept = new Map(stored(after).map((it) => [it.id, it])),
    off = new Set<Tone>(),
    gone: Saying[] = [];
  for (const it of stored(before)) {
    const now = kept.get(it.id),
      gear = levelled(it),
      lines = it.lines.filter((line, i): line is Tone => line !== 'plain' && now?.lines[i] !== line);
    if (!now) {
      const [line, other] = lines.map(engraved);
      gone.push(
        !line
          ? gear
          : other
            ? say('loadout.goneWithTwo', { gear, line, other })
            : say('loadout.goneWith', { gear, line }),
      );
    } else
      for (const line of lines) {
        gone.push(say('loadout.lineGone', { line: engraved(line), gear }));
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
  const lost = fields.flatMap((key): Saying[] => {
    const less = round(a[key]) - round(b[key]);
    return less > 0 ? [amount(key, '', less)] : [];
  });
  if (a.resonance && a.resonance !== b.resonance) lost.push(say('loadout.setGone', { set: say(sets[a.resonance]) }));
  const pieces = enabled(after, 'relics') ? ruined(before, after) : undefined;
  for (const line of ['wide', 'light'] as const)
    if (a.gear[line] && !b.gear[line] && !pieces?.off.has(line)) lost.push(say('loadout.lineLost', { line: engraved(line) }));
  if (!pieces) return lost;
  lost.push(...pieces.gone);
  // Another class can be worth less with more of everything.
  const less = strength(before).total - strength(after).total;
  if (!lost.length && hasStature(after) && less > 0) lost.push(say('loadout.mightGone', { amount: String(less) }));
  if (callingOf(before) !== callingOf(after)) lost.push(say('loadout.wayGone', { calling: say(`glossary.${callingOf(before)}`) }));
  return lost;
}

export function gearCost(before: Hero, after: Hero) {
  const cost: Saying[] = [];
  if (before.ash > after.ash) cost.push(say('loadout.ash', { amount: String(before.ash - after.ash) }));
  if (before.seals > after.seals) cost.push(say('loadout.sigils', { n: before.seals - after.seals }));
  const petals = (before.bag?.petals ?? 0) - (after.bag?.petals ?? 0);
  if (petals > 0) cost.push(say('loadout.petals', { n: petals }));
  return cost;
}

/** Whether anything is paid, also out of the chest of the forge. */
export function paid(before: Hero, after: Hero) {
  const a = before.journey?.bench,
    b = after.journey?.bench;
  if (gearCost(before, after).length) return true;
  return !!a && !!b && (b.spent > a.spent || (Object.keys(a.supply) as Material[]).some((k) => total(b, k) < total(a, k)));
}

export function weaponName(h: Hero): Saying {
  const { weapon } = current(h);
  return weapon === 'sun' || weapon === 'mist' ? thing(weapon) : say('craft.starter');
}
export function charmName(h: Hero): Saying {
  const { charm } = current(h);
  return charm === 'coal' || charm === 'pearl' ? thing(charm) : say('loadout.cord');
}
export function gearLabel(h: Hero): Said {
  const { gear } = resolveHero(h);
  const { robe, jade } = wornRelics(h);
  const at = (piece: Saying, level: number) => (level ? say('plan.gearAt', { gear: piece, level }) : piece);
  return joined(
    say('chronicle.set', { set: ['I', 'II', 'III'][h.active] }),
    at(weaponName(h), gear.weapon),
    at(charmName(h), gear.charm),
    robe && say(`relics.${robe}`),
    jade && say(`relics.${jade}`),
  );
}
