import type english from '../en/record';
import { areaLike } from '../phrase';

export default areaLike<typeof english>()({
  title: 'Sách ghi vạn linh hồn',
  found: '{title}, đã tìm ra {now}/{all}',
  pages: 'Các trang',
  unmet: 'Chưa gặp',
  unforged: '{blade}, chưa rèn được',
  marks: '{n} trên 3 dấu',

  heard: 'Bạn mới chỉ nghe kể về nó. Người ta nói nó xuất hiện từ tầng {floor}.',
  service: 'Tung nhát kết liễu, nó sẽ theo bạn:',
  felled: 'Đã hạ',
  undoneBy: 'Khắc bởi',
  onlyYou: 'Chỉ có bạn',
  bestDuel: 'Quyết đấu nhanh nhất',
  show: 'Xem nó ra đòn',
  hold: 'Cho đứng yên',
  duel: 'Quyết đấu',

  undoes: 'Khắc',
  forge: 'Chưa rèn được. Hai thanh bậc {from} nhập thành một thanh bậc {to}.',

  won: 'Thắng',
  swift: 'Trong {seconds} giây',
  unscathed: 'Không trúng đòn nào',
  done: ', đã đạt',
  open: ', chưa đạt',

  opened: 'Từ nay bạn có thể khởi đầu bằng {arms}. Chọn ở sảnh.',
  ahead: { other: 'Thêm {n} dấu quyết đấu nữa, bạn được khởi đầu bằng {arms}' },
});
