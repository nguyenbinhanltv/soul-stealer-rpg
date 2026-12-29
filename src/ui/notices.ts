/**
 * What is said in passing while he fights: the headlines over the fight and the small notes beside it. The game and the
 * desktop interface both take it from here. Names of things are those of the rules, in every language; the rest is looked
 * up when it is drawn, so it changes with the language while it is still on the screen.
 */
import { AEGIS, ARMY, BLADES, BLESSINGS, BONDS, COUNTERS, CRANE, CRESCENT, DIPPER, DUEL, FERRY, FORMATIONS, FOX, GATE, GROVE, GUARD, IAIDO, ICE, INTENT, ISSEN, LAST, LEVIN, MADA, MYRIAD, OATH, OATHS, OMENS, ORDEAL, PARRY, POINT, RELICS, RIDE, RUSH, SHADE, SPIDER, STILL, TAM_THUC, TEMPER, TOAD, TOLL, TRUNG_LANG, VOLATILE, WHEEL, WIND } from '../game/config';
import type { BiomeId, BladeArchetype, BlessingId, BondId, FormationId, LordKind, OathId, OmenId } from '../game/types';
import type { PlainKey, Say } from '../i18n';
import { rankAt, rankIn, roman } from './format';
import { ofLord } from './lords';
import type { HudBanner } from './store';

/** A name as it is, or whatever the language he reads makes of it. */
export type Told = string | ((t: Say) => string);
export type Notice = Omit<HudBanner, 'id'>;

export const inWords = (t: Say, told: Told): string => (typeof told === 'string' ? told : told(t));
const line =
  (key: PlainKey): Told =>
  (t) =>
    t(key);

/** What needs saying only once in a run: how it looks, and the name it goes under. The line below that has the same key. */
const HINTS = {
  temper: ['temper', TEMPER.name],
  issen: ['issen', ISSEN.name],
  last: ['last', LAST.name],
  turned: ['turned', PARRY.name],
  fire: ['turned', DIPPER.name],
  forms: ['iaido', TAM_THUC.name],
  drawn: ['iaido', IAIDO.name],
  edge: ['edge', CRESCENT.name],
  still: ['still', STILL.name],
  crashed: ['counter', TRUNG_LANG.name],
  wheel: ['wheel', WHEEL.name],
  point: ['point', POINT.name],
  ride: ['ride', RIDE.name],
  intent: ['myriad', INTENT.name],
  formations: ['formation', line('notices.formationsName')],
  slashCounters: ['counter', COUNTERS.slash.name],
  pierceCounters: ['counter', COUNTERS.pierce.name],
  crushCounters: ['counter', COUNTERS.crush.name],
  slashAwake: ['relic', RELICS.slash.name],
  pierceAwake: ['relic', RELICS.pierce.name],
  crushAwake: ['relic', RELICS.crush.name],
  dredge: ['counter', BLADES.crush.name],
  beyond: ['beyond', line('notices.beyondName')],
  toll: ['toll', TOLL.name],
  tolled: ['toll', TOLL.name],
  grove: ['grove', GROVE.name],
  groveBreaks: ['grove', GROVE.breaks.name],
  groveSpring: ['grove', GROVE.spring.name],
  ferry: ['ferry', FERRY.name],
  ferryPole: ['ferry', FERRY.pole.name],
  ferryFreed: ['ferry', FERRY.freed.name],
  ice: ['ice', ICE.name],
  iceSeals: ['ice', ICE.frost.name],
  iceHolds: ['ice', ICE.chill.name],
  wind: ['wind', WIND.name],
  whirl: ['wind', WIND.whirl.name],
  army: ['army', ARMY.name],
  armyGong: ['army', ARMY.gong.name],
  armySpear: ['army', ARMY.spear.name],
  armyBows: ['army', ARMY.honours.name],
  aegis: ['elite', AEGIS.name],
  volatile: ['elite', VOLATILE.name],
  shade: ['elite', SHADE.name],
  kasa: ['elite', RUSH.name],
  toad: ['elite', TOAD.name],
  spider: ['elite', SPIDER.name],
  web: ['elite', SPIDER.web.name],
  gate: ['elite', GATE.name],
  mada: ['elite', MADA.name],
  guard: ['guard', GUARD.name],
  wardenServes: ['guard', GUARD.warden.name],
  rivalServes: ['guard', GUARD.rival.name],
  dragonServes: ['guard', GUARD.dragon.name],
  giantServes: ['guard', GUARD.giant.name],
  foxServes: ['guard', GUARD.fox.name],
  maze: ['phase', FOX.art.name],
  shadow: ['counter', line('notices.shadowName')],
  found: ['counter', line('notices.foundName')],
  offer: ['offer', line('notices.offers')],
  oath: ['oath', OATH.name],
  bolt: ['counter', LEVIN.name],
} satisfies Record<string, readonly [HudBanner['kind'], Told]>;
type Hint = keyof typeof HINTS;

/** Hearing the bell teaches the same as being told to strike it. */
const TOPIC: Partial<Record<Hint, Hint>> = { tolled: 'toll' };

/** What he has been told in this run, or has found out by himself. */
export class Hints {
  private readonly known = new Set<Hint>();

  clear(): void {
    this.known.clear();
  }

  /** He needs no telling. */
  skip(id: Hint): void {
    this.known.add(TOPIC[id] ?? id);
  }

  /** The words for it, the first time. */
  give(id: Hint): Notice | null {
    if (this.known.has(TOPIC[id] ?? id)) return null;
    this.skip(id);
    const [kind, title] = HINTS[id];
    return { kind, title, sub: line(`notices.${id}`) };
  }
}

const RISES = { warden: 'wardenRises', rival: 'rivalRises', dragon: 'dragonRises', giant: 'giantRises', fox: 'foxRises' } as const satisfies Record<LordKind, string>;

/** What may be said again and again. */
export const notices = {
  /** `farther`: no run of his has come this far. Otherwise it says the season, and the omen that hangs over it. */
  floor: (floor: number, biome: BiomeId, omen: OmenId | null = null, farther = false): Notice => ({
    kind: 'wave',
    title: (t) => t('fight.floor', { floor }),
    sub: (t) => (farther ? t('notices.farther') : [t(`glossary.${biome}`), ...(omen ? [t(`fight.${omen}`)] : [])].join(', ')),
  }),
  /** The last floor of a season, and what comes after it. */
  season: (floor: number, next: BiomeId, omen: OmenId | null): Notice => ({
    kind: 'zone',
    title: (t) => t('notices.over', { floor }),
    sub: (t) => t(omen ? `notices.${omen}Awaits` : 'notices.awaits', { season: t(`glossary.${next}`) }),
  }),
  omen: (id: OmenId): Notice => ({ kind: 'omen', title: OMENS[id].name, sub: line(`notices.${id}`) }),
  ghost: (): Notice => ({ kind: 'wave', title: line('notices.ghost'), sub: line('notices.ghostHint') }),
  school: (): Notice => ({ kind: 'wave', title: line('notices.schoolName'), sub: line('notices.schoolHint') }),
  benchmark: (): Notice => ({ kind: 'wave', title: line('notices.benchmark'), sub: line('notices.benchmarkHint') }),
  duel: (n: number): Notice => ({ kind: 'duel', title: DUEL.name, sub: (t) => t('notices.duelHint', { n }) }),
  /** The third blow in a row that he has turned aside counts double. */
  chain: (n: number): Notice => ({ kind: 'phase', title: line('notices.chainName'), sub: (t) => (n === 3 ? t('notices.chained') : t('notices.chain', { n })) }),
  formation: (id: FormationId): Notice => ({ kind: 'formation', title: FORMATIONS[id].name, sub: line(`notices.${id}`) }),
  myriad: (): Notice => ({ kind: 'myriad', title: MYRIAD.name, sub: line('notices.myriad') }),
  crane: (): Notice => ({ kind: 'crane', title: CRANE.name, sub: line('notices.crane') }),
  lord: (kind: 'boss' | 'entrance', name: string, epithet: string): Notice => ({ kind, title: name, sub: (t) => ofLord(t, epithet) }),
  /** Its strength is halfway gone, and it fights on in earnest. */
  rises: (lord: LordKind): Notice => ({ kind: 'phase', title: line(`notices.${RISES[lord]}`), sub: line(`notices.${RISES[lord]}Hint`) }),
  /** The first storm of a run explains itself. Later ones only say how long they are. */
  ordeal: (first: boolean, n: number, rank: number): Notice => ({
    kind: 'ordeal',
    title: ORDEAL.name,
    sub: (t) => (first ? t('notices.ordeal') : t('notices.ordealAgain', { n, rank: rankAt(rank).name })),
  }),
  passed: (all: boolean): Notice => ({ kind: 'temper', title: line('notices.passedName'), sub: line(all ? 'notices.allBolts' : 'notices.noBolt') }),
  sworn: (oath: OathId): Notice => ({ kind: 'oath', title: OATHS[oath].name, sub: (t) => `${t(`gifts.${oath}Gives`)}. ${t(`gifts.${oath}Takes`)}` }),
  blessing: (id: BlessingId, level: number): Notice => ({
    kind: 'blessing',
    title: level > 1 ? `${BLESSINGS[id].name} ${roman(level)}` : BLESSINGS[id].name,
    sub: line(level > 1 ? `gifts.${id}Again` : `gifts.${id}First`),
  }),
  bond: (id: BondId): Notice => ({ kind: 'bond', title: BONDS[id].name, sub: line(`gifts.${id}`) }),
  rank: (index: number): Notice => ({ kind: 'rank', title: rankAt(index).name, sub: (t) => rankIn(t, index) || t('notices.rank') }),
  blade: (family: BladeArchetype): Notice => ({ kind: 'blade', title: BLADES[family].name, sub: line(`notices.${family}Joins`) }),
  /** With a full fan and no pair to merge, souls raise a single blade. */
  forged: (family: BladeArchetype, tier: number, alone: boolean): Notice => ({
    kind: 'merge',
    title: `${BLADES[family].name} ${roman(tier)}`,
    sub: line(alone ? 'notices.tempered' : 'notices.merged'),
  }),
};
