/** The table of the realms and where somebody stands in it. The lobby shows that too, so nothing here may need the rules
 * or their sentences. */
export const realms = [
  ['Nhập Môn', 0, 40, 180],
  ['Luyện Cốt', 480, 1200, 2880],
  ['Thông Mạch', 6000, 8000, 10000],
  ['Nội Kình', 12000, 14000, 16000],
  ['Hóa Kình', 18000, 20000, 22000],
  ['Ngự Khí', 24000, 27000, 30000],
  ['Minh Tâm', 33000, 38000, 43000],
  ['Thông Huyền', 48000, 56000, 64000],
  ['Tông Sư', 72000, 84000, 96000],
  ['Quy Chân', 108000],
] as const;
export const periods = ['Sơ kỳ', 'Trung kỳ', 'Hậu kỳ'];
export const doors = [
  { id: 'bamboo', name: 'Mượn lực', xp: realms[3][1], hints: ['Dẫn cú nện hoặc chặt tre trúng quái ở Bãi trúc 6.'] },
  {
    id: 'rhythm',
    name: 'Giữ nhịp',
    xp: realms[6][1],
    hints: ['Đỡ chuẩn hoặc né đúng rồi phóng kiếm trúng trong 4 giây.', 'Lặp lại sau một đòn khác. Có thể để chuyến sau.'],
  },
  {
    id: 'return',
    name: 'Trả kiếm',
    xp: realms[9][1],
    hints: [
      'Dẫn Thạch quỷ nện tre trúng quái rồi thoát đường tre đổ.',
      'Đỡ chuẩn hoặc né đúng rồi phóng kiếm trúng trong 4 giây.',
      'Đưa đèn qua lối băng hoặc cầu đá rồi đến Miếu cổ.',
    ],
  },
] as const;
export type Door = (typeof doors)[number]['id'];
export type Method = 'field' | 'lesson';
export type Trial = {
  steps: Method[];
  stage: number;
  wrong?: boolean;
  at?: number;
  set?: number;
  /** The landmark nearest to where the last form was done, as `area/id`. Missing in books from before it was kept. */
  place?: string;
};
export type RealmBook = {
  revision: 1;
  inherited: number;
  passed: number;
  trials: Record<Door, Trial>;
  /** Forms done in the open after the dummy had already passed them. They only mark, and never open a door. */
  field?: Partial<Record<Door, number[]>>;
};
export const xpText = (xp: number) => xp.toLocaleString('vi-VN');
export function newBook(inherited = 0): RealmBook {
  const trial = (): Trial => ({ steps: [], stage: 0 });
  return {
    revision: 1,
    inherited,
    passed: doors.filter((d) => inherited >= d.xp).length,
    trials: { bamboo: trial(), rhythm: trial(), return: trial() },
  };
}
const steps = realms.flatMap(([name, ...values], rank) => values.map((xp, phase) => ({ name, rank, xp, phase })));
export const summit = realms[9][1];
export const meritSpan = 3000;

/** The proof index caps the displayed rank. XP never becomes a spendable balance. */
export function progression(xp: number, passed: number) {
  const door = doors[passed];
  const waiting = !!door && xp >= door.xp;
  const shown = waiting ? door.xp - 1 : xp;
  const index = steps.findLastIndex((s) => s.xp <= shown);
  const s = steps[Math.max(0, index)];
  const final = s.xp === summit;
  const marks = final ? Math.floor((xp - summit) / meritSpan) : 0;
  const span = final ? meritSpan : steps[index + 1].xp - s.xp;
  const earned = waiting ? span : xp - s.xp - marks * meritSpan;
  const held = waiting ? xp - door.xp : 0;
  const period = waiting ? 'Viên mãn' : final ? marks + ' dấu' : periods[s.phase];
  return {
    ...s,
    index,
    title: s.name + ' · ' + period,
    period,
    waiting,
    door,
    held,
    final,
    marks,
    span,
    earned,
    ratio: earned / span,
    remaining: span - earned,
    meter: waiting ? 'Đủ tu vi' : xpText(earned) + ' / ' + xpText(span),
    next: final ? 'dấu ghi công' : steps[index + 1].name === s.name ? periods[s.phase + 1] : steps[index + 1].name,
  };
}
