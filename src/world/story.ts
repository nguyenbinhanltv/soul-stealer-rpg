import type { Area, Hero, Reward } from './build';
import type { FieldEvent, Site } from './journey';
import { distance, marks } from './shore';
import { requireRule } from './rules';

export type Story = {
  choices: number[];
  side: number[];
  oath?: 'boat' | 'bell' | 'later';
  trees: number;
  reeds: number;
  guards: number;
  places: string[];
  crossings: number;
  marks: number;
  answered: number[];
  pinned: string;
  hunting: number;
  records: [number, number, number, number];
  lamp: number;
};
export const newStory = (): Story => ({
  choices: [],
  side: [],
  trees: 0,
  reeds: 0,
  guards: 0,
  places: [],
  crossings: 0,
  marks: 0,
  answered: [],
  pinned: '',
  hunting: 0,
  records: [0, 0, 0, 0],
  lamp: 0,
});
export type PointOfInterest = { area: Area; id: string; text: string };
export const shore = (id: string, text: string): PointOfInterest => ({ area: 'shore', id, text });
const lake = (id: string, text: string): PointOfInterest => ({ area: 'lake', id, text });
export const journal = [
  {
    title: 'I · Bấc đèn không tắt',
    visitor: 'Bà Tầm',
    stop: shore('dock', 'Đưa bấc cho bà Tầm'),
    line: 'Trận mưa sắp tới. Bến vắng lửa, lò cũng chờ một bấc khô. Con muốn giữ ánh sáng cho ai?',
    choices: ['Để đèn cho bến', 'Trao thợ Lâm'],
    echoes: ['Người qua cầu có ánh đèn dẫn về.', 'Trên chiếc đèn đò có một quai sắt mới.'],
    side: shore('camp1', 'Nhặt mẩu than cũ'),
    extra: 'Vệt than trên đá cho thấy lửa từng cháy tới mép sông.',
  },
  {
    title: 'II · Người gác cầu',
    visitor: 'Thợ Lâm',
    stop: shore('forge', 'Gặp thợ Lâm'),
    line: 'Một vết nện in hằn trên trụ cầu. Nếu con là người gác, con sẽ dạy khách qua sông điều gì?',
    choices: ['Vững chân đỡ đòn', 'Nương thế lướt qua'],
    echoes: ['Trên trụ cầu có khắc một vòng tròn.', 'Vạch phấn bên thành cầu dẫn qua chỗ hẹp.'],
    side: shore('dummy', 'Nhặt vỏ kiếm gỗ'),
    extra: 'Bên trong còn tên những người đã dạy lẫn nhau.',
  },
  {
    title: 'III · Bờ gọi đò',
    visitor: 'Cô Vân',
    stop: shore('ferry', 'Tìm cô Vân bên thuyền'),
    line: 'Đường xa cần bạn đường. Ta buộc dây cương ở đây, con muốn mang theo vật gì từ bến?',
    choices: ['Chiếc lục lạc', 'Mảnh vải đỏ'],
    echoes: ['Tiếng lục lạc theo vó ngựa.', 'Mảnh khăn của cô Vân bay trên yên.'],
    side: shore('camp7', 'Tìm sợi dây bị đứt'),
    extra: 'Dây thuyền đã được nối trước khi nước lớn.',
  },
  {
    title: 'IV · Chuông dưới băng',
    visitor: 'Người giữ miếu',
    stop: lake('shrine', 'Gặp người giữ miếu'),
    line: 'Con thú theo con tới dấu chân cuối rồi đứng lại. Cho nó ở lại núi, hay đưa nó về cùng đò?',
    choices: ['Về cùng bến', 'Ở trên miếu'],
    echoes: ['Đốm lửa nhỏ theo bước con về.', 'Giữa tuyết có thêm một dấu chân.'],
    side: lake('dock', 'Hỏi tin người lái đò'),
    extra: 'Mạn thuyền được bọc thêm một lớp vỏ tre.',
  },
  {
    title: 'V · Lời thề của đá',
    visitor: 'Người tạc tượng',
    stop: shore('boss', 'Tìm người tạc tượng ở bờ tây'),
    line: 'Dưới chân tượng có hai món đồ còn nóng. Chọn một kỷ vật để giữ chuyện của người coi lò.',
    choices: ['Giữ khuôn đúc', 'Giữ búa đá'],
    echoes: ['Nét chữ mờ trên khuôn đã đọc được.', 'Tiếng búa cũ còn vọng lại bên lò.'],
    side: shore('grove', 'Tìm vết nứt bên rừng'),
    extra: 'Đường nứt dừng ngay dưới rễ tre.',
  },
  {
    title: 'VI · Đèn trở về',
    visitor: 'Bà Tầm',
    stop: shore('dock', 'Trở lại gặp bà Tầm'),
    line: 'Một tiếng gọi từ đò, một tiếng chuông sắp tắt. Nếu chỉ kịp quay lại một nơi, con chọn nơi nào?',
    choices: ['Cứu thuyền', 'Giữ chuông'],
    echoes: ['Ngọn đèn đã cập bến an toàn.', 'Chuông báo bình an ngân tới tận bờ.'],
    side: shore('forge', 'Sửa đèn còn thiếu ở lò'),
    extra: 'Cả hai bờ đều sáng đèn.',
  },
];
export const repeat = [
  ['Trúc cháy', 'Bà Tầm', 'Khắc trúc'],
  ['Bình tâm', 'Thợ Lâm', 'Nét tĩnh'],
  ['Qua mùa', 'Người giữ miếu', 'Hoa tuyết'],
  ['Thử kiếm', 'Thợ Lâm', 'Vết kiếm'],
];
export const meet = (target: PointOfInterest, point: Site) =>
  point.area === target.area && distance(point, marks(point.area)[target.id]) <= (target.id === 'dummy' ? 3 : 6);

export function storyGoal(h: Hero): PointOfInterest | undefined {
  const s = h.journey!.story;
  const has = (q: string) => h.quests.includes(q);
  const n = s.choices.length;
  const part = journal[n];
  if (!part) return;
  if (n === 0 && !has('bamboo')) {
    if (!has('shrine')) return shore('shrine', 'Thắp bia hồi sinh');
    if (!s.trees) return shore('camp5', 'Bãi trúc 6 · Hạ tre trúng quái');
    if (s.reeds < 3) return shore('camp5', 'Nhặt bấc · ' + s.reeds + '/3 đốt');
  }
  if (n === 1) {
    if (!h.rootKnown) return h.xp < 40 ? shore('camp0', 'Tích 40 tu vi') : shore('forge', 'Chọn gốc kiếm');
    if (!h.owned.includes('link'))
      return h.xp < 180 || h.ash < 36 ? shore('camp0', 'Tích 180 tu vi và 36 tro') : shore('forge', 'Mở ô kỹ năng II');
    if (!has('bridge')) return shore('bridge', 'Hạ cầu trúc');
    if (!has('bamboo')) return shore('grove', 'Lấy đèn trúc');
  }
  if (n === 2) {
    if (!has('gate')) return shore('gate', 'Phá cổng hoặc giữ hai bãi chuông');
    if (!has('ferry')) return shore('ferry', 'Cắt đèn thuyền');
  }
  if (n === 3) {
    if (!has('lake')) return lake('shrine', 'Qua hồ · Gióng chuông');
    if (!s.oath) return lake('shrine', 'Gặp người giữ miếu · Hẹn ngày về');
  }
  if (n === 4) {
    if (!has('warden')) return shore('boss', 'Gọi Thạch Vệ');
    if (!has('kiln')) return shore('forge', 'Vượt Lò chìm');
  }
  if (n === 5 && !has('palace')) return shore('dock', 'Qua Điện Vọng Chuông');
  return part.stop;
}
export function repeatGoal(h: Hero, i: number): PointOfInterest {
  const s = h.journey!.story;
  if (i === 0)
    return s.trees < 2 || s.reeds < 3
      ? shore('camp5', 'Trúc cháy · ' + s.trees + '/2 cây · ' + s.reeds + '/3 đốt')
      : journal[0].stop;
  if (i === 1)
    return s.guards < 5 || s.places.length < 2
      ? shore(s.places[0] === 'camp0' ? 'camp1' : 'camp0', 'Đỡ chuẩn · ' + s.guards + '/5 · ' + s.places.length + '/2 bãi')
      : journal[1].stop;
  if (i === 2) return s.crossings < 1 ? lake('shrine', 'Đi qua hồ tới miếu') : journal[3].stop;
  return s.hunting < 30 ? shore('camp0', 'Dùng phi kiếm · ' + s.hunting + '/30') : journal[1].stop;
}
export function storyPin(h: Hero) {
  const s = h.journey!.story,
    key = s.pinned;
  if (key === 'story') return storyGoal(h);
  if (/^side[0-5]$/.test(key)) return journal[Number(key.slice(4))].side;
  if (/^work[0-3]$/.test(key)) return repeatGoal(h, Number(key.slice(4)));
}
export function storyLoot(h: Hero, r: Reward) {
  const s = h.journey!.story;
  if (r.kind === 'mob' && r.camp === 5) s.reeds = Math.min(3, s.reeds + 1);
  if (r.family && r.kind !== 'late' && r.kind !== 'lesson') s.hunting = Math.min(30, s.hunting + 1);
}
export function relevant(s: Story, e: FieldEvent) {
  if (e.kind === 'lure' || e.kind === 'cut') return s.trees < 2;
  if (e.kind === 'guard' && e.place) return s.guards < 5 || (s.places.length < 2 && !s.places.includes(e.place));
  return e.kind === 'light' && !s.crossings;
}
export function storyField(s: Story, e: FieldEvent) {
  if (e.kind === 'cut' || e.kind === 'lure') s.trees = Math.min(2, s.trees + 1);
  if (e.kind === 'guard' && e.place) {
    s.guards = Math.min(5, s.guards + 1);
    if (s.places.length < 2 && !s.places.includes(e.place)) s.places.push(e.place);
  }
  if (e.kind === 'light') s.crossings = 1;
}
export function ending(s: Story) {
  if (!s.choices.length) return '';
  if (s.choices.length < 6) return journal[0].echoes[s.choices[0]];
  const fulfilled =
    s.oath === 'later'
      ? 'Con đã chọn khi cần.'
      : s.oath === (s.choices[5] === 0 ? 'boat' : 'bell')
        ? 'Con đã giữ lời.'
        : 'Con đã chọn một lối khác.';
  return (
    fulfilled +
    ' ' +
    [
      'Đèn soi lối về cho con đò.',
      'Ánh đèn và tiếng chuông đáp nhau.',
      'Chiếc quai sắt vẫn nguyên sau va đập.',
      'Quai chuông cũ đã treo lại bên lò.',
    ][s.choices[0] * 2 + s.choices[5]]
  );
}
export function tale(h: Hero, p: Site, arg: string) {
  const s = h.journey!.story;
  const pin = /^pin:(story|work[0-3]|side[0-5]|off)$/.exec(arg);
  if (pin) {
    const key = pin[1];
    requireRule(!key.startsWith('side') || s.choices.length > Number(key.slice(4)), 'Chưa gặp người giao việc');
    s.pinned = key === 'off' ? '' : key;
    return s.pinned ? 'Đã ghim việc' : 'Đã bỏ ghim';
  }
  const target = storyGoal(h),
    n = s.choices.length;
  const part = journal[n];
  const vow = /^oath:(boat|bell|later)$/.exec(arg);
  if (vow) {
    requireRule(n === 3 && !s.oath && h.quests.includes('lake') && meet(part.stop, p), 'Hãy gióng chuông ở Miếu cổ');
    s.oath = vow[1] as Story['oath'];
    return 'Đã lưu lời hẹn';
  }
  const resolve = /^choose:([0-5]):([01])$/.exec(arg);
  if (resolve) {
    requireRule(n === Number(resolve[1]) && target === part.stop && meet(target, p), 'Còn việc chưa hoàn thành');
    const choice = Number(resolve[2]);
    s.choices.push(choice);
    if (n === 5) {
      if (s.pinned === 'story') s.pinned = '';
      s.lamp = s.choices[0] * 2 + choice + 1;
    }
    return part.echoes[choice];
  }
  const side = /^side:([0-5])$/.exec(arg);
  if (side) {
    const i = +side[1];
    requireRule(i < n && meet(journal[i].side, p) && !s.side.includes(i), 'Chưa thể hoàn tất việc này');
    s.side.push(i);
    if (s.pinned === 'side' + i) s.pinned = '';
    s.marks++;
    return journal[i].extra;
  }
  const work = /^work:([0-3]):(\d+)$/.exec(arg);
  requireRule(work, 'Việc không hợp lệ');
  const i = +work[1],
    turn = s.records[i];
  const npc = repeatGoal(h, i);
  requireRule(
    +work[2] === turn && [journal[0].stop, journal[1].stop, journal[3].stop, journal[1].stop][i] === npc && meet(npc, p),
    'Chưa đủ công hoặc chưa gặp người giao',
  );
  if (i === 0) {
    s.trees = 0;
    s.reeds = 0;
  }
  if (i === 1) {
    s.guards = 0;
    s.places = [];
  }
  if (i === 2) s.crossings = 0;
  if (i === 3) s.hunting = 0;
  s.records[i]++;
  s.marks++;
  return repeat[i][2] + ' · Lần ' + s.records[i];
}
