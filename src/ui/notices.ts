/**
 * What is said in passing while he fights: the headlines over the fight and the small notes beside it. The game and the
 * desktop interface both take it from here. Names of things are those of the rules, in every language; the rest is looked
 * up when it is drawn, so it changes with the language while it is still on the screen.
 */
import { AEGIS, ARMY, BLADES, BLESSINGS, BONDS, COUNTERS, CRANE, CRESCENT, DIPPER, DUEL, FERRY, FORMATIONS, FOX, GATE, GROVE, GUARD, IAIDO, ICE, INTENT, ISSEN, LAST, MADA, MYRIAD, OATH, OATHS, OMENS, ORDEAL, PARRY, POINT, RELICS, RIDE, RUSH, SHADE, SPIDER, STILL, TAM_THUC, TEMPER, TOAD, TOLL, TRUNG_LANG, VOLATILE, WHEEL, WIND } from '../game/config';
import type { BiomeId, BladeArchetype, BlessingId, BondId, CallingId, FormationId, LordKind, OathId, OmenId } from '../game/types';
import type { PlainKey, Say } from '../i18n';
import { rankAt, rankIn, roman } from './format';
import type { Tidings } from './habits';
import { ofLord } from './lords';
import type { HudBanner } from './store';

/** A name as it is, or whatever the language he reads makes of it. */
export type Told = string | ((t: Say) => string);
export type Notice = Omit<HudBanner, 'id'>;

export const inWords = (t: Say, told: Told): string => (typeof told === 'string' ? told : told(t));
/** A line of the dictionary that has nothing to fill in. */
export const line =
  (key: PlainKey): Told =>
  (t) =>
    t(key);

/**
 * What needs saying only once in a run: how it looks, the name it goes under, and how soon he has to know. The line below that
 * has the same key. Whatever sets it off comes more than once, so what he had no time to read is told the next time.
 */
const HINTS = {
  temper: ['temper', TEMPER.name],
  issen: ['issen', ISSEN.name, 'now'],
  last: ['last', LAST.name, 'now'],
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
  beyond: ['beyond', line('notices.beyondName'), 'soon'],
  reels: ['guard', line('notices.reelsName')],
  midway: ['guard', line('notices.midwayName'), 'soon'],
  workshopMidway: ['guard', line('notices.midwayName'), 'soon'],
  lamps: ['ferry', line('notices.lampsName')],
  heat: ['wheel', line('glossary.fervor')],
  swells: ['counter', line('notices.swellsName'), 'soon'],
  toll: ['toll', TOLL.name, 'soon'],
  tolled: ['toll', TOLL.name],
  grove: ['grove', GROVE.name],
  groveBreaks: ['grove', GROVE.breaks.name, 'soon'],
  groveSpring: ['grove', GROVE.spring.name],
  ferry: ['ferry', FERRY.name, 'soon'],
  ferryPole: ['ferry', FERRY.pole.name, 'now'],
  ferryFreed: ['ferry', FERRY.freed.name],
  ice: ['ice', ICE.name, 'soon'],
  iceSeals: ['ice', ICE.frost.name, 'soon'],
  iceHolds: ['ice', ICE.chill.name, 'now'],
  wind: ['wind', WIND.name, 'soon'],
  whirl: ['wind', WIND.whirl.name, 'soon'],
  army: ['army', ARMY.name, 'soon'],
  armyGong: ['army', ARMY.gong.name, 'now'],
  armySpear: ['army', ARMY.spear.name, 'now'],
  armyBows: ['army', ARMY.honours.name],
  aegis: ['elite', AEGIS.name, 'soon'],
  volatile: ['elite', VOLATILE.name, 'soon'],
  shade: ['elite', SHADE.name, 'soon'],
  kasa: ['elite', RUSH.name, 'soon'],
  toad: ['elite', TOAD.name, 'soon'],
  spider: ['elite', SPIDER.name, 'soon'],
  web: ['elite', SPIDER.web.name, 'soon'],
  gate: ['elite', GATE.name, 'soon'],
  mada: ['elite', MADA.name, 'now'],
  guard: ['guard', GUARD.name],
  wardenServes: ['guard', GUARD.warden.name, 'soon'],
  rivalServes: ['guard', GUARD.rival.name, 'soon'],
  dragonServes: ['guard', GUARD.dragon.name, 'soon'],
  giantServes: ['guard', GUARD.giant.name, 'soon'],
  foxServes: ['guard', GUARD.fox.name, 'soon'],
  maze: ['phase', FOX.art.name],
  shadow: ['counter', line('notices.shadowName'), 'now'],
  found: ['counter', line('notices.foundName'), 'now'],
  offer: ['offer', line('notices.offers')],
  oath: ['oath', OATH.name, 'now'],
  bolt: ['counter', line('notices.levinName'), 'soon'],
  follows: ['counter', line('world.chain'), 'now'],
  blows: ['counter', line('world.quake')],
  burns: ['counter', line('world.unseal')],
} satisfies Record<string, readonly [HudBanner['kind'], Told, HudBanner['when']?]>;
type Hint = keyof typeof HINTS;

/** What a calling calls otherwise than the swordsman, and what is nothing for it. The words themselves have a line of its own: see voice.ts. */
const OWN: Partial<Record<CallingId, Partial<Record<Hint, Told | null>>>> = {
  fist: { turned: line('world.ward'), last: line('world.chain'), dredge: line('world.quake'), issen: null, drawn: null, ride: null, point: null, formations: null },
  seal: { turned: line('world.shift'), last: line('world.unseal'), dredge: line('world.unseal'), blows: line('world.grand'), bolt: null, issen: null, drawn: null, ride: null, point: null, formations: null },
};

/** Hearing the bell teaches the same as being told to strike it. */
const TOPIC: Partial<Record<Hint, Hint>> = { tolled: 'toll' };

/** What he has been told in this run, or has found out by himself. */
export class Hints {
  private readonly known = new Set<Hint>();
  private own: Partial<Record<Hint, Told | null>> = {};

  /** Somebody sets out anew. */
  clear(calling: CallingId = 'sword'): void {
    this.known.clear();
    this.own = OWN[calling] ?? {};
  }

  /** He needs no telling. */
  skip(id: Hint): void {
    this.known.add(TOPIC[id] ?? id);
  }

  /** The words for it, the first time. */
  give(id: Hint): Notice | null {
    const own = this.own[id];
    if (own === null || this.known.has(TOPIC[id] ?? id)) return null;
    this.skip(id);
    const [kind, title, when]: readonly [HudBanner['kind'], Told, HudBanner['when']?] = HINTS[id];
    return { kind, title: own ?? title, sub: line(`notices.${id}`), when, missed: () => this.known.delete(TOPIC[id] ?? id) };
  }
}

const RISES = { warden: 'wardenRises', rival: 'rivalRises', dragon: 'dragonRises', giant: 'giantRises', fox: 'foxRises' } as const satisfies Record<LordKind, string>;

/** What may be said again and again. */
export const notices = {
  /** Which keys are no longer where they were. */
  keys: ({ title, line, read }: Tidings): Notice => ({ kind: 'keys', title, sub: line, read }),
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
    sub: (t) => (first ? t('notices.ordeal') : t('notices.ordealAgain', { n, rank: rankAt(t, rank) })),
  }),
  passed: (all: boolean): Notice => ({ kind: 'temper', title: line('notices.passedName'), sub: line(all ? 'notices.allBolts' : 'notices.noBolt') }),
  sworn: (oath: OathId): Notice => ({ kind: 'oath', title: OATHS[oath].name, sub: (t) => `${t(`gifts.${oath}Gives`)}. ${t(`gifts.${oath}Takes`)}` }),
  blessing: (id: BlessingId, level: number): Notice => ({
    kind: 'blessing',
    title: level > 1 ? `${BLESSINGS[id].name} ${roman(level)}` : BLESSINGS[id].name,
    sub: line(level > 1 ? `gifts.${id}Again` : `gifts.${id}First`),
  }),
  bond: (id: BondId): Notice => ({ kind: 'bond', title: BONDS[id].name, sub: line(`gifts.${id}`) }),
  rank: (index: number): Notice => ({ kind: 'rank', title: (t) => rankAt(t, index), sub: (t) => rankIn(t, index) || t('notices.rank') }),
  /** Souls have made him stronger, who gets no blades. */
  force: (n: number): Notice => ({ kind: 'temper', title: (t) => `${t('fight.force')} ${roman(n)}`, sub: line('notices.force') }),
  blade: (family: BladeArchetype): Notice => ({ kind: 'blade', title: BLADES[family].name, sub: line(`notices.${family}Joins`) }),
  /** With a full fan and no pair to merge, souls raise a single blade. */
  forged: (family: BladeArchetype, tier: number, alone: boolean): Notice => ({
    kind: 'merge',
    title: `${BLADES[family].name} ${roman(tier)}`,
    sub: line(alone ? 'notices.tempered' : 'notices.merged'),
  }),
};
