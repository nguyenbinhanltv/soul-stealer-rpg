import type { Area, Hero, Reward } from './build';
import type { FieldEvent, Site } from './journey';
import { distance, marks } from './shore';
import { requireRule } from './rules';
import { joined, say, type PlainCode, type Said, type Saying } from './say';

/** The order of chapters, side jobs and repeat jobs. Choices, side jobs and records are kept by their place in it, so
 * whoever moves or inserts one raises this number and rewrites what older saves hold. */
export const storyVersion = 1;
export type Story = {
  /** Missing in saves from before the first change, which all follow version 1. */
  v?: number;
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
  /** Blows read after the choice of chapter II. Missing for whoever finished that chapter before it asked for any. */
  read?: number;
};
export const newStory = (): Story => ({
  v: storyVersion,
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
/** The marks of a job open its fourteen carvings at these counts, never more than five visits apart. Read from `records`
 * alone, so an old save already has the ones it earned and a carving can never be given twice. New ones go before the
 * last and may only lower a count, or somebody would lose a line. */
export const carveAt = [1, 3, 6, 10, 14, 18, 22, 26, 30, 35, 40, 45, 50, 55];
export const carvings = [
  [
    ['Mắt tre', 'Bà Tầm khắc mắt tre này năm bến mới có một con đò.'],
    ['Bấc khô', 'Năm nước lớn, cả bến chia nhau một cuộn bấc khô.'],
    ['Mái chèo', 'Người lái đò cũ để lại mái chèo và một câu hò dở.'],
    ['Con nước', 'Bà đọc con nước bằng vết bùn trên cọc tre.'],
    ['Đôi sáo', 'Hai đứa trẻ thổi sáo gọi đò mỗi chiều.'],
    ['Bếp lửa', 'Đêm đông, khách lỡ đò ngủ quanh bếp nhà bà.'],
    ['Gánh muối', 'Gánh muối đầu tiên qua cầu trúc là của mẹ bà.'],
    ['Đèn đò', 'Chiếc đèn này từng tắt ba đêm, rồi không tắt nữa.'],
    ['Rặng trúc', 'Cháy một rặng, mùa sau măng mọc dày gấp đôi.'],
    ['Sợi lạt', 'Một sợi lạt chẻ đúng thớ buộc được cả con thuyền.'],
    ['Ấm chè', 'Ấm chè ở bến chưa đêm nào để nguội hẳn.'],
    ['Nón cũ', 'Chiếc nón treo cửa là của người chưa kịp quay lại.'],
    ['Bậc đá', 'Bậc đá thứ ba mòn nhất, vì ai cũng ngồi đó đợi đò.'],
    ['Lối về', 'Bà nói ai từng thắp đèn ở bến đều biết lối về.'],
  ],
  [
    ['Thế đứng', 'Người dạy thợ Lâm bắt đứng yên trọn một mùa mưa.'],
    ['Nhịp bễ', 'Thợ Lâm đếm nhịp thở theo tiếng bễ lò.'],
    ['Vòng tròn', 'Vòng tròn trên trụ cầu là chỗ người gác từng đứng.'],
    ['Vết nện', 'Cú nện ấy đỡ được, thanh kiếm thì không.'],
    ['Nước tôi', 'Thép nóng vào nước phải lặng tay, như lúc đỡ đòn.'],
    ['Tay áo sờn', 'Tay áo sờn vì đỡ, không phải vì chém.'],
    ['Người gác', 'Có người gác cầu cả đời chưa rút kiếm trước.'],
    ['Đe nguội', 'Ngày lò nghỉ, thợ Lâm vẫn gõ đe để giữ nhịp.'],
    ['Bóng cầu', 'Lúc đỡ, hãy nhìn vai người, đừng nhìn kiếm.'],
    ['Bàn chân', 'Nhìn vết chân trên cát là biết ai đã hoảng.'],
    ['Than hồng', 'Than hồng lâu là than biết chờ gió.'],
    ['Cán búa', 'Cán búa nhẵn đúng chỗ bàn tay thôi gồng.'],
    ['Nhịp mưa', 'Mưa trên mái lò, thợ Lâm nghe ra bốn nhịp đỡ.'],
    ['Nét trống', 'Nét cuối để trống. Thợ Lâm bảo đó là phần của con.'],
  ],
  [
    ['Bông đầu mùa', 'Người giữ miếu ghi ngày tuyết đầu lên cột gỗ.'],
    ['Khe băng', 'Mỗi mùa đông khe băng mở một chỗ khác.'],
    ['Dấu chân', 'Có dấu chân tới miếu mà không có dấu chân về.'],
    ['Cầu đá', 'Khách qua hồ mỗi người góp một viên đá.'],
    ['Đèn sương', 'Sương dày, khách theo đèn chứ không theo đường.'],
    ['Ba hồi', 'Chuông miếu ngân ba hồi khi có người lỡ bước.'],
    ['Áo tơi', 'Chiếc áo tơi ở cửa dành cho người tới sau.'],
    ['Lông cú', 'Cú trắng về đậu mái miếu vào đêm lặng gió.'],
    ['Mặt hồ', 'Mùa hạ nhìn xuống hồ còn thấy vệt đèn mùa đông.'],
    ['Vỏ ốc', 'Vỏ ốc trên bậc miếu kể rằng hồ từng dâng tới đây.'],
    ['Dây chuông', 'Dây chuông đứt hai lần, lần nào cũng có người nối.'],
    ['Vết sào', 'Vết sào trên đá cho biết mùa cạn năm nào.'],
    ['Lửa canh', 'Người giữ miếu thức thêm một canh khi hồ nổi gió.'],
    ['Tròn năm', 'Đi đủ bốn mùa mới biết hồ không rộng.'],
  ],
  [
    ['Nét lệch', 'Nét đầu tiên luôn lệch. Thợ Lâm giữ lại để nhớ.'],
    ['Đường về', 'Kiếm bay đi ai cũng nhìn. Hãy nhìn đường về.'],
    ['Chuôi gỗ', 'Chuôi này đã thay ba lần, lưỡi thì chưa.'],
    ['Vết mẻ', 'Vết mẻ do chém đá. Thợ Lâm không mài đi.'],
    ['Gió lò', 'Gió lò đổi hướng, kiếm rời tay cũng đổi theo.'],
    ['Cọc gỗ', 'Sau lò đã gãy mười hai cây cọc gỗ.'],
    ['Đáy đe', 'Dưới đáy đe khắc tên từng người học kiếm.'],
    ['Kiếm gãy', 'Thanh kiếm gãy trên vách từng qua cầu trước con.'],
    ['Không tiếng', 'Nhát hay nhất là nhát không ai nghe thấy.'],
    ['Vỏ gỗ', 'Vỏ kiếm gỗ nứt vì tra vội, không phải vì cũ.'],
    ['Sợi gân', 'Thép tốt có một đường gân, kiếm bay thẳng nhờ nó.'],
    ['Bóng lửa', 'Nhìn bóng lửa trên lưỡi là biết kiếm đã chín.'],
    ['Tay trái', 'Về già, thợ Lâm tập lại từ đầu bằng tay trái.'],
    ['Cất búa', 'Thợ Lâm cất búa, bảo từ nay con tự khắc lấy.'],
  ],
];
export const carved = (s: Story, i: number) => carveAt.filter((n) => s.records[i] >= n).length;
export function nextCarving(s: Story, i: number) {
  const n = carved(s, i);
  if (n < carveAt.length) return { n, name: carvings[i][n][0], left: carveAt[n] - s.records[i] };
}
/** The job a visit brings closest to something new. The least practised one goes first among equals. */
export function nextWork(h: Hero) {
  const s = h.journey!.story;
  return repeat
    .map((_, i) => ({ i, left: nextCarving(s, i)?.left ?? Infinity }))
    .filter((w) => w.left < Infinity && (w.i !== 2 || h.quests.includes('lake')))
    .sort((a, b) => a.left - b.left || s.records[a.i] - s.records[b.i])[0]?.i;
}
const repeatStop = [0, 1, 3, 1];
/** Everything the job asked for is done and only the visit is left. */
export const workReady = (h: Hero, i: number) => repeatGoal(h, i) === journal[repeatStop[i]].stop;
export const meet = (target: PointOfInterest, point: Site) =>
  point.area === target.area && distance(point, marks(point.area)[target.id]) <= (target.id === 'dummy' ? 3 : 6);

const blows = 2;
/** The bridge keeper has chosen what to teach and still has to show it. Nothing on the road waits for this. */
export const reading = (s: Story) => s.choices.length === 2 && (s.read ?? blows) < blows;
/** The chapter in hand. The second one is over only once its two blows have been read. */
export const chapterOf = (s: Story) => (reading(s) ? 1 : s.choices.length);
export function storyGoal(h: Hero): PointOfInterest | undefined {
  const s = h.journey!.story;
  const has = (q: string) => h.quests.includes(q);
  const n = s.choices.length;
  if (reading(s)) return shore('camp0', 'Đỡ chuẩn hoặc né đúng · ' + s.read + '/' + blows);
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
// A guard at the dummy is told apart from one in a fight, but it reads the same warning.
const parries: FieldEvent['kind'][] = ['guard', 'dodge', 'temper'];
export function relevant(s: Story, e: FieldEvent) {
  if (reading(s) && parries.includes(e.kind)) return true;
  if (e.kind === 'lure' || e.kind === 'cut') return s.trees < 2;
  if (e.kind === 'guard' && e.place) return s.guards < 5 || (s.places.length < 2 && !s.places.includes(e.place));
  return e.kind === 'light' && !s.crossings;
}
/** Returns what to say about it, when that is not plain from the job. */
export function storyField(s: Story, e: FieldEvent): Saying | undefined {
  if (e.kind === 'cut' || e.kind === 'lure') s.trees = Math.min(2, s.trees + 1);
  if (e.kind === 'guard' && e.place) {
    s.guards = Math.min(5, s.guards + 1);
    if (s.places.length < 2 && !s.places.includes(e.place)) s.places.push(e.place);
  }
  if (e.kind === 'light') s.crossings = 1;
  if (!reading(s) || !parries.includes(e.kind)) return;
  s.read!++;
  return reading(s) ? say('receipts.blowRead', { n: s.read!, all: blows }) : say('receipts.blowsRead');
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
const told = (line: string) => say(`tales.${line}` as PlainCode);
export function tale(h: Hero, p: Site, arg: string): Said {
  const s = h.journey!.story;
  const pin = /^pin:(story|work[0-3]|side[0-5]|off)$/.exec(arg);
  if (pin) {
    const key = pin[1];
    requireRule(!key.startsWith('side') || s.choices.length > Number(key.slice(4)), 'Chưa gặp người giao việc');
    s.pinned = key === 'off' ? '' : key;
    return say(s.pinned ? 'receipts.jobPinned' : 'receipts.jobUnpinned');
  }
  const target = storyGoal(h),
    n = s.choices.length;
  const part = journal[n];
  const vow = /^oath:(boat|bell|later)$/.exec(arg);
  if (vow) {
    requireRule(n === 3 && !s.oath && h.quests.includes('lake') && meet(part.stop, p), 'Hãy gióng chuông ở Miếu cổ');
    s.oath = vow[1] as Story['oath'];
    return say('receipts.oathKept');
  }
  const resolve = /^choose:([0-5]):([01])$/.exec(arg);
  if (resolve) {
    requireRule(n === Number(resolve[1]) && target === part.stop && meet(target, p), 'Còn việc chưa hoàn thành');
    const choice = Number(resolve[2]);
    s.choices.push(choice);
    if (n === 1) s.read = 0;
    if (n === 5) {
      if (s.pinned === 'story') s.pinned = '';
      s.lamp = s.choices[0] * 2 + choice + 1;
    }
    return told(`echo${n}x${choice}`);
  }
  const side = /^side:([0-5])$/.exec(arg);
  if (side) {
    const i = +side[1];
    requireRule(i < n && meet(journal[i].side, p) && !s.side.includes(i), 'Chưa thể hoàn tất việc này');
    s.side.push(i);
    if (s.pinned === 'side' + i) s.pinned = '';
    s.marks++;
    return told('extra' + i);
  }
  const work = /^work:([0-3]):(\d+)$/.exec(arg);
  requireRule(work, 'Việc không hợp lệ');
  const i = +work[1],
    turn = s.records[i];
  const npc = repeatGoal(h, i);
  requireRule(
    +work[2] === turn && workReady(h, i) && meet(npc, p),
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
  const at = carveAt.indexOf(s.records[i]);
  const carving = `carving${i}x${at}`;
  return joined(
    say('receipts.workDone', { work: told('job' + i), n: s.records[i] }),
    at >= 0 && say('receipts.carvingWon', { carving: told(carving), tale: told(carving + 'Tale') }),
  );
}
