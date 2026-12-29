import type { Hero, Reward, Family } from './build';
import type { Site, FieldEvent } from './journey';
import type { Passage } from './runs';
import { distance, places } from './shore';
import { requireRule } from './rules';
import { numbered, say, takes, type Saying } from './say';
import { tier } from './arts';

export const bells = ['Hồi trúc', 'Hồi nước', 'Hồi lửa', 'Hồi đá'];
export const memories = [
  ['Nét trúc', 'Một vết cắt ngang, một vết nứt dọc. Hôm nay con đã biết mượn sức rừng.'],
  ['Đèn miếu', 'Hai đường qua hồ, một bóng người mang đèn. Trên mặt băng vẫn in dấu nước.'],
  ['Tua lửa', 'Từ tro lạnh, thợ rèn nhặt được một sợi chỉ còn đỏ.'],
  ['Đá vọng', 'Nếu người ở bến cũng nghe được, tiếng chuông nào còn cô độc?'],
  ['Lời truyền', 'Người nhận kiếm lại đặt kiếm xuống. Đến lượt ai đứng bên hình nhân?'],
  ['Hoa thuyền', 'Một hạt sen được giữ qua sáu chuyến đò.'],
  ['Huyền đăng', 'Dấu của người đã trở về bến ở Quy Chân.'],
] as const;
export const endings = ['Đò đèn', 'Đèn đáp chuông', 'Đò quai sắt', 'Chuông lò cũ'];
export type RunStyle = 'story' | 'party' | 'hard' | 'hardParty';
export const modes: Record<RunStyle, string> = {
  story: 'Truyện đơn',
  party: 'Truyện tổ',
  hard: 'Hiểm đơn',
  hardParty: 'Hiểm tổ',
};
export type MemoryRecord = {
  at: number;
  period: string;
  mode: RunStyle;
  ticks: number;
  hits: number;
  set: number;
  pair: Family[];
  lamp: number;
};
export type Heritage = {
  v: 1;
  bamboo: { cut: boolean; lure: boolean; guard: boolean; first: Record<number, number>; again?: number };
  waters: { ice: boolean; bridge: boolean; study: number };
  kiln?: { id: string; gear: string };
  fire: boolean;
  stone?: Omit<MemoryRecord, 'lamp'>;
  keeps: number[];
  display?: number;
  returned?: number;
  echo?: number;
  /** Lights set afloat round the owner's dock. Seen by the owner alone, bought with ash, never sold. */
  lamps?: number;
  dim?: true;
  volumes: Record<string, Partial<Record<RunStyle, MemoryRecord>>>;
};
export const newHeritage = (): Heritage => ({
  v: 1,
  bamboo: { cut: false, lure: false, guard: false, first: {} },
  waters: { ice: false, bridge: false, study: 0 },
  fire: false,
  keeps: [],
  volumes: {},
});
export function heritage(h: Hero) {
  return h.journey?.active && h.journey.features.includes('story') ? h.journey.heritage : undefined;
}
export const lampLimit = 12,
  lampFrom = 33000;
export const lampPrice = (n: number) => 240 * (n + 1);
export const afloat = (h?: Hero) => {
  const b = h?.journey?.features.includes('home') ? heritage(h) : undefined;
  return b && !b.dim ? (b.lamps ?? 0) : 0;
};
export function scene(h?: Hero) {
  if (!h || !heritage(h)) return 0;
  return h.journey!.story.lamp;
}
/** Who got the wick of the first chapter: 0 the dock, 1 thợ Lâm. Shown there from that answer on. */
export const wick = (h?: Hero) => (h && heritage(h) ? h.journey!.story.choices[0] : undefined);
export function trophies(h: Hero) {
  const b = heritage(h);
  if (!b) return [];
  return [...b.keeps, ...(scene(h) ? [5] : []), ...(tier(h) === 10 ? [6] : [])];
}
export const display = (h?: Hero) => (h?.journey?.features.includes('home') ? heritage(h)?.display : undefined);
const keep = (b: Heritage, k: number) => {
  if (!b.keeps.includes(k)) b.keeps.push(k);
};
function award(b: Heritage) {
  const a = b.bamboo;
  if (a.cut && a.lure && a.guard && a.again !== undefined) keep(b, 0);
  if (b.waters.ice && b.waters.bridge) keep(b, 1);
  if (b.fire) keep(b, 2);
}
export function wantsEcho(h: Hero, e: FieldEvent) {
  const b = heritage(h);
  if (!b) return false;
  if (e.kind === 'light') return !b.waters[e.winter ? 'ice' : 'bridge'];
  if ((e.kind === 'cut' || e.kind === 'lure' || e.kind === 'guard') && !b.bamboo[e.kind]) return true;
  return false;
}
export function echoField(h: Hero, e: FieldEvent): Saying | undefined {
  const b = heritage(h);
  if (!b || !wantsEcho(h, e)) return;
  const before = b.keeps.length;
  if (e.kind === 'light') b.waters[e.winter ? 'ice' : 'bridge'] = true;
  if (e.kind === 'cut' || e.kind === 'lure' || e.kind === 'guard') b.bamboo[e.kind] = true;
  award(b);
  if (before !== b.keeps.length) return say('receipts.keepsakeWon', { memory: numbered('memory', b.keeps.at(-1)!) });
}
export function echoLoot(h: Hero, r: Reward) {
  const b = heritage(h);
  if (
    !b ||
    r.automatic ||
    r.kind !== 'mob' ||
    r.camp === undefined ||
    r.camp < 0 ||
    r.camp > 5 ||
    b.bamboo.again !== undefined
  )
    return;
  const a = b.bamboo;
  a.first[r.camp] ??= h.active;
  if (a.first[r.camp] !== h.active) a.again = r.camp;
  award(b);
}
export function signature(h: Hero) {
  return JSON.stringify([h.active, h.presets[h.active], h.journey?.bench?.refs[h.active], h.journey?.arts?.kits[h.active]]);
}
/** A party that does not share one ticket goes on with a new one. The first valve still belongs to this visit. */
export function carryEcho(h: Hero, from: string, to: string) {
  const b = heritage(h);
  if (b?.kiln?.id === from) b.kiln.id = to;
}
export function echoRun(h: Hero, id: string, e: Passage, now: number) {
  const b = heritage(h),
    t = e.ticket,
    work = e.proof?.[id];
  if (!b || !e.won || !e.earned.includes(id) || !work) return;
  if (t.kind === 'kiln' && work.solved) {
    if (!t.step) b.kiln = { id: t.id, gear: signature(h) };
    else if (b.kiln?.id === t.id && b.kiln.gear === signature(h)) {
      b.fire = true;
      award(b);
    }
  }
  if (t.kind === 'palace' && t.step === 2 && work.defended) {
    const mode: RunStyle = t.hard ? (t.members.length > 1 ? 'hardParty' : 'hard') : t.members.length > 1 ? 'party' : 'story';
    const period = new Date(now).toISOString().slice(0, 7);
    b.stone = {
      mode,
      period,
      at: now,
      ticks: work.ticks,
      hits: work.hits,
      set: h.active,
      pair: [...h.presets[h.active].pair],
    };
  }
}
export const routeQuiz = {
  ice: [
    ['Mặt hồ đã đóng. Cửa nào dẫn qua bờ bắc?', 'Cầu phía đông', 'Khe băng phía tây', 1],
    ['Ai có thể làm vỡ lớp băng ở khe?', 'Dụ Thạch quỷ nện sát khe', 'Đứng chờ cạnh bến', 0],
  ],
  bridge: [
    ['Băng tan. Chỗ nào có trụ đá vững?', 'Cầu phía đông', 'Khe phía tây', 0],
    ['Đã qua được dòng xiết, mang đèn đến đâu?', 'Quay về thuyền', 'Tới Miếu cổ', 1],
  ],
} as const;
export function memoryCommand(h: Hero, site: Site, arg: string, now: number): Saying {
  const b = heritage(h),
    j = h.journey;
  requireRule(b && j, 'Chưa mở Hồi tưởng');
  const near = (p: Site | typeof places.dock | typeof places.dummy, r: number) =>
    site.area === 'shore' && distance(site, p) <= r;
  if (arg.startsWith('route:')) {
    const [, kind, index, val] = /^route:(ice|bridge):([01]):([01])$/.exec(arg) ?? [];
    requireRule(
      near(places.dummy, 3) &&
        kind &&
        b.waters.ice !== b.waters.bridge &&
        kind === (b.waters.ice ? 'bridge' : 'ice') &&
        +index === b.waters.study,
      'Qua hồ một lần rồi tới hình nhân',
    );
    const k = kind as 'ice' | 'bridge';
    if (+val !== routeQuiz[k][+index][3]) return say('receipts.waterAgain');
    if (++b.waters.study < 2) return say('receipts.waterRight');
    b.waters[k] = true;
    award(b);
    return say('receipts.waterDone');
  }
  requireRule(near(places.dock, 10), 'Hãy về Bến Đèn');
  if (arg === 'light') {
    requireRule(b.stone, 'Đỡ hoặc lướt đúng nhịp Chủ chuông rồi thắng trận');
    const v = b.stone,
      volume = (b.volumes[v.period] ??= {});
    const old = volume[v.mode];
    if (!old || v.ticks < old.ticks || (v.ticks === old.ticks && v.hits < old.hits))
      volume[v.mode] = { ...v, lamp: scene(h) };
    b.returned ??= now;
    delete b.stone;
    keep(b, 3);
    return say('receipts.stoneDone');
  }
  if (arg === 'pass') {
    requireRule(
      j.features.includes('echoes') &&
        j.features.includes('home') &&
        j.features.includes('teaching') &&
        !b.echo &&
        b.keeps.length >= 4 &&
        scene(h) &&
        b.display !== undefined &&
        j.school?.best[3],
      'Hoàn tất bốn hồi, kết truyện, đặt kỷ vật và tự giải Tam thức',
    );
    keep(b, 4);
    b.echo = now;
    return say('receipts.wordsPassed');
  }
  requireRule(j.features.includes('home'), 'Chưa mở Bến nhà');
  const lamp = /^lamp:(\d{1,2})$/.exec(arg);
  if (lamp) {
    const n = b.lamps ?? 0,
      price = lampPrice(n);
    requireRule(+lamp[1] === n, 'Đã thắp đèn này');
    requireRule(h.xp >= lampFrom && n < lampLimit, n < lampLimit ? 'Cần 33.000 tu vi' : 'Đã đủ mười hai đèn');
    requireRule(h.ash >= price, 'Thiếu ' + (price - h.ash) + ' tro');
    h.ash -= price;
    b.lamps = n + 1;
    delete b.dim;
    return takes(say('receipts.lampAfloat', { n: b.lamps, ash: price }), { ash: price });
  }
  if (arg === 'lamps') {
    requireRule(b.lamps, 'Chưa thả đèn nào');
    if (b.dim) delete b.dim;
    else b.dim = true;
    return say(b.dim ? 'receipts.lampsHidden' : 'receipts.lampsShown');
  }
  if (arg === 'hide') {
    delete b.display;
    return say('receipts.keepsakeHidden');
  }
  const token = /^show:([0-6])$/.exec(arg);
  requireRule(token && trophies(h).includes(+token[1]), 'Chưa có kỷ vật này');
  b.display = +token[1];
  return say('receipts.keepsakeSet', { memory: numbered('memory', b.display) });
}
