import { applied, syncBench } from './workshop';
import type { Journey } from './journey';
import { requireRule } from './rules';
import { brings, joined, numbered, say, takes, thing, type Said, type Saying } from './say';
import { craftOf, type Calling, type Shelf } from './callings';
import { hasStature, weight } from './progression';
import { forestKill, pickOpened, picks, soulShare, type Jade, type Robe } from './relics';
import { rifted } from './rift';
export { requireRule, RuleError } from './rules';
import { resolveBuild, starter, type Build, type Skill } from '../game/schoolBuild';

/** A field trial earned a full trip in 149 s at one credit per kill. Keep the hit rate, scale persistent loot only. */
export const monstersPerCredit = 5;
export const thresholds = [0, 40, 180, 480, 1200, 2880, 6000, 12000];
export const canGreet = (xp: number) => xp >= thresholds[thresholds.length - 1];
export const level = (xp: number) => thresholds.filter((n) => xp >= n).length;
export const families = ['slash', 'pierce', 'crush'] as const;
export const bladeTier = (souls: number, slot: number) =>
  Math.min(3, 1 + Math.floor((souls + 12 * (1 - slot)) / 24)) as 1 | 2 | 3;
export type Family = (typeof families)[number];
export const familyName = { slash: 'Nguyệt Đao', pierce: 'Kinh Lôi', crush: 'Phá Sơn' };

export type Area = 'shore' | 'lake';
export type Root = 'focus' | 'pursuit';
export type Weapon = 'reed' | 'sun' | 'mist';
export type Preset = {
  root: Root;
  third: boolean;
  pair: [Family, Family];
  weapon: Build['weapon'];
  charm: Build['charm'];
  spread: boolean;
  sweep: boolean;
  /** Missing where nothing is worn. */
  robe?: Robe;
  jade?: Jade;
};
export const recipes = {
  link: [180, 36, 'Ô kỹ năng II', 'Phản đòn hồi 2 HP hoặc lướt hoàn 0,4 giây'],
  sun: [480, 60, 'Nhật kiếm', 'Bình Minh · +8 lực'],
  mist: [480, 60, 'Vũ kiếm', 'Sương Mai · +8 tốc'],
  coal: [1200, 120, 'Bùa lửa', 'Bình Minh · +6% lực'],
  pearl: [1200, 120, 'Ngọc trai', 'Sương Mai · +14 HP'],
  anchor: [2880, 240, 'Đột phá I', 'Ô III · neo trụ hoặc gốc nhánh kia'],
  form: [6000, 480, 'Đột phá II', 'Biến thể nhát ba · quét hoặc đâm'],
  ink: [12000, 960, 'Mực thiên thanh', 'Hào quang của bậc thầy'],
  dye: [0, 120, 'Nhuộm kiếm', 'Vệt kiếm hổ phách'],
  shrine: [0, 300, 'Hoa đăng', 'Đèn sen bên bến'],
} as const;
export type Recipe = keyof typeof recipes;
export type Hero = {
  name: string;
  xp: number;
  ash: number;
  fragments: number;
  seals: number;
  misses: number;
  remainder: number;
  mastery: Record<Family, number>;
  owned: Recipe[];
  style: string;
  rootKnown: boolean;
  presets: Preset[];
  active: number;
  quests: string[];
  week: number;
  version: number;
  bag?: Collection;
  linked?: true;
  journey?: Journey;
  /** Missing on fighters from before there was a choice. They are swordsmen. */
  calling?: Calling;
  /** Whose sets lie in `presets`, `active` and `mastery` now. The others wait in `shelves`. */
  worn?: Calling;
  shelves?: Partial<Record<Calling, Shelf>>;
  /** When the calling was last changed, once changes are rationed. */
  turned?: number;
};
export function freshHero(name: string, calling?: Calling): Hero {
  const preset = (): Preset => ({
    root: 'focus',
    third: false,
    pair: ['slash', 'crush'],
    weapon: 'reed',
    charm: 'cord',
    spread: false,
    sweep: false,
  });
  return {
    name,
    bag: emptyBag(),
    xp: 0,
    ash: 0,
    fragments: 0,
    seals: 0,
    misses: 0,
    remainder: 0,
    mastery: { slash: 0, pierce: 0, crush: 0 },
    owned: [],
    style: '',
    rootKnown: false,
    presets: [preset(), preset(), preset()],
    active: 0,
    quests: [],
    week: 0,
    version: 0,
    ...(calling && { calling }),
  };
}
const baseStats = resolveBuild(starter());
export const current = (h: Hero) => h.presets[h.active];
/** Either sword can unlock split targeting for the equipped pair. */
export const canSpread = (h: Hero) => current(h).pair.some((family) => h.mastery[family] >= 240);
/** Everything that makes a fighter stronger for good, in the order in which it is added up: first what gives points, then
 * what gives a share of them. Whatever comes later gets its place here and is then counted, shown and held by the ceiling
 * like the others. Robes and jades are missing, because they give no number. */
export const sources = ['weapon', 'charm', 'skills', 'line', 'forge', 'realm', 'soul'] as const;
export type Source = (typeof sources)[number];
/** One number for strength: a new fighter of any calling is 1,000. */
export const might = (health: number, max: number, power: number) => Math.round(1000 * (max / health) * (power / 100));
/** What all sources together may come to. Another one has to take from those that are there. */
export const ceiling = 2000;
const hundredths = (n: number) => Math.round(n * 100) / 100;
/** The numbers of a fight as they would be with only some of the sources. `plain` is the power without the realm's share,
 * and is the power itself while 'stature' is off. */
export function resolveFrom(h: Hero, counted: readonly Source[]) {
  const p = current(h),
    on = hasStature(h);
  const has = (source: Source) => counted.includes(source);
  const skills: Skill[] = [];
  if (h.rootKnown) skills.push(p.root);
  if (h.owned.includes('link')) skills.push(p.root === 'focus' ? 'riposte' : 'flow');
  if (h.owned.includes('anchor')) skills.push(p.third ? (p.root === 'focus' ? 'pursuit' : 'focus') : 'anchor');
  const stats = resolveBuild({
    ...starter(),
    ...(has('weapon') && { weapon: p.weapon }),
    ...(has('charm') && { charm: p.charm }),
    ...(has('skills') && { skills }),
  });
  const gear = applied(h);
  const craft = craftOf(h);
  const forged = has('forge') ? gear : { weapon: 0, charm: 0 },
    realm = has('realm') ? weight(h) : { power: 0, health: 0 },
    souls = has('soul') ? soulShare(h) : 1;
  let plain = stats.power * (1 + forged.weapon * 0.005);
  let power = plain * (1 + realm.power / 100);
  let max =
    Math.round((craft.health + stats.health) * (1 + forged.charm * 0.01) * (1 + realm.health / 100) * souls) -
    (gear.light && has('line') ? 5 : 0);
  if (on) {
    const over = Math.sqrt(((max / craft.health) * (power / 100)) / (ceiling / 1000));
    if (over > 1) max = Math.floor(max / over);
    // The page shows hundredths, so a blow counts no more than those.
    power = over > 1 ? Math.floor((power / over) * 100) / 100 : hundredths(power);
    plain = Math.min(power, hundredths(plain));
  }
  const poise = stats.poise + craft.poise - baseStats.poise;
  return { ...stats, poise, max, power, plain, skills, gear };
}
export const resolveHero = (h: Hero) => resolveFrom(h, sources);
export type Part = Record<'power' | 'tempo' | 'max' | 'poise' | 'worth', number> & { source: Source };
/** Lực chiến, and what each source adds to it and to the numbers behind it. The parts are the differences between the
 * real numbers with one source more each time, so they add up to exactly what the server fights with. */
export function strength(h: Hero) {
  const { health } = craftOf(h);
  let last = resolveFrom(h, []);
  const worth = (s: typeof last) => might(health, s.max, s.power);
  const parts = sources.map((source, i): Part => {
    const from = last;
    last = resolveFrom(h, sources.slice(0, i + 1));
    return {
      source,
      power: hundredths(last.power - from.power),
      tempo: hundredths(last.tempo - from.tempo),
      max: last.max - from.max,
      poise: hundredths(last.poise - from.poise),
      worth: worth(last) - worth(from),
    };
  });
  return { total: worth(last), health, parts };
}
export type Reward = {
  automatic?: import('./expedition').Stamp;
  source: string;
  kind: 'mob' | 'gate' | 'late' | 'boss' | 'lesson' | 'rift';
  pet?: import('./animals').Pet;
  study?: import('./arts').Study;
  watch?: 'east' | 'north';
  camp?: number;
  family?: Family;
  untouched?: boolean;
  cleanVersion?: 2;
  /** Gate loss. Same fixed amount as a late win, without any other credit. */
  consolation?: true;
  /** Which of the prizes of a rift. */
  prize?: number;
};

export const guideWeek = (at: number) => Math.floor(at / 604800000);
export function canGuide(h: Hero, week: number) {
  return h.quests.includes('lake') && h.quests.includes('warden') && h.week < week;
}
export function rewardGuide(h: Hero, week: number) {
  requireRule(canGuide(h, week), 'refusals.guideNotYet');
  h.week = week;
  h.seals++;
  return [say('receipts.guided'), sigils(1)];
}

const sigils = (n: number) => brings(say('receipts.sigils', { n }), { seals: n });
export const ashSaid = (ash: number) => brings(say('receipts.ash', { ash }), { ash });
export function grant(h: Hero, r: Reward, random = Math.random): Saying[] {
  if (r.kind === 'lesson') {
    requireRule(r.family && h.mastery[r.family] >= 48, 'refusals.lessonClosed');
    const name = 'test-' + r.family;
    if (h.mastery[r.family] >= 960) {
      flag(h, 'master-' + r.family);
      h.style = 'master-' + r.family;
    }
    flag(h, name);
    return [say(h.mastery[r.family] >= 960 ? 'receipts.lessonInk' : 'receipts.lessonPassed', { family: thing(r.family) })];
  }
  if (r.kind === 'rift') return rifted(h, r);
  const had = picks(h);
  if (r.kind === 'mob' && r.watch && h.quests.includes('bamboo') && !h.quests.includes('gate')) {
    const mark = 'watch-' + r.watch;
    const count = h.quests.filter((q) => q.startsWith(mark)).length;
    if (count < 4) flag(h, mark + count);
    if (h.quests.filter((q) => q.startsWith('watch-')).length >= 8) flag(h, 'gate');
  }
  const old = h.seals;
  const roll = (chance: number) => {
    if (h.misses >= 11 || random() < chance) {
      h.seals++;
      h.misses = 0;
    } else h.misses++;
  };
  const full = r.kind === 'gate' || r.kind === 'boss';
  const mob = r.kind === 'mob';
  if (mob) forestKill(h, r.camp);
  if (mob) h.fragments = ((h.fragments ?? 0) + 1) % monstersPerCredit;
  const credit = mob && h.fragments === 0;
  const xp = full ? 60 : r.kind === 'late' ? 20 : 1;
  const ash = full ? 12 : r.kind === 'late' ? 4 : credit ? 1 + Number(random() < 0.25) : 0;
  if (full) roll(0.25);
  if (credit && ++h.remainder >= 12) {
    h.remainder = 0;
    roll(0.1);
  }
  if (r.family && r.kind !== 'late') h.mastery[r.family] += full ? 12 : 1;
  if (r.kind === 'gate' && h.quests.includes('bamboo')) flag(h, 'gate');
  const distinction = r.cleanVersion === 2 ? 'warden-clean-v2' : 'warden-clean';
  const flawless = r.kind === 'boss' && r.untouched && !h.quests.includes(distinction);
  if (r.kind === 'boss') flag(h, 'warden');
  if (flawless) flag(h, distinction);
  if (r.pet && h.journey?.active && h.journey.features.includes('pets') && h.journey.stable?.owned.includes(r.pet))
    h.journey.stable.trips[r.pet]++;
  h.xp += xp;
  syncBench(h);
  h.ash += ash;
  const imprint = full
    ? collect((h.bag ??= emptyBag()), {
        source: r.source,
        pattern: Math.min(patterns.length - 1, Math.floor(random() * patterns.length)),
      })
    : undefined;
  const reason =
    r.kind === 'boss'
      ? flawless
        ? say('receipts.wardenClean')
        : say('receipts.warden')
      : r.kind === 'gate'
        ? say('receipts.gateWon')
        : r.kind === 'late'
          ? say(r.consolation ? 'receipts.gateHeld' : 'receipts.gateLate')
          : undefined;
  return joined(
    reason,
    say(h.journey?.active ? 'receipts.gain' : 'receipts.gainXp', { xp }),
    ash ? ashSaid(ash) : say('receipts.splinters', { n: h.fragments! }),
    h.seals > old && sigils(h.seals - old),
    imprint,
    pickOpened(h, had),
  );
}
export function flag(h: Hero, key: string) {
  if (!h.quests.includes(key)) h.quests.push(key);
}
export const presetCount = (h: Hero) => 1 + Number(h.xp >= 1200) + Number(h.xp >= 6000);
/** Commands are IDs only. The caller checks the location and wraps this in a versioned transaction. */
export function craft(h: Hero, id: string) {
  const p = current(h);
  if (/^(store|take|wear|print)-[0-9]+$/.test(id)) return decorate(h, id);
  if (id === 'focus' || id === 'pursuit') {
    requireRule(h.xp >= 40, h.journey?.active ? say('refusals.needXp', { xp: 40 }) : 'refusals.needOldXp');
    p.root = id;
    h.rootKnown = true;
    return say('receipts.rootChosen', { root: thing(id) });
  } else if (id.startsWith('preset-')) {
    const index = Number(id.slice(7));
    requireRule(Number.isInteger(index) && index >= 0 && index < presetCount(h), 'refusals.setClosed');
    h.active = index;
    return say('receipts.setChosen', { n: index + 1 });
  } else if (id.startsWith('pair-')) {
    const [a, b] = id.slice(5).split('-') as Family[];
    requireRule(
      families.includes(a) && families.includes(b) && a !== b && id === 'pair-' + a + '-' + b,
      'refusals.twoFamilies',
    );
    p.pair = [a, b];
    if (!canSpread(h)) p.spread = false;
    return say('receipts.pair', { first: thing(a), second: thing(b) });
  } else if (id === 'third' || id === 'spread' || id === 'sweep') {
    requireRule(
      id === 'third' ? h.owned.includes('anchor') : id === 'sweep' ? h.owned.includes('form') : canSpread(h),
      'refusals.variantClosed',
    );
    p[id] = !p[id];
    if (id === 'third') return say(p.third ? 'receipts.thirdSide' : 'receipts.thirdAnchor');
    if (id === 'sweep') return say(p.sweep ? 'receipts.sweepWide' : 'receipts.sweepThrust');
    return say(p.spread ? 'receipts.bladesSplit' : 'receipts.bladesJoined');
  } else if (id === 'seal') {
    requireRule(h.seals > 0 && !h.quests.includes('seal'), 'refusals.needsSigil');
    h.seals--;
    flag(h, 'seal');
    h.style = 'seal';
    return takes(say('receipts.sealCarved'), { seals: 1 });
  } else if (id.startsWith('style-')) {
    const s = id.slice(6);
    requireRule(
      !s ||
        (s.startsWith('master-') && h.quests.includes(s)) ||
        (s === 'seal' && h.quests.includes(s)) ||
        (s === 'ink' && h.owned.includes(s)) ||
        (s === 'dye' && h.owned.includes(s)),
      'refusals.inkClosed',
    );
    h.style = s;
    return say(s ? 'receipts.styleOn' : 'receipts.styleOff');
  } else {
    requireRule(Object.hasOwn(recipes, id), 'refusals.noRecipe');
    const key = id as Recipe;
    const [xp, cost] = recipes[key];
    const what = thing(key);
    const owned = h.owned.includes(key);
    if (!owned) {
      requireRule(h.xp >= xp && h.ash >= cost, h.journey?.active ? 'refusals.lacksXpOrAsh' : 'refusals.lacksOldXpOrAsh');
      if (key === 'link') requireRule(h.rootKnown, 'refusals.rootFirst');
      if (key === 'anchor') requireRule(h.owned.includes('link'), 'refusals.needsSlot');
      if (key === 'form') requireRule(h.owned.includes('anchor'), 'refusals.needsFirstStep');
      h.ash -= cost;
      h.owned.push(key);
    } else requireRule(['sun', 'mist', 'coal', 'pearl'].includes(key), 'refusals.openAlready');
    if (key === 'sun' || key === 'mist') p.weapon = key;
    if (key === 'coal' || key === 'pearl') p.charm = key;
    syncBench(h);
    if (key === 'dye' || key === 'ink') h.style = key;
    return owned ? say('receipts.equipped', { what }) : takes(say('receipts.opened', { what, ash: cost }), { ash: cost });
  }
}

/** Each full hunt leaves an impression. Nothing here changes damage or the ash budget.
 * The receipt transaction deduplicates the drop. Stored pieces retain that source when moved. */
export type Impression = { source: string; pattern: number };
export type Collection = { pouch: Impression[]; waiting: Impression[]; petals: number };
export const pouchSize = 24;
const petal = brings(say('receipts.petal'), { petal: 1 });
const patternSaid = (i: number): Saying =>
  say('things.impression', {
    motif: numbered('motif', Math.floor(i / hues.length)),
    hue: numbered('hue', i % hues.length),
  });
const motifs = ['Nguyệt', 'Trúc', 'Đào', 'Sen', 'Tuyết', 'Vân'];
const hues = ['bạch', 'lam', 'hồng', 'tím', 'lục'];
export const patterns = Array.from({ length: motifs.length * hues.length }, (_, i) => ({
  name: motifs[Math.floor(i / hues.length)] + ' ' + hues[i % hues.length],
  color: ['#eeeade', '#93bde8', '#e59db0', '#b5a0d2', '#8dc4ab'][i % hues.length],
}));
export const emptyBag = (): Collection => ({ pouch: [], waiting: [], petals: 0 });
export function collect(bag: Collection, piece: Impression): Saying | undefined {
  if ([...bag.pouch, ...bag.waiting].some((p) => p.source === piece.source)) return;
  if ([...bag.pouch, ...bag.waiting].some((p) => p.pattern === piece.pattern)) {
    bag.petals++;
    return petal;
  }
  const full = bag.pouch.length >= pouchSize;
  (full ? bag.waiting : bag.pouch).push(piece);
  return say(full ? 'receipts.impressionWaits' : 'receipts.impression', { pattern: patternSaid(piece.pattern) });
}

function decorate(h: Hero, id: string): Said {
  const bag = (h.bag ??= emptyBag());
  const [op, raw] = id.split('-');
  const n = Number(raw);
  requireRule(Number.isInteger(n) && patterns[n] && String(n) === raw, 'refusals.badImpression');
  if (op === 'print') {
    requireRule(
      bag.petals >= 5 && ![...bag.pouch, ...bag.waiting].some((p) => p.pattern === n),
      'refusals.needsPetals',
    );
    bag.petals -= 5;
    return joined(takes(say('receipts.printed'), { petal: 5 }), collect(bag, { source: 'print/' + n, pattern: n }));
  }
  const from = op === 'take' ? bag.waiting : bag.pouch;
  const index = from.findIndex((p) => p.pattern === n);
  requireRule(index !== -1, 'refusals.impressionElsewhere');
  if (op === 'wear') {
    h.style = 'mark-' + n;
    return say('receipts.impressionWorn', { pattern: patternSaid(n) });
  }
  if (op === 'take') requireRule(bag.pouch.length < pouchSize, 'refusals.storeFirst');
  if (h.style === 'mark-' + n) h.style = '';
  (op === 'take' ? bag.pouch : bag.waiting).push(from.splice(index, 1)[0]);
  return say(op === 'take' ? 'receipts.impressionTaken' : 'receipts.impressionStored');
}
