import type { Hero, Family, Reward } from './build';
import type { Site } from './journey';
import { foreign } from './callings';
import { profile } from './progression';
import { requireRule } from './rules';
import { marks, distance, places, type Point } from './shore';
export const paths = ['body', 'breath', 'ward'] as const;
export type Art = (typeof paths)[number];
export const titles = { body: 'Tá Lực', breath: 'Truy Ảnh', ward: 'Trấn Lộ', none: 'Để trống' };
export const schools = { body: 'Võ học', breath: 'Luyện khí', ward: 'Trận pháp' };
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
});
export const tier = (h: Hero) => (profile(h)?.rank ?? -1) + 1;
/** The specialties this fighter can use without changing the calling. */
export const ownPaths = (h: Hero) => paths.filter((a) => !foreign(h, a));
export const trained = (b: Arts, a: Art) => b.lessons[a] === drills[a].length;
export const validBond = (h: Hero, f: Family) => h.mastery[f] >= 240 && h.quests.includes('test-' + f);
export function reason(h: Hero, a: Art, bond?: Family) {
  const b = h.journey!.arts!,
    owner = foreign(h, a);
  if (owner) return 'Sở trường của ' + owner;
  if (tier(h) < 4) return 'Đạt Nội Kình sau khi phá cảnh';
  if (!trained(b, a)) return 'Tập xong tại hình nhân';
  if (a === 'breath') {
    if (!bond || !b.bonds.includes(bond) || !validBond(h, bond)) return 'Kết duyên với một họ kiếm';
    if (!h.presets[h.active].pair.includes(bond)) return 'Đưa họ bản mệnh vào cặp kiếm';
  }
  if (a === 'ward' && !h.presets[h.active].pair.some((f) => h.mastery[f] >= 240))
    return 'Cần một họ trong cặp đạt 240 thông thạo';
}
export function equippedArt(h: Hero): Loadout | undefined {
  const b = h.journey?.arts;
  if (!h.journey?.active || !b || !h.journey.features.includes('arts')) return;
  const k = b.kits[h.active];
  if (!k || k.art === 'none' || reason(h, k.art, k.bond)) return;
  return k;
}
export function artLoot(h: Hero, r: Reward) {
  const b = h.journey?.arts;
  if (!b || r.kind === 'late' || r.kind === 'lesson') return;
  if (b.vow && r.family === b.vow) b.met = true;
  if (!r.study || tier(h) < 5) return;
  const id = r.study.camp + '/' + r.study.art,
    best = b.studies[id];
  if (!best?.kills || r.study.ticks < best.ticks) b.studies[id] = r.study;
}
export function walkArt(h: Hero, p: Site, arg: string): string {
  const b = h.journey!.arts!,
    k = b.kits[h.active],
    level = tier(h);
  const at = (id: 'dummy' | 'forge') => p.area === 'shore' && distance(p, places[id]) <= (id === 'forge' ? 12 : 3);
  const exercise = /^(study|reverse):(body|breath|ward):(\d):([01])$/.exec(arg);
  requireRule(level >= 4, 'Cần Nội Kình');
  if (exercise) {
    requireRule(at('dummy'), 'Đến hình nhân để thực hành');
    const [, kind, id, step, choice] = exercise,
      a = id as Art;
    const advanced = kind === 'reverse';
    requireRule(b.lessons[a] === +step, 'Đã đổi bài luyện');
    if (advanced) requireRule(level >= 8 && trained(b, a) && !b.alternate.includes(a), 'Chưa mở biến thể mới');
    const owner = foreign(h, a);
    requireRule(!owner, 'Sở trường của ' + owner);
    const drill = advanced ? reverse[a] : drills[a][+step];
    requireRule(drill, 'Đã hoàn tất bài học');
    if (drill[3] !== +choice) return drill[4];
    if (advanced) b.alternate.push(a);
    else b.lessons[a]++;
    return titles[a] + (advanced ? ' · Đã mở biến thể' : ' · ' + b.lessons[a] + '/' + drills[a].length);
  }
  const personal = /^save:(body|breath|ward):(\d)$/.exec(arg);
  if (personal) {
    const a = personal[1] as Art,
      step = +personal[2];
    requireRule(at('dummy') && level >= 6 && trained(b, a) && drills[a][step], 'Cần Ngự Khí và đã học hết môn này');
    b.situations[a] = step;
    return 'Đã lưu thế luyện · ' + schools[a];
  }
  if (arg === 'aid' || arg === 'lead') {
    requireRule(level >= 7 && at('dummy'), 'Thử lại ở Minh Tâm');
    b.mercy = arg === 'aid';
    return b.mercy ? 'Người lái đò · Đứng bên ta, nghe chuông mà đỡ.' : 'Người lái đò · Ta giữ đò, con mở lối đi.';
  }
  requireRule(at('forge'), 'Chọn tại lò rèn');
  const pledge = /^(vow|bind|bond):(slash|pierce|crush)$/.exec(arg);
  if (pledge) {
    const f = pledge[2] as Family;
    requireRule(
      trained(b, 'breath') && validBond(h, f) && h.presets[h.active].pair.includes(f),
      'Cần Dưỡng Kiếm, bài cơ bản và 240 thông thạo của họ đang đeo',
    );
    if (pledge[1] === 'vow') {
      requireRule(!b.bonds.includes(f), 'Đã kết duyên');
      if (b.vow !== f) b.met = false;
      b.vow = f;
      return 'Dùng họ này hạ địch rồi về lò';
    }
    if (pledge[1] === 'bind') {
      requireRule(b.vow === f && b.met && !b.bonds.includes(f), 'Hãy dùng họ này trong một chuyến săn');
      b.bonds.push(f);
      delete b.vow;
      b.met = false;
    }
    requireRule(b.bonds.includes(f), 'Chưa kết duyên');
    k.bond = f;
    return 'Đã chọn họ bản mệnh cho bộ ' + (h.active + 1);
  }
  const choose = /^set:(none|body|breath|ward):([01])$/.exec(arg);
  requireRule(choose, 'Sở trường không hợp lệ');
  const a = choose[1] as Loadout['art'],
    alternate = choose[2] === '1';
  if (a !== 'none') {
    const unmet = reason(h, a, k.bond);
    requireRule(!unmet, unmet ?? '');
    if (alternate) requireRule(level >= 8 && b.alternate.includes(a), 'Chưa học biến thể');
  }
  k.art = a;
  k.alternate = alternate && a !== 'none';
  return titles[a] + ' · Bộ ' + (h.active + 1);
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
