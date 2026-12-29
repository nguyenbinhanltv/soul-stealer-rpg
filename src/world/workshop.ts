import { reserveHarvest } from './market';
import type { Hero, Preset } from './build';
import { craftsmen, type Calling, type Shelf } from './callings';
import type { Site } from './journey';
import { routeTo } from './navigation';
import { boundReason } from './relics';
import { constrain, distance, marks, places } from './shore';
import { requireRule } from './rules';

export const jobs = ['Tiều phu', 'Thợ mỏ', 'Thợ rèn'];
export const stock = {
  reed: 'Đốt trúc',
  ore: 'Quặng',
  blank: 'Phôi',
  reins: 'Dây cương',
  frame: 'Khung đèn',
  seat: 'Yên thêu',
  silver: 'Tinh quặng',
  gem: 'Đá khắc vân',
  chime: 'Chuông gió',
  spare: 'Phôi dự phòng',
  inscription: 'Bản khắc',
  mold: 'Khuôn Huyền',
};
export type Material = keyof typeof stock;
export const techniques: { id: Material; cost: Partial<Record<Material, number>> }[] = [
  { id: 'reed', cost: {} },
  { id: 'reins', cost: { reed: 3 } },
  { id: 'frame', cost: { reed: 4, reins: 1 } },
  { id: 'seat', cost: { reins: 2, frame: 1 } },
  { id: 'ore', cost: {} },
  { id: 'silver', cost: { ore: 3 } },
  { id: 'gem', cost: { silver: 1, ore: 2 } },
  { id: 'chime', cost: { silver: 1, gem: 1 } },
  { id: 'blank', cost: { ore: 2, reed: 1 } },
  { id: 'spare', cost: { blank: 1, ore: 1 } },
  { id: 'inscription', cost: { spare: 1, gem: 1 } },
  { id: 'mold', cost: { inscription: 1, frame: 1 } },
];
export const jobGrades = [0, 20, 80, 200] as const;
export const deposits: { area: Site['area']; id: string; job: number }[] = [
  { area: 'shore', id: 'grove', job: 0 },
  { area: 'shore', id: 'bridge', job: 0 },
  { area: 'shore', id: 'camp0', job: 0 },
  { area: 'shore', id: 'camp6', job: 1 },
  { area: 'shore', id: 'camp7', job: 1 },
  { area: 'shore', id: 'shrine', job: 1 },
  { area: 'lake', id: 'shrine', job: 1 },
  { area: 'lake', id: 'ferry', job: 1 },
  { area: 'lake', id: 'ice', job: 0 },
  { area: 'lake', id: 'crossing', job: 0 },
];
export const nodeTime = 5 * 60 * 1000;
/** From the bank to the middle of a closed pass is six metres, so its bamboo can be cut in either season. */
const nodeReach = 8;
export const nodesAt = (p: Site) =>
  deposits.findIndex((d) => d.area === p.area && distance(p, marks(p.area)[d.id]) <= nodeReach);
/** What the map and the job book say about a point that rests, or nothing once it can be used. */
export function restLeft(b: Bench, i: number, now: number) {
  const left = Math.ceil(((b.due[i] ?? 0) - now) / 1000);
  return left > 0 ? 'Còn ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') : '';
}
/** Whether the guide would lead there. Nobody works in a pass that has closed under their feet either: the next step
 * puts them on a bank, and that may be the wrong one. */
function wayTo(p: Site, id: string) {
  const { area, winter, iceOpen = false } = p;
  if (area !== 'lake' || winter === undefined) return true;
  const foot = { x: p.x, z: p.z };
  constrain(foot, area, winter, iceOpen);
  if (foot.z !== p.z) return false;
  return distance(p, marks(area)[id]) <= nodeReach || routeTo(p, id, { area, winter, iceOpen }).length > 0;
}
/** Where the pinned job finds its goods in one region, for the map. The smith works at his forge. */
export function pinnedPoints(b: Bench | undefined, area: Site['area'], now: number) {
  if (b?.pin === undefined) return [];
  if (b.pin === 2) return area === 'shore' ? [{ id: 'forge', left: '' }] : [];
  return deposits.flatMap((d, i) =>
    d.area === area && d.job === b.pin ? [{ id: d.id, left: restLeft(b, i, now).replace('Còn ', '') }] : [],
  );
}
export const gearNames = { sun: 'Nhật kiếm', mist: 'Vũ kiếm', pearl: 'Ngọc trai', coal: 'Bùa lửa' } as const;
export type Model = keyof typeof gearNames;
export const isModel = (k: string): k is Model => Object.hasOwn(gearNames, k);
export const engravings = {
  plain: 'Để trống',
  wide: 'Lưỡi rộng · Tầm quét +8%, sát thương quét −5%',
  light: 'Nhẹ chân · Chuyên né, không tăng khả năng đỡ đòn. Né chuẩn hồi lướt nhanh hơn 0,15 giây. −5 HP tối đa.',
} as const;
export type Line = keyof typeof engravings;
export type Item = {
  id: string;
  model: Model;
  level: number;
  revision: number;
  guarded: boolean;
  lines: Line[];
  /** Slots whose first engraving, the free one, has been used. */
  carved?: number[];
  bound: true;
};
export type Slot = 'weapon' | 'charm';
/** What a trade makes to be looked at. Setting one up uses it for good. After that it is put away and shown for free. */
export const decorations = {
  seat: 'Trải lên yên khi cưỡi thú. Ai ở gần cũng thấy.',
  chime: 'Treo ở bến. Chỉ bạn thấy.',
  frame: 'Bọc cây đèn cạnh lò rèn. Chỉ bạn thấy.',
  mold: 'Hiện trên vũ khí +9. Ai ở gần cũng thấy.',
} as const satisfies Partial<Record<Material, string>>;
export type Decor = keyof typeof decorations;
/** The two moulds of chapter V, in the order of its answers. Their places are what a save holds, plus one. */
export const patterns = ['Vân chữ', 'Vân búa'];
export const patternPrice = 120;
export type Ref = { id: string; line: number };
export type Lot = { free: number; bound: number };
export type Bench = {
  revision: 1;
  issued: number;
  spent: number;
  next: number;
  items: Item[];
  waiting: Item[];
  refs: Partial<Record<Slot, Ref>>[];
  /** What each set took off, newest first. */
  past?: Ref[][];
  supply: Partial<Record<Material, Lot>>;
  due: Record<number, number>;
  skill: number[];
  grades: number[];
  orders: number[];
  pin?: number;
  learned: boolean;
  proof: boolean;
  badges: string[];
  paidDust: number;
  /** 1 is set up and shown, 0 is set up and put away. */
  decor?: Partial<Record<Decor, 0 | 1>>;
  /** The mould on the weapon, 0 for none. */
  pattern?: 0 | 1 | 2;
  /** The smith has taught the mould the chapter did not give. */
  both?: true;
  /** Pieces of +9 that passed the test without a hit. */
  pure?: string[];
};
export const capacity = 24;
export const slotOf = (k: Model): Slot => (k === 'sun' || k === 'mist' ? 'weapon' : 'charm');
export const lineOf = (slot: Slot) => (slot === 'weapon' ? 'wide' : 'light');
export const credit = (xp: number) => Math.max(0, Math.floor((xp - 1200) / 100));
export const newBench = (): Bench => ({
  revision: 1,
  issued: 0,
  spent: 0,
  next: 1,
  items: [],
  waiting: [],
  refs: [{}, {}, {}],
  supply: {},
  due: {},
  skill: [0, 0, 0],
  grades: [0, 0, 0],
  orders: [0, 0, 0],
  learned: false,
  proof: false,
  badges: [],
  paidDust: 0,
});
function item(id: string, model: Model): Item {
  return { id, model, level: 0, revision: 0, guarded: false, bound: true, lines: ['plain'] };
}
/** Remembered per set, so a copy and its engraving come back together with that weapon or charm. */
export function putAway(b: Bench, i: number, slot: Slot) {
  const ref = b.refs[i]?.[slot];
  if (!ref) return;
  const past = (b.past ??= [[], [], []]);
  past[i] = [{ ...ref }, ...(past[i] ?? []).filter((r) => r.id !== ref.id)];
}
export function syncBench(h: Hero) {
  const j = h.journey;
  if (!j?.active || !j.features.includes('gear')) return;
  const b = (j.bench ??= newBench());
  b.issued = Math.max(b.issued, credit(h.xp));
  for (const k of h.owned) if (isModel(k) && !b.items.some((i) => i.id === k)) b.items.push(item(k, k));
  h.presets.forEach((p, i) => {
    const refs = (b.refs[i] ??= {});
    for (const slot of ['weapon', 'charm'] as const) {
      const model = p[slot];
      const same = b.items.filter((it) => it.model === model),
        fits = (r?: Ref) => same.some((it) => it.id === r?.id);
      if (!isModel(model) || !h.owned.includes(model)) {
        putAway(b, i, slot);
        delete refs[slot];
        continue;
      }
      if (fits(refs[slot])) continue;
      putAway(b, i, slot);
      const best = same.reduce((a, it) => (it.level > a.level ? it : a));
      refs[slot] = { ...(b.past?.[i]?.find(fits) ?? { id: best.id, line: 0 }) };
    }
  });
}
/** Raise this with any price in this file. An open page shows the prices it was built with and must not pay others. */
export const tariff = 1;
const unpriced = /^(gather|pin|lesson|take|protect|equip|switch|pattern):/;
/** The page adds the list it shows to each command. Pages from before that showed the first list. */
export function checkPrices(request: string) {
  const [command, seen = '1'] = request.split('@');
  requireRule(seen === String(tariff) || unpriced.test(command), 'Giá vừa đổi, hãy xem lại');
  return command;
}
const grouped = (n: number) => n.toLocaleString('vi-VN');
export const quality = (n: number) => ['Thô', 'Tinh', 'Linh', 'Huyền'][Math.floor(n / 3)];
export const costs = [2, 4, 6, 12, 20, 28, 48, 96, 144] as const;
export function upgrade(h: Hero, it: Item) {
  const b = h.journey!.bench!,
    n = it.level + 1,
    crystals = costs[it.level] ?? 0,
    ash = crystals * 12,
    blanks = n <= 3 ? 1 : n <= 6 ? 2 : 4;
  const xp = n <= 3 ? 1200 : n <= 6 ? 12000 : n <= 8 ? 18000 : 33000;
  const missing = [
    ...(n > 9 ? ['Đã đạt Huyền'] : []),
    ...(h.xp < xp ? ['Cần ' + grouped(xp) + ' tu vi'] : []),
    ...(!h.owned.includes('link') ? ['Mở ô II'] : []),
    ...(n >= 3 && !b.learned ? ['Học khắc tại lò'] : []),
    ...(n === 9 && !b.proof ? ['Thử rèn tại hình nhân'] : []),
    ...(b.issued - b.spent < crystals ? ['Thiếu ' + (crystals - b.issued + b.spent) + ' tinh thạch'] : []),
    ...(h.ash < ash ? ['Thiếu ' + grouped(ash - h.ash) + ' tro'] : []),
    ...(total(b, 'blank') < blanks ? ['Thiếu ' + (blanks - total(b, 'blank')) + ' phôi'] : []),
  ];
  return { crystals, ash, blanks, xp, missing, n };
}
const holds = (r: Bench['refs'][number], id: string) => r.weapon?.id === id || r.charm?.id === id;
export function usedBy(b: Bench, id: string) {
  return b.refs.flatMap((r, i) => (holds(r, id) ? [i] : []));
}
/** The callings not in use now that have this piece in one of their sets, and will want it when they come back. */
export function shelvedBy(h: Hero, id: string) {
  const all = Object.entries(h.shelves ?? {}) as [Calling, Shelf][];
  return all.flatMap(([calling, { refs }]) => (refs?.some((r) => holds(r, id)) ? [calling] : []));
}
export function applied(h: Hero, idx = h.active) {
  const j = h.journey,
    b = j?.active && j.features.includes('gear') ? j.bench : undefined;
  function read(k: Slot) {
    const r = b?.refs[idx]?.[k];
    const x = r && b?.items.find((it) => it.id === r.id && it.model === h.presets[idx][k]);
    return { n: x?.level ?? 0, line: x && x.level >= 3 ? x.lines[r.line] : 'plain' };
  }
  const w = read('weapon'),
    c = read('charm');
  return { weapon: w.n, charm: c.n, wide: w.line === 'wide', light: c.line === 'light' };
}
/** The hero as if the piece in this slot carried the engraving, to be tried at the dummy. A copy: nothing here is ever
 * saved or paid. Nothing to try when the piece is not worn, has no open line or carries it already. */
export function tried(h: Hero, slot: Slot, tone: Line): Hero | undefined {
  if (tone !== lineOf(slot) || !canTry(h, slot)) return;
  const copy = structuredClone(h),
    b = copy.journey!.bench!,
    { id, line } = b.refs[h.active][slot]!;
  b.items.find((x) => x.id === id)!.lines[line] = tone;
  return copy;
}
export function canTry(h: Hero, slot: Slot) {
  const j = h.journey,
    b = j?.active && j.features.includes('gear') ? j.bench : undefined,
    ref = b?.refs[h.active]?.[slot],
    it = ref && b!.items.find((x) => x.id === ref.id);
  if (!it || it.model !== h.presets[h.active][slot] || it.level < 3) return false;
  return it.lines[ref!.line] !== undefined && !applied(h)[lineOf(slot)];
}
/** The worn pieces of +9 that have not passed the test without a hit. */
export function untested(h: Hero) {
  const j = h.journey,
    b = j?.active && j.features.includes('gear') ? j.bench : undefined,
    worn = b?.refs[h.active];
  return (b?.items ?? []).filter(
    (x) =>
      x.level === 9 &&
      x.id === worn?.[slotOf(x.model)]?.id &&
      x.model === h.presets[h.active][slotOf(x.model)] &&
      !b!.pure?.includes(x.id),
  );
}
/** The moulds this hero may use. The answer in chapter V gives the first one, however long ago it was. */
export function knownPatterns(h: Hero): (1 | 2)[] {
  const first = h.journey?.story?.choices?.[4];
  if (first === undefined) return [];
  return h.journey!.bench?.both ? [1, 2] : [first ? 2 : 1];
}
/** Only the sweep of Đột phá II is wider with Lưỡi rộng, so a set without that sweep has no use for it. */
export const wideHelps = (h: Hero) => h.owned.includes('form') && h.presets[h.active].sweep;
/** The first engraving of a slot comes with the step that opened it, and taking one off is free. */
export function linePrice(b: Bench, it: Item, pos: number, tone: Line) {
  const used = it.lines[pos] !== 'plain' || it.carved?.includes(pos);
  if (tone === 'plain' || !used) return 'free';
  return total(b, 'inscription') ? 'paper' : 'ash';
}
export const lot = (b: Bench, id: Material) => b.supply[id] ?? { free: 0, bound: 0 };
export const total = (b: Bench, id: Material) => lot(b, id).free + lot(b, id).bound;
export function add(b: Bench, id: Material, n: number, locked: boolean) {
  requireRule(Number.isSafeInteger(n) && n > 0 && Number.isSafeInteger(total(b, id) + n), 'Lô không hợp lệ');
  const l = (b.supply[id] ??= { free: 0, bound: 0 });
  l[locked ? 'bound' : 'free'] += n;
}
export function use(b: Bench, id: Material, n: number) {
  const l = lot(b, id);
  requireRule(Number.isSafeInteger(n) && n > 0 && l.bound + l.free >= n, 'Thiếu ' + stock[id]);
  const bound = Math.min(l.bound, n);
  l.bound -= bound;
  l.free -= n - bound;
  return bound > 0;
}
function make(b: Bench, i: number, n: number) {
  const spec = techniques[i],
    profession = Math.floor(i / 4);
  requireRule(spec && i !== 0 && i !== 4 && b.grades[profession] >= i % 4, 'Chưa học kỹ thuật này');
  const cost = Object.entries(spec.cost) as [Material, number][];
  for (const [k, amount] of cost)
    requireRule(total(b, k) >= amount * n, 'Thiếu ' + (amount * n - total(b, k)) + ' ' + stock[k]);
  // Allocate each output separately, so mixed lots have exactly the same binding as n single crafts.
  for (let t = 0; t < n; t++) {
    let locked = false;
    for (const [k, amount] of cost) if (use(b, k, amount)) locked = true;
    add(b, spec.id, 1, locked);
  }
  b.skill[profession] += n;
  return 'Đã làm ' + n + ' ' + stock[spec.id];
}
/** One for each piece handed in. The order takes them for good. */
export const orderSkill = 3;
export const canWork = (h: Hero) => h.xp >= 1200 && h.owned.includes('link');
export function work(h: Hero, p: Site, arg: string, now: number): string {
  const j = h.journey!,
    b = j.bench!;
  requireRule(canWork(h), 'Cần 1.200 tu vi và ô kỹ năng II');
  const jobsOn = j.features.includes('jobs');
  const at = (id: 'forge' | 'dummy', r: number) => p.area === 'shore' && distance(p, places[id]) <= r;
  const gather = /^gather:(\d)$/.exec(arg);
  if (jobsOn && gather) {
    const i = +gather[1],
      d = deposits[i];
    requireRule(d.area !== p.area || wayTo(p, d.id), 'Đường chưa thông · Hãy xem lại bản đồ');
    requireRule(nodesAt(p) === i, 'Đến gần điểm thu hoạch');
    const rest = restLeft(b, i, now);
    requireRule(!rest, 'Chưa đến lượt thu tiếp · ' + rest);
    const mat = d.job ? 'ore' : 'reed';
    b.due[i] = now + nodeTime;
    b.skill[d.job]++;
    if (reserveHarvest(h, i)) return stock[mat] + ' · Đã dành cho đơn thợ ' + j.wallet!.job!.nodes.length + '/3';
    add(b, mat, 1, false);
    return '+1 ' + stock[mat] + ' · ' + jobs[d.job] + ' +1 công';
  }
  const pin = /^pin:([0-2]|off)$/.exec(arg);
  if (jobsOn && pin) {
    b.pin = pin[1] === 'off' ? undefined : +pin[1];
    return b.pin === undefined ? 'Đã bỏ ghim nghề' : 'Đã ghim ' + jobs[b.pin];
  }
  const mark = /^pattern:([012])$/.exec(arg);
  if (mark) {
    const k = +mark[1] as 0 | 1 | 2;
    requireRule(!k || knownPatterns(h).includes(k), 'Chưa có khuôn này');
    requireRule((b.pattern ?? 0) !== k, k ? 'Đang dùng khuôn này' : 'Chưa dùng khuôn nào');
    b.pattern = k;
    return k ? 'Đã khắc ' + patterns[k - 1] + ' lên vũ khí' : 'Đã gỡ khuôn khỏi vũ khí';
  }
  const decor = /^decor:(seat|chime|frame|mold):([01])$/.exec(arg);
  const piece = decor?.[1] as Decor,
    shown = decor?.[2] === '1' ? 1 : 0;
  if (jobsOn && decor && b.decor?.[piece] !== undefined) {
    requireRule(b.decor[piece] !== shown, shown ? 'Món này đang bày' : 'Món này đã cất');
    b.decor[piece] = shown;
    return stock[piece] + (shown ? ' · Đã bày lại' : ' · Đã cất đi');
  }
  requireRule(at('forge', 12), 'Trở lại lò rèn ở Bến Đèn');
  if (jobsOn && decor) {
    requireRule(shown, 'Chưa bày món này');
    const bound = use(b, piece, 1);
    (b.decor ??= {})[piece] = 1;
    return 'Đã bày ' + stock[piece] + ' · −1 món' + (bound ? ' khóa' : '');
  }
  if (arg === 'mould') {
    requireRule(knownPatterns(h).length, 'Hoàn tất chương V trước');
    requireRule(!b.both, 'Đã học cả hai khuôn');
    requireRule(h.ash >= patternPrice, 'Thiếu ' + (patternPrice - h.ash) + ' tro');
    const next = patterns[2 - knownPatterns(h)[0]];
    h.ash -= patternPrice;
    b.both = true;
    return 'Đã học ' + next + ' · −' + patternPrice + ' tro';
  }
  if (arg === 'lesson:blank') {
    requireRule(!b.learned && b.items.some((x) => x.level >= 2), 'Cần món +2');
    b.learned = true;
    return 'Đã học khắc · Có thể để trống';
  }
  const buy = /^buy:(ore|reed|blank):(1|5|10)$/.exec(arg);
  if (buy) {
    const k = buy[1] as Material,
      n = +buy[2],
      price = n * (k === 'blank' ? 15 : 5);
    requireRule(h.ash >= price, 'Thiếu ' + (price - h.ash) + ' tro');
    h.ash -= price;
    add(b, k, n, true);
    return n + ' ' + stock[k] + ' khóa · −' + price + ' tro';
  }
  const batch = /^make:(\d|1[01]):(1|5|10)$/.exec(arg);
  if (jobsOn && batch) return make(b, +batch[1], +batch[2]);
  const practice = /^learn:([0-2]):([1-3])$/.exec(arg);
  if (jobsOn && practice) {
    const k = +practice[1],
      grade = +practice[2];
    requireRule(grade === b.grades[k] + 1 && b.skill[k] >= jobGrades[grade], 'Chưa đủ công nghề');
    const proof = techniques[k * 4 + grade - 1].id;
    use(b, proof, 1);
    b.grades[k] = grade;
    return jobs[k] + ' · Đã học ' + stock[techniques[k * 4 + grade].id];
  }
  const order = /^order:([0-2]):(\d+)$/.exec(arg);
  if (jobsOn && order) {
    const job = +order[1];
    requireRule(b.orders[job] === +order[2], 'Đã giao đơn này');
    use(b, techniques[job * 4].id, 3);
    b.orders[job]++;
    b.skill[job] += orderSkill;
    return jobs[job] + ' · Đơn luyện thứ ' + b.orders[job] + ' · +' + orderSkill + ' công';
  }
  if (arg === 'exchange') {
    requireRule(b.items.some((i) => i.level === 9) && b.issued - b.spent >= 10, 'Cần món +9 và 10 tinh thạch');
    b.spent += 10;
    add(b, 'blank', 1, true);
    return 'Đổi 10 tinh thạch lấy 1 phôi khóa';
  }
  const take = /^take:(\w+)$/.exec(arg);
  if (take) {
    const idx = b.waiting.findIndex((i) => i.id === take[1]);
    requireRule(idx >= 0 && b.items.length < capacity, 'Cần chỗ trống trong kho');
    b.items.push(b.waiting.splice(idx, 1)[0]);
    return 'Đã nhận món gửi chờ';
  }
  const command = /^(raise|protect|equip|copy|melt|line|switch):([a-z0-9]+):(\d+)(?::([01]))?(?::(plain|wide|light))?$/.exec(
    arg,
  );
  requireRule(command, 'Yêu cầu rèn không hợp lệ');
  const [, op, id, rev, option, tone] = command;
  const bound = boundReason(h, id);
  requireRule(!bound, bound);
  const it = b.items.find((x) => x.id === id);
  requireRule(it && it.revision === +rev, 'Món đã đổi, hãy xem lại');
  const slot = slotOf(it.model),
    idx = b.refs[h.active],
    model = gearNames[it.model],
    pos = Number(option);
  if (op === 'raise') {
    const quote = upgrade(h, it);
    requireRule(quote.missing.length === 0, quote.missing.join(' · '));
    use(b, 'blank', quote.blanks);
    h.ash -= quote.ash;
    b.spent += quote.crystals;
    it.level++;
    if (it.level === 6) it.lines.push('plain');
  } else if (op === 'copy') {
    requireRule(h.ash >= 90 && total(b, 'blank') >= 3, 'Cần 90 tro và 3 phôi');
    requireRule(b.waiting.length < capacity, 'Ngăn chờ đã đầy');
    use(b, 'blank', 3);
    h.ash -= 90;
    const dest = b.items.length >= capacity ? b.waiting : b.items;
    dest.push(item('r' + b.next++, it.model));
    return model + (dest === b.items ? ' · Đã rèn bản mới' : ' · Đã gửi ngăn chờ');
  } else if (op === 'melt') {
    requireRule(!it.guarded && !usedBy(b, id).length && id !== it.model, 'Không tháo được món gốc, đang đeo hoặc đã bảo vệ');
    const saved = shelvedBy(h, id);
    requireRule(
      !saved.length,
      p.areaPreview
        ? 'Món đang dùng trong bộ đã lưu của ' + saved.map((c) => craftsmen[c].name).join(', ')
        : 'Lớp khác còn đeo món này',
    );
    b.items.splice(b.items.indexOf(it), 1);
    if (b.past) b.past = b.past.map((set) => set.filter((r) => r.id !== id));
    add(b, 'blank', 1, true);
    return 'Tháo ' + model + ' · +1 phôi khóa';
  } else if (op === 'protect') it.guarded = !it.guarded;
  else if (op === 'equip') {
    const preset: Preset = h.presets[h.active];
    if (it.model === 'mist' || it.model === 'sun') preset.weapon = it.model;
    else preset.charm = it.model;
    putAway(b, h.active, slot);
    idx[slot] = { id, line: b.past?.[h.active]?.find((r) => r.id === id)?.line ?? 0 };
  } else if (op === 'switch') {
    requireRule(idx[slot]?.id === id && it.lines[pos] !== undefined, 'Chưa mở nét này trong bộ hiện tại');
    idx[slot]!.line = pos;
  } else {
    requireRule(
      it.level >= 3 && it.lines[pos] !== undefined && tone && it.lines[pos] !== tone,
      'Nét khắc chưa mở hoặc không đổi',
    );
    requireRule(tone === 'plain' || tone === lineOf(slot), 'Sai loại đặc tính');
    const price = linePrice(b, it, pos, tone as Line);
    requireRule(price !== 'ash' || h.ash >= 30, 'Cần một bản khắc hoặc 30 tro');
    if (price === 'paper') use(b, 'inscription', 1);
    if (price === 'ash') h.ash -= 30;
    if (!it.carved?.includes(pos)) (it.carved ??= []).push(pos);
    it.lines[pos] = tone as Line;
  }
  it.revision++;
  return (
    model +
    ' +' +
    it.level +
    ' · ' +
    (
      {
        raise: quality(it.level),
        protect: it.guarded ? 'Đã bảo vệ' : 'Bỏ bảo vệ',
        equip: 'Đã đeo',
        line: 'Đã khắc',
        switch: 'Đã chọn nét',
      } as Record<string, string>
    )[op]
  );
}
