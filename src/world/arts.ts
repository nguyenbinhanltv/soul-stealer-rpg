import type { Hero, Family, Reward } from './build';
import type { Site } from './journey';
import { callingSaid, foreign, prepareTrial, type Calling } from './callings';
import { profile } from './progression';
import { requireRule } from './rules';
import { numbered, say, thing, type PlainCode, type Said, type Saying } from './say';
import { marks, distance, places, type Point } from './shore';
export const paths = ['body', 'breath', 'ward'] as const;
export type Art = (typeof paths)[number];
export const titles = { body: 'Tá Lực', breath: 'Truy Ảnh', ward: 'Trấn Lộ', none: 'Để trống' };
export const schools = { body: 'Võ học', breath: 'Luyện khí', ward: 'Trận pháp' };
/** Each art has a switch of its own under 'arts', which is on whenever one of them is. */
export const switches = { body: 'body_art', breath: 'sword_bond', ward: 'formations' } as const;
/** Turned off, an art gives way to the base rule. What was learnt and chosen for it stays in the save. */
export function artOn(h: Hero, a: Art) {
  const on: readonly string[] = h.journey?.active ? h.journey.features : [];
  // A server from before these switches names none of them and means all three.
  return on.includes('arts') && (on.includes(switches[a]) || !Object.values(switches).some((s) => on.includes(s)));
}
export const resting = 'Môn này đang tạm nghỉ';
export const forms = {
  body: [
    'Đỡ chuẩn rồi lái nhát ba bằng hướng di chuyển trong 4 giây. Bỏ quét rộng và tự xoay.',
    'Quét cố định theo hướng lúc đỡ. Không thể lái sau đỡ.',
  ],
  breath: [
    'Né đúng rồi phóng trong 4 giây. Cả hai kiếm tìm kẻ vừa ra đòn.',
    'Kiếm I ở đích gần, kiếm II tìm kẻ ra đòn nếu có thể chia.',
  ],
  ward: [
    'Đặt dấu trước giao tranh. Trong 30 giây và 6 m quanh dấu, có hai địch thì kiếm tự chia, kiếm II tìm kẻ gần dấu.',
    'Khi đặt dấu, chọn canh đầu bắc hoặc đầu nam, cách cọc 4 m. Không đổi được khi giao tranh.',
  ],
};
export type Practice = [string, string, string, number, string];
export const drills: Record<Art, Practice[]> = {
  body: [
    [
      'Thủ thế · Cú nện sắp chạm mép vòng.',
      'Giữ chân, đỡ đúng nhịp',
      'Chém khi vòng còn rộng',
      0,
      'Chờ vòng khép rồi đỡ để mở một nhịp phản kích.',
    ],
    [
      'Xoay kiếm · Thân tre nằm bên trái.',
      'Theo mục tiêu gần',
      'Đẩy cần về phía thân tre',
      1,
      'Dùng hướng di chuyển để lái nhát ba sau đỡ.',
    ],
    [
      'Dẫn nện · Vệt đỏ đã dừng trên cọc.',
      'Rời khỏi đường tre đổ',
      'Giữ chân giữa dải nện',
      0,
      'Bước khỏi dải nện sau khi kẻ địch chốt hướng.',
    ],
  ],
  breath: [
    ['Cảm Khí · Khi nào Tĩnh Thủy mở?', 'Khi chạm lò', 'Sau một lần né đúng', 1, 'Né ngay lúc đòn tới.'],
    ['Dẫn Khí · Đòn vừa lướt qua.', 'Phóng vào kẻ ra đòn', 'Chờ hết bốn giây', 0, 'Phóng trong bốn giây sau khi né.'],
    ['Hành Khí · Một kẻ chắn lối.', 'Tách đôi', 'Gom cả hai kiếm', 1, 'Tập trung vào một đích khi chỉ có một mối nguy.'],
    [
      'Hành Khí · Hai lối đều bị chắn.',
      'Thử chia hai đích',
      'Bỏ trống lối sau',
      0,
      'Khi có đủ thông thạo, kiếm II có thể giữ lối còn lại.',
    ],
    [
      'Dưỡng Kiếm · Đổi bùa có mất bản mệnh?',
      'Có, gắn vào đồ',
      'Không, kết duyên theo họ',
      1,
      'Quyền đi theo họ kiếm. Cất họ ấy chỉ tạm ngừng hiệu lực.',
    ],
  ],
  ward: [
    ['Nét đầu · Lúc nào có thể đặt dấu?', 'Trước khi giao tranh', 'Trong lúc đỡ', 0, 'Chọn cọc lúc đường còn yên.'],
    [
      'Đèn qua trúc · Đích thứ hai đã biến mất.',
      'Chờ kiếm II sinh đích mới',
      'Gom về đích đầu',
      1,
      'Dấu không sinh thêm kiếm hay mục tiêu.',
    ],
    [
      'Giữ lối · Hai địch còn trong tầm.',
      'Đứng gần cọc, chia kiếm',
      'Lùi xa cọc hơn 6 m',
      0,
      'Chỉ giữ lối trong bán kính sáu mét.',
    ],
  ],
};
/** The same lessons done with real blows and a borrowed set. One line for each of the drills. */
export const blows: Record<Art, string[]> = {
  body: [
    'Đứng trong vòng, đỡ chuẩn một cú nện.',
    'Đỡ chuẩn, rồi lái nhát ba vào thân tre bên trái.',
    'Dụ cú nện quay lưng về cọc, rồi bước ra.',
  ],
  breath: [
    'Lướt xuyên qua đòn để mở Tĩnh Thủy.',
    'Né đúng, rồi phóng vào kẻ vừa ra đòn trong bốn giây.',
    'Một kẻ chắn lối, dồn cả hai kiếm vào nó.',
    'Hai lối bị chắn, một lượt phóng giữ cả hai.',
    'Bùa đã đổi, tìm lại họ bản mệnh rồi phóng.',
  ],
  ward: [
    'Đặt dấu khi đường còn yên, đón chúng quanh cọc.',
    'Đưa đèn qua trúc với Trấn Lộ.',
    'Đứng trong 6 m, giữ hai kẻ bằng hai lượt phóng.',
  ],
};
/** The three variants done again with real blows, on the narrow bridge. */
export const narrow: Record<Art, string> = {
  body: 'Trên cầu hẹp, chốt hướng rồi đỡ, để nhát ba cố định trúng cả hai kẻ.',
  breath: 'Trên cầu hẹp, né dọc cầu rồi phóng, giữ cả kẻ gần lẫn kẻ ra đòn.',
  ward: 'Trên cầu hẹp, chọn đầu cầu cần giữ trước khi giao tranh.',
};
export const reverse: Record<Art, Practice> = {
  body: [
    'Cầu hẹp · Không được xoay sau đỡ.',
    'Chốt hướng trước khi đỡ',
    'Xoay ở nhát ba',
    0,
    'Chọn hướng trước nhịp đỡ để cố định thế quét.',
  ],
  breath: [
    'Cầu hẹp · Giữ cả đích gần và kẻ nện.',
    'Gom về kẻ nện',
    'Chia kiếm II cho kẻ nện',
    1,
    'Đủ hai đích và đủ thông thạo mới được chia.',
  ],
  ward: [
    'Cầu hẹp · Giữ đầu đường bên kia.',
    'Chọn phía trước khi đặt',
    'Xoay dấu giữa trận',
    0,
    'Chọn đầu giữ trước khi giao tranh.',
  ],
};
export type Loadout = { art: Art | 'none'; alternate: boolean; bond?: Family };
/** One way through a whole camp, from the first blow. Older notes have no `kills` and tell of a single enemy. */
export type Study = { ticks: number; hits: number; kills?: number; art: Art | 'none'; camp: number };
/** One walk of the lantern through the bamboo, in ticks. */
export type Walk = { ticks: number; hits: number; home: boolean };
/** The two ways to help the ferryman: take the blow meant for him, or open his way before it falls. */
export type Help = 'aid' | 'lead';
/** What was shown with real blows. All but `used`, the first use on the road, comes from a scene. */
export type Shown = {
  id: string;
  attempt: string;
  art: Art | 'none';
  step?: number;
  walk?: Walk;
  used?: true;
  reverse?: true;
  ferry?: Help;
  /** The place in `roads`. */
  way?: number;
};
export type Arts = {
  lessons: Record<Art, number>;
  alternate: Art[];
  kits: Loadout[];
  vow?: Family;
  met: boolean;
  bonds: Family[];
  studies: Record<string, Study>;
  situations: Partial<Record<Art, number>>;
  mercy?: boolean;
  exercises: number[];
  /** The best walk of the lantern with each art. Missing before the first one. */
  lanterns?: Partial<Record<Loadout['art'], Walk>>;
  /** An art worn in one set to be tried on the road. It is not saved into that set yet. */
  trial?: { art: Art; set: number };
  /** The active trial keeps its old save format. Inactive callings may have one each. */
  pausedTrials?: Partial<Record<Calling, { art: Art; set: number }>>;
  /** The arts used on the road at least once. Missing for whoever learnt before that was asked for. */
  used?: Art[];
  /** The ferryman has been helped and is away with his boat until the next hunt. */
  parted?: true;
  /** He has been helped the other way as well. `mercy` keeps the first answer. */
  both?: true;
  /** The places in `roads` that were solved. The one with the lantern is read from `lanterns`. */
  ways?: number[];
};
export const newArts = (): Arts => ({
  lessons: { body: 0, breath: 0, ward: 0 },
  alternate: [],
  kits: [0, 1, 2].map(() => ({ art: 'none', alternate: false })),
  met: false,
  bonds: [],
  studies: {},
  situations: {},
  exercises: [],
  used: [],
});
type Master = { name: string; pin: string; at: string; words?: string[] };
/** Who teaches an art, and where. The dummy stays open for every art. One of `words` goes with each lesson, and the
 * last is said after them. */
export const master = (a: Art): Master =>
  a === 'ward'
    ? {
        ...{ name: 'Thợ Lâm', pin: 'forge', at: 'lò rèn' },
        words: [
          'Cọc đóng trước mưa mới đứng. Dấu cũng vậy, đặt xong rồi hẵng gọi quỷ.',
          'Dấu không đẻ thêm kiếm. Còn một kẻ thì dồn cả hai, đèn mới qua được.',
          'Sáu mét thôi. Bước xa hơn thì dấu không nghe con nữa.',
          'Dấu đứng được rồi. Con giữ lối, ta giữ lò.',
        ],
      }
    : { name: 'Thầy Giang', pin: 'dummy', at: 'hình nhân' };
export const tier = (h: Hero) => (profile(h)?.rank ?? -1) + 1;
/** The specialties this fighter can use without changing the calling. */
export const ownPaths = (h: Hero) => paths.filter((a) => !foreign(h, a));
/** Why it can be neither learnt nor worn for now: its switch is off, or it belongs to another calling. */
export function denied(h: Hero, a: Art): Saying | undefined {
  if (!artOn(h, a)) return say('refusals.artResting');
  const owner = foreign(h, a);
  return owner && say('refusals.artOfOther', { calling: callingSaid(owner) });
}
/** Those that can be learnt and worn now. */
export const openPaths = (h: Hero) => paths.filter((a) => !denied(h, a));
export const trained = (b: Arts, a: Art) => b.lessons[a] === drills[a].length;
export const validBond = (h: Hero, f: Family) => h.mastery[f] >= 240 && h.quests.includes('test-' + f);
const untaught = (a: Art) => say(a === 'ward' ? 'refusals.artLearnForge' : 'refusals.artLearnDummy');
export function reason(h: Hero, a: Art, bond?: Family): Saying | undefined {
  const b = h.journey!.arts!,
    why = denied(h, a);
  if (why) return why;
  if (tier(h) < 4) return say('refusals.artAfterDoor');
  if (!trained(b, a)) return untaught(a);
  if (a === 'breath') {
    if (!bond || !b.bonds.includes(bond) || !validBond(h, bond)) return say('refusals.artNeedsBond');
    if (!h.presets[h.active].pair.includes(bond)) return say('refusals.artBondUnworn');
  }
  if (a === 'ward' && !h.presets[h.active].pair.some((f) => h.mastery[f] >= 240)) return say('refusals.artNeedsMastery');
}
/** Used once on the road or through a whole camp, so it may be saved into a set. For the breath the hunt before the
 * bond is that road. */
export const proven = (b: Arts, a: Art) =>
  a === 'breath'
    ? !!b.bonds.length
    : !b.used ||
      b.used.includes(a) ||
      b.kits.some((k) => k.art === a) ||
      Object.values(b.studies).some((s) => s.art === a);
/** What counts as using it, told while it is being tried. */
export const errands: Partial<Record<Art, string>> = {
  body: 'Ra bãi, đỡ chuẩn một đòn rồi lái nhát ba trúng quái. Xong thì về lò để lưu.',
  ward: 'Đặt dấu ở một cọc ngoài bãi, rồi phóng một lượt chia hai quái. Xong thì về lò để lưu.',
};
/** The art that is being tried in the set in use. One of another calling waits for that calling to come back. */
export const tried = (h: Hero) => {
  const t = h.journey?.arts?.trial;
  return t?.set === h.active && !foreign(h, t.art) ? t.art : undefined;
};
export function equippedArt(h: Hero): Loadout | undefined {
  const b = h.journey?.arts;
  if (!b) return;
  const saved = b.kits[h.active],
    art = tried(h),
    k = art && saved ? { ...saved, art, alternate: false } : saved;
  if (!k || k.art === 'none' || reason(h, k.art, k.bond)) return;
  return k;
}
export function artLoot(h: Hero, r: Reward) {
  const b = h.journey?.arts;
  if (!b || r.kind === 'late' || r.kind === 'lesson') return;
  if (b.vow && r.family === b.vow && !denied(h, 'breath')) b.met = true;
  delete b.parted;
  if (!r.study || tier(h) < 5) return;
  const id = r.study.camp + '/' + r.study.art,
    best = b.studies[id];
  if (!best?.kills || r.study.ticks < best.ticks) b.studies[id] = r.study;
}
/** Why a scene cannot be entered. A lesson can be repeated, but not taken before its turn. */
export function closed(h: Hero, a: Art | 'none', step?: number): Saying | undefined {
  const b = h.journey?.arts,
    rest = say('refusals.artResting'),
    why = a === 'none' ? !paths.some((p) => artOn(h, p)) && rest : denied(h, a);
  if (!b || why) return why || rest;
  if (tier(h) < 4) return needsRealm(4);
  if (step !== undefined && (a === 'none' || step > b.lessons[a] || !drills[a][step])) return say('refusals.lessonBefore');
}
/** `rank` counts from one, like `tier`. */
export const needsRealm = (rank: number) => say('refusals.needsRealm', { realm: numbered('realm', rank) });
const later = { saved: 6, ferry: 7, reverse: 8, way: 10 };
/** Why one of the scenes of the later realms cannot be entered. */
export function barred(h: Hero, kind: keyof typeof later, a: Art | 'none' = 'none'): Saying | undefined {
  const why = closed(h, a);
  if (why) return why;
  if (tier(h) < later[kind]) return needsRealm(later[kind]);
  if (a !== 'none' && !trained(h.journey!.arts!, a)) return untaught(a);
}
/** The third chapter ends at the ferry. From then on its ferryman joins the lessons of every art. */
export const befriended = (h: Hero) => (h.journey?.story.choices.length ?? 0) > 2;
/** The help the ferryman has come back for, which is the one he did not get the first time. */
export const awaited = (b: Arts): Help | undefined =>
  b.mercy === undefined || b.parted || b.both ? undefined : b.mercy ? 'lead' : 'aid';
export function ferryman(b: Arts): Saying {
  if (b.mercy === undefined) return say('lessons.ferrymanAsks');
  if (b.both) return say('lessons.ferrymanFriend');
  if (b.parted) return say(b.mercy ? 'lessons.ferrymanParry' : 'lessons.ferrymanLead');
  return say(b.mercy ? 'lessons.ferrymanNowLead' : 'lessons.ferrymanNowParry');
}
/** A line of his with his name before it. */
export const bySaid = (line: Saying) => [thing('ferryman'), line];
/** The first answer stays. The other one is written beside it once he has come back for it. */
function helped(b: Arts, kind: Help): Saying[] {
  if (b.mercy === undefined) {
    b.mercy = kind === 'aid';
    b.parted = true;
  } else b.both = true;
  return bySaid(ferryman(b));
}
/** One old road, walked in three circumstances at Quy Chân. */
export const roads = [
  ['Một mình', 'Qua đường trúc, hạ hết kẻ chắn lối.'],
  ['Cùng đèn', 'Đưa đèn qua trúc tới nơi một lần, sở trường nào cũng được.'],
  ['Lối hẹp', 'Qua lại đường ấy mà không bước khỏi lối hẹp.'],
] as const;
export const walked = (b: Arts, way: number) =>
  !!b.ways?.includes(way) || (way === 1 && Object.values(b.lanterns ?? {}).some((w) => w.home));
const onTurn = (b: Arts, s: Shown) => s.art !== 'none' && s.step === b.lessons[s.art] && !!drills[s.art][s.step];
/** Whoever learnt an art before a use on the road was asked for keeps the right to save it. */
function learn(b: Arts, a: Art) {
  b.used ??= paths.filter((p) => trained(b, p));
  b.lessons[a]++;
  return lessonText(b, a);
}
/** Home counts before the time. Of the walks that did not get there the last one stays. */
const further = (now: Walk, old?: Walk) => (old?.home ? now.home && now.ticks < old.ticks : true);
/** Whether there is anything to write down. A lesson seen again changes nothing. */
export function wantsShown(h: Hero, s: Shown) {
  const b = h.journey?.arts,
    { art: a, walk, ferry, way } = s;
  if (!b || closed(h, a)) return false;
  return (
    onTurn(b, s) ||
    !!(walk && further(walk, b.lanterns?.[a])) ||
    !!(s.used && a !== 'none' && b.trial?.art === a && !proven(b, a)) ||
    !!(s.reverse && a !== 'none' && !b.alternate.includes(a) && !barred(h, 'reverse', a)) ||
    !!(ferry && (b.mercy === undefined || awaited(b) === ferry) && !barred(h, 'ferry')) ||
    (way !== undefined && !walked(b, way) && !barred(h, 'way'))
  );
}
export const walkText = (w: Walk) =>
  say(w.home ? 'receipts.walkHome' : 'receipts.walkDark', { seconds: (w.ticks / 60).toFixed(1), n: w.hits });
/** With the art and without it, side by side: each camp that was cleared, and the walk with the lantern. */
export function compare(b: Arts, a: Art) {
  const done = Object.values(b.studies).filter((s) => s.kills);
  const told = done.filter((s) => s.art === a || s.art === 'none').map((s) => s.camp);
  const camps = [...new Set(told)].sort((x, y) => x - y);
  return {
    camps: camps.map((camp) => ({
      camp,
      tries: ([a, 'none'] as const).map((art) => done.find((s) => s.camp === camp && s.art === art)),
    })),
    lantern: ([a, 'none'] as const).map((art) => b.lanterns?.[art]),
  };
}
export const lessonText = (b: Arts, a: Art) =>
  say('receipts.artLesson', { art: thing(a), done: b.lessons[a], all: drills[a].length });
export function applyShown(h: Hero, s: Shown): Saying[] {
  const b = h.journey!.arts!,
    a = s.art as Art,
    said: Saying[] = [];
  if (onTurn(b, s)) said.push(learn(b, a));
  if (s.walk) {
    if (further(s.walk, b.lanterns?.[s.art])) (b.lanterns ??= {})[s.art] = s.walk;
    said.push(walkText(s.walk));
  }
  if (s.used) {
    (b.used ??= []).push(a);
    said.push(say('receipts.artUsed', { art: thing(a) }));
  }
  if (s.reverse) {
    b.alternate.push(a);
    said.push(say('receipts.artVariant', { art: thing(a) }));
  }
  if (s.ferry) said.push(...helped(b, s.ferry));
  if (s.way !== undefined) {
    (b.ways ??= []).push(s.way);
    said.push(say('receipts.roadDone', { road: say(`lessons.road${s.way}` as PlainCode) }));
  }
  return said;
}
export function walkArt(h: Hero, p: Site, arg: string): Said {
  const b = h.journey!.arts!,
    k = b.kits[h.active],
    level = tier(h);
  const at = (id: 'dummy' | 'forge') => p.area === 'shore' && distance(p, places[id]) <= (id === 'forge' ? 12 : 3);
  const taught = (a: Art) => at('dummy') || (a === 'ward' && at('forge'));
  const allow = (a: Art) => {
    const why = denied(h, a);
    requireRule(!why, why ?? '');
  };
  const exercise = /^(study|reverse):(body|breath|ward):(\d):([01])$/.exec(arg);
  requireRule(level >= 4, 'Cần Nội Kình');
  if (exercise) {
    const [, kind, id, step, choice] = exercise,
      a = id as Art;
    requireRule(taught(a), 'Đến ' + master(a).at + ' để thực hành');
    allow(a);
    const advanced = kind === 'reverse';
    requireRule(b.lessons[a] === +step, 'Đã đổi bài luyện');
    if (advanced) requireRule(level >= 8 && trained(b, a) && !b.alternate.includes(a), 'Chưa mở biến thể mới');
    const drill = advanced ? reverse[a] : drills[a][+step];
    requireRule(drill, 'Đã hoàn tất bài học');
    if (drill[3] !== +choice) return say(`lessons.${a}${advanced ? 'Again' : step}` as PlainCode);
    if (!advanced) return learn(b, a);
    b.alternate.push(a);
    return say('receipts.artVariant', { art: thing(a) });
  }
  const personal = /^save:(body|breath|ward):(\d)$/.exec(arg);
  if (personal) {
    const a = personal[1] as Art,
      step = +personal[2];
    allow(a);
    requireRule(taught(a) && level >= 6 && trained(b, a) && drills[a][step], 'Cần Ngự Khí và đã học hết môn này');
    b.situations[a] = step;
    return say('receipts.artForm', { school: thing(`${a}School`) });
  }
  if (arg === 'aid' || arg === 'lead') {
    requireRule(level >= 7 && at('dummy'), 'Thử lại ở Minh Tâm');
    if (b.mercy === undefined || awaited(b) === arg) return helped(b, arg);
    requireRule(!b.parted || b.mercy === (arg === 'aid'), 'Người lái đò đang trên sông · Săn một chuyến rồi quay lại');
    return bySaid(ferryman(b));
  }
  requireRule(at('forge'), 'Chọn tại lò rèn');
  const pledge = /^(vow|bind|bond):(slash|pierce|crush)$/.exec(arg);
  if (pledge) {
    const f = pledge[2] as Family;
    allow('breath');
    requireRule(
      trained(b, 'breath') && validBond(h, f) && h.presets[h.active].pair.includes(f),
      'Cần Dưỡng Kiếm, bài cơ bản và 240 thông thạo của họ đang đeo',
    );
    if (pledge[1] === 'vow') {
      requireRule(!b.bonds.includes(f), 'Đã kết duyên');
      if (b.vow !== f) b.met = false;
      b.vow = f;
      return say('receipts.artVow');
    }
    if (pledge[1] === 'bind') {
      requireRule(b.vow === f && b.met && !b.bonds.includes(f), 'Hãy dùng họ này trong một chuyến săn');
      b.bonds.push(f);
      delete b.vow;
      b.met = false;
    }
    requireRule(b.bonds.includes(f), 'Chưa kết duyên');
    k.bond = f;
    return say('receipts.artBond', { n: h.active + 1 });
  }
  const choose = /^set:(none|body|breath|ward):([01])$/.exec(arg);
  requireRule(choose, 'Sở trường không hợp lệ');
  const a = choose[1] as Loadout['art'],
    alternate = choose[2] === '1';
  if (a !== 'none') {
    const unmet = reason(h, a, k.bond);
    requireRule(!unmet, unmet ?? '');
    if (!proven(b, a)) {
      requireRule(!alternate && tried(h) !== a, 'Dùng ' + titles[a] + ' một lần ngoài đường rồi về lưu');
      prepareTrial(h, true);
      b.trial = { art: a, set: h.active };
      return say('receipts.artTried', { art: thing(a), n: h.active + 1 });
    }
    if (alternate) requireRule(level >= 8 && b.alternate.includes(a), 'Chưa học biến thể');
  }
  if (tried(h) || b.trial?.art === a) delete b.trial;
  k.art = a;
  k.alternate = alternate && a !== 'none';
  return say('receipts.artSet', { art: thing(a), n: h.active + 1 });
}
export type Ward = Point & { until: number; post: string };
/** Metres around a mark in which it counts. */
export const wardReach = 6;
/** The view and the map both look north, so these are the far and the near end of the path on the screen. */
const wardEnds = { north: { name: 'Đầu bắc', z: -4 }, south: { name: 'Đầu nam', z: 4 } };
/** The nearby actions at a post. Only the variant leaves the post, and then the player picks the end. */
export function wardActions(h: Hero, post: string): [string, string][] {
  const kit = equippedArt(h);
  if (kit?.art !== 'ward') return [];
  if (!kit.alternate) return [['ward:' + post, 'Đặt Trấn Lộ']];
  return Object.entries(wardEnds).map(([end, { name }]) => ['ward:' + post + ':' + end, 'Trấn Lộ · ' + name]);
}
export function placeWard(h: Hero, p: Site, id: string, t: number, hz: number, end?: string): Ward {
  const kit = equippedArt(h),
    all = marks(p.area);
  requireRule(kit?.art === 'ward' && Object.hasOwn(all, id) && distance(all[id], p) <= wardReach, 'Cần Trấn Lộ và một cọc ở gần');
  const point = all[id];
  requireRule(
    end === undefined || (kit.alternate && Object.hasOwn(wardEnds, end)),
    'Cần biến thể Trấn Lộ để chọn đầu canh',
  );
  // A page from before the choice names no end and gets the one it always had.
  const side = (end ?? (point.z > 0 ? 'north' : 'south')) as keyof typeof wardEnds;
  return { x: point.x, z: point.z + (kit.alternate ? wardEnds[side].z : 0), until: t + 30 * hz, post: id };
}
export function aim<T extends Point & { id: string }>(
  targets: T[],
  split: boolean,
  k: Loadout | undefined,
  actor: Point,
  foe: string,
  ward?: Ward,
): [T, T] {
  const a = targets[0];
  if (k?.art === 'breath' && foe) {
    const enemy = targets.find((m) => m.id === foe);
    if (enemy) return [k.alternate && split ? a : enemy, enemy];
  }
  if (k?.art === 'ward' && ward && split && distance(actor, ward) <= wardReach) {
    const next = targets.slice(1).sort((x, y) => distance(x, ward) - distance(y, ward))[0];
    if (next) return [a, next];
  }
  return [a, split && targets[1] ? targets[1] : a];
}
