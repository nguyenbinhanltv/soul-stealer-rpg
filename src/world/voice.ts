import type { Hero } from './build';
import { callingOf, craftOf, craftsmen, FORMER_NAME, type Calling } from './callings';
import { enabled } from './journey';
import { profile, realms } from './progression';

/** The book was written for a swordsman. Whoever fights in another way reads the same lines in his own words, and these
 * are all of them. A line that has none of them is the same for everybody. Tales keep the sword they are about. */
const rows: [sword: string, fist: string, seal: string][] = [
  ['đường kiếm khép lại', 'đòn khép lại', 'đòn khép lại'],
  ['thủ lĩnh chém', 'thủ lĩnh đánh', 'thủ lĩnh đánh'],
  ['chém lõi', 'đấm lõi', 'đánh lõi'],
  ['nhát chém', 'cú đấm', 'nét phù'],
  ['nhát', 'cú', 'nét'],
  ['chém', 'đấm', 'vẽ phù'],
  ['đủ kiếm bay', 'đủ hồn', 'đủ hồn'],
  ['phóng phi kiếm', 'tung Song Kình', 'bày trận'],
  ['phóng kiếm', 'tung Song Kình', 'bày trận'],
  ['phóng phá sơn', 'dùng Băng Kình', 'bày Thạch Trận'],
  ['phóng', 'tung đòn', 'bày trận'],
  ['phi kiếm này', 'hệ này', 'hệ này'],
  ['phi kiếm', 'Song Kình', 'Bày Trận'],
  ['kiếm phổ', 'quyền phổ', 'trận phổ'],
  ['kiếm kỹ', 'quyền kỹ', 'phù kỹ'],
  ['cặp kiếm', 'cặp hệ', 'cặp hệ'],
  ['bộ kiếm', 'bộ quyền', 'bộ trận'],
  ['gốc kiếm', 'gốc quyền', 'gốc phù'],
  ['nhánh kiếm', 'nhánh quyền', 'nhánh phù'],
  ['phản kiếm', 'Phản Quyền', 'Phản Phù'],
  ['lướt kiếm', 'Lướt Quyền', 'Lướt Phù'],
  ['nhật kiếm', 'Nhật quyền', 'Nhật bút'],
  ['vũ kiếm', 'Vũ quyền', 'Vũ bút'],
  ['kiếm trúc', 'Quấn vải', 'Bút trúc'],
  ['kiếm mộc', 'tay trần', 'bút gỗ'],
  ['trả kiếm', 'trả quyền', 'trả phù'],
  ['mượn kiếm', 'mượn thế', 'mượn thế'],
  ['đón kiếm', 'đón đòn', 'đón đòn'],
  ['cất kiếm', 'thu quyền', 'thu bút'],
  ['xoay kiếm', 'xoay người', 'xoay bút'],
  ['thử kiếm', 'thử quyền', 'thử phù'],
  ['nhuộm kiếm', 'nhuộm quyền', 'nhuộm phù'],
  ['vệt kiếm', 'vệt quyền', 'vệt phù'],
  ['vân kiếm', 'vân khắc', 'vân khắc'],
  ['chặt tre', 'đánh gãy tre', 'đánh gãy tre'],
  ['vết kiếm', 'vết quyền', 'vết phù'],
  ['kiếm và quái', 'đòn đánh và quái', 'đòn đánh và quái'],
  ['kiếm nhẹ', 'tay nhẹ', 'bút nhẹ'],
  ['kiếm bất động', 'quyền bất động', 'bút bất động'],
  ['kiếm vô trần', 'quyền vô trần', 'bút vô trần'],
  ['kiếm và bùa', 'quyền và bùa', 'bút và bùa'],
  ['kiếm đã sẵn sàng', 'nắm đấm đã sẵn sàng', 'bút đã sẵn sàng'],
  ['lưỡi rộng', 'đai rộng', 'ngòi rộng'],
  ['dưỡng kiếm', 'Dưỡng Quyền', 'Dưỡng Trận'],
  ['kiếm ii', 'Kình II', 'Trận II'],
  ['kiếm i', 'Kình I', 'Trận I'],
  ['chia kiếm', 'chia đòn', 'chia trận'],
  ['hai kiếm sĩ', 'hai nhân vật', 'hai nhân vật'],
  ['hai kiếm', 'hai kình', 'hai trận'],
  ['mỗi kiếm', 'mỗi kình', 'mỗi trận'],
  ['gom kiếm', 'gom đòn', 'gom trận'],
  ['kiếm không chia', 'đòn không chia', 'trận không chia'],
  ['kiếm bị chia', 'đòn bị chia', 'trận bị chia'],
  ['kiếm bay về', 'đòn dồn về', 'trận dồn về'],
  ['kiếm dồn về', 'đòn dồn về', 'trận dồn về'],
  ['kiếm hồi', 'đòn hồi', 'trận hồi'],
  ['kiếm tự chia', 'đòn tự chia', 'trận tự chia'],
  ['thêm kiếm', 'thêm đòn', 'thêm trận'],
  ['nguyệt đao', 'Liên Kình', 'Phong Trận'],
  ['kinh lôi', 'Điểm Kình', 'Lôi Trận'],
  ['phá sơn', 'Băng Kình', 'Thạch Trận'],
  ...['', 'một ', 'hai ', 'theo ', 'từng '].map((n): [string, string, string] => [n + 'họ kiếm', n + 'hệ quyền', n + 'hệ trận']),
  ...['một họ', 'hai họ', 'theo họ', 'từng họ', 'họ này', 'họ kia', 'họ ấy', 'họ đã chọn', 'họ đang', 'họ bản mệnh'].map(
    (w): [string, string, string] => [w, w.replace('họ', 'hệ'), w.replace('họ', 'hệ')],
  ),
];
const people: [string, string] = ['kiếm sĩ', 'nhân vật'];
const swordsman = craftsmen.sword.name;
const former: [string, string] = [FORMER_NAME.toLocaleLowerCase('vi'), swordsman];
/** Luyện khí climbs the same ten steps as Võ đạo under names of its own. */
const heights = ['Cảm Khí', 'Dẫn Khí', 'Khai Khiếu', 'Tụ Nguyên', 'Ngưng Phách', 'Ngự Vật', 'Chiếu Tâm', 'Hợp Cảnh', 'Chân Nhân', 'Quy Nguyên'];
const upper = (s: string) => s[0].toLocaleUpperCase('vi') + s.slice(1);

function speaker(words: [string, string][], names: readonly string[] = []) {
  const said = new Map(words),
    called = new Map(names.map((name, i) => [realms[i][0] as string, name]));
  const any = (list: Iterable<string>, flags: string) =>
    new RegExp('(?<!\\p{L})(?:' + [...list].sort((a, b) => b.length - a.length).join('|') + ')(?!\\p{L})', flags);
  const spoken = any(said.keys(), 'giu'),
    named = names.length ? any(called.keys(), 'gu') : undefined;
  return (text: string) => {
    // A step is a name, so it is only found as it is written.
    const line = named ? text.replace(named, (found) => called.get(found)!) : text;
    return line.replace(spoken, (found) => {
      // Written like this it is the name of the class, not a word for whoever plays.
      if (found === swordsman) return found;
      const word = said.get(found.toLocaleLowerCase('vi'))!;
      return found[0] === found[0].toLocaleLowerCase('vi') ? word : upper(word);
    });
  };
}
const voices: Record<Calling, (text: string) => string> = {
  sword: speaker([people, former], heights),
  fist: speaker([...rows.map(([w, fist]): [string, string] => [w, fist]), people, former]),
  seal: speaker([...rows.map(([w, , seal]): [string, string] => [w, seal]), people, former], heights),
};
const plain = (text: string) => text;

export const voice = (calling: Calling) => voices[calling];
/** How the book speaks to this fighter. */
export const voiceOf = (h: Hero | undefined) => (h && enabled(h, 'classes') ? voices[callingOf(h)] : plain);
/** Before there is a fighter to speak to. */
export const greeting = (choice: boolean) => (choice ? speaker([people]) : plain);
const roman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
/** What others are told: the two ways name their steps apart, so only the number of a step compares. */
export function standing(h: Hero) {
  const rank = profile(h);
  return rank && enabled(h, 'classes') ? craftOf(h).name + ' · Cảnh ' + roman[rank.rank] : undefined;
}
