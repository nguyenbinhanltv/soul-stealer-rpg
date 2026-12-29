import type english from '../en/pages';
import { areaLike } from '../phrase';
import names from './glossary';

export default areaLike<typeof english>()({
  settingsText: 'Phím, âm thanh, hình ảnh, màu cảnh báo',
  restartText: 'Lượt này kết thúc, lượt mới bắt đầu từ tầng đầu',
  againText: 'Gặp lại đúng đối thủ này',
  rushText: 'Từ ải đầu tiên, với phi kiếm mới',
  paintText: 'Xoay quanh khoảnh khắc này rồi lưu thành tranh',
  bookText: 'Trận quyết đấu này kết thúc',
  toLobby: 'Về sảnh',
  titleText: 'Lượt này kết thúc',
  modeText: 'Lượt này kết thúc. {line}',

  noGifts: 'Chưa có phước lành nào. Sen nở giữa hai tầng.',
  twin: 'Cùng {blessing}: {effect}',
  lords: 'Trùm theo bạn',
  fresh: 'Mỗi lượt đều bắt đầu lại. Bậc, phi kiếm và phước lành phải giành trên đường lên.',
  bestRun: 'Lượt xa nhất',
  noRun: 'Chưa có lượt nào',
  souls: 'Địch đã gặp',
  forged: 'Phi kiếm đã rèn',
  marks: 'Dấu quyết đấu',
  share: '{now}/{all}',

  blades: names.blade,
  carried: 'Phi kiếm đang có',
  merge: 'Hai thanh cùng loại, cùng bậc nhập thành một thanh bậc cao hơn.',
  noBlades: 'Chưa có thanh nào. Hồn bạn đoạt được sẽ rèn thành kiếm.',
  formationRule: 'Kiếm trận đổi ngay khi trận tiếp tục.',
  nextArms: 'Lượt sau khởi đầu bằng',

  floors: 'Tầng {from} đến {to}',
  here: 'bạn ở đây',
  behind: 'đã qua',
  clear: 'Trời quang',
  veiled: 'Chưa rõ điềm trời',
  hidden: 'Trùm chưa lộ diện',
  among: 'Có thể là: {names}',
  stranger: { other: '{n} trùm chưa từng gặp' },
  next: 'Trùm ở tầng {floor}',
  unknown: 'Chưa ai biết kẻ nào đợi ở đó. Nó hiện thân bạn mới rõ.',
  before: 'Các mùa đã qua',
  omens: 'Từ tầng {floor}, mỗi mùa có một điềm trời. Điềm hiện ra khi mùa bắt đầu.',
  duel: 'Quyết đấu không có đường lên. Chỉ có kẻ đứng trước mặt.',
  gates: 'Ải {gate}/{gates}',

  tabs: 'Các mục ghi chép',
  trial: names.daily,
  runs: 'Lượt chơi',
  feats: 'Rèn luyện',
  foes: 'Địch',
  upClose: 'Xem tận mắt',
  readOnly: 'Ở đây chỉ xem được. Muốn bắt đầu cái mới, hãy về sảnh.',
  readOwn: 'Về bảng xếp hạng',

  ends: 'Bắt đầu ở đây sẽ kết thúc lượt đang chờ.',
});
