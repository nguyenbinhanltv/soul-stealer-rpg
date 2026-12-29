import type english from '../en/arena';
import { areaLike } from '../phrase';
import names from './glossary';

export default areaLike<typeof english>()({
  enter: `Vào ${names.arena}`,
  leave: `Rời ${names.arena}`,
  unlinked: `Liên kết tài khoản để vào ${names.arena}.`,
  find: 'Tìm đối thủ',
  answer: 'Xem lời mời',
  search: 'Tìm trận',
  record: 'Kết quả',

  free: { other: '{n} người đang rảnh' },
  nobody: 'Chưa có ai rảnh. Bật cờ để người vào sau gặp bạn.',
  rooms: '{on}/{limit} sàn đang đấu',
  asks: '{name} mời giao đấu',
  asksEven: '{name} mời giao đấu cân bằng',
  waits: 'Chờ {name} trả lời',
  flagged: 'Đã bật cờ, đang chờ đối thủ',
  resting: 'Đấu tiếp được sau {seconds} giây',
  barred: 'Hiện chưa thể giao đấu.',

  strength: 'Sức đấu',
  own: 'Sức thật',
  even: 'Cân bằng',
  ownText: 'Máu, lực và tốc lấy từ nhân vật của bạn. Thú, phúc và đồ dùng một lần không tính.',
  evenText: 'Cả hai dùng chỉ số chuẩn của lớp.',
  ring: `Trận diễn ra trong ${names.arena}. Đấu xong bạn trở lại đây.`,

  raise: 'Bật cờ',
  lower: 'Hạ cờ',
  challenge: 'Thách đấu',
  accept: 'Nhận lời',
  decline: 'Từ chối',
  withdraw: 'Rút lời mời',

  you: 'Bạn',
  base: 'Gốc của lớp',
  forge: 'Cường hóa',
  weapon: 'Vũ khí',
  charm: 'Bùa',
  skills: 'Kỹ năng',
  line: 'Nét khắc',
  blow: 'Đòn thường',
  heavy: 'Chiêu lớn',
  recovery: 'Thu đòn',
  seconds: '{n} giây',

  begins: 'Vào trận sau {seconds} giây',
  tally: 'Gây {mine}% · Chịu {theirs}%',
  over: 'Hết giờ, ai còn tỉ lệ máu cao hơn sẽ thắng. Ra khỏi vòng là bỏ cuộc.',
  call: 'Hủy trận',
  concede: 'Bỏ cuộc',
  concedeAsk: 'Trận này tính là thua.',
  concedeSure: 'Xác nhận bỏ cuộc',
  goOn: 'Đánh tiếp',
});
