import type english from '../en/seasons';
import { areaLike } from '../phrase';

export default areaLike<typeof english>()({
  span: 'Mùa',
  numbered: 'Mùa {n}',
  earlier: 'Mùa trước đó',
  later: 'Mùa sau đó',

  at: '{time} ngày {date}',
  days: { other: 'Còn {n} ngày, đến {when}.' },
  hours: { other: 'Còn {n} giờ, đến {when}.' },
  minutes: { other: 'Còn {n} phút, đến {when}.' },
  ended: 'Đã kết thúc lúc {when}.',
  next: '{season} bắt đầu lúc {when}.',
  unplanned: 'Chưa có ngày bắt đầu mùa sau.',
  unheard: 'Bảng xếp hạng chưa hỏi lại được lịch này từ {when}.',

  nobody: 'Mùa này chưa có ai. Lượt đầu tiên sẽ đứng đầu.',
  nobodyThen: 'Mùa đó không có ai.',
  noneYet: 'Chưa có mùa nào bắt đầu.',
  guest: 'Lượt của bạn vẫn được tính ở đây. Muốn nhận danh hiệu cuối mùa thì cần đăng nhập.',

  floor: '{season}: tầng {floor}',
  noFloor: '{season}: chưa có lượt nào',
  holds: 'Mùa này bạn đang đạt {title}.',
  ahead: { other: 'Còn {n} tầng nữa là {title}.' },
  honours: 'Danh hiệu các mùa trước',
  of: '{title}, {season}',
  wear: 'Hiện cạnh tên',

  watch1: 'Canh Một',
  watch2: 'Canh Hai',
  watch3: 'Canh Ba',
  watch4: 'Canh Tư',
  watch5: 'Canh Năm',
});
