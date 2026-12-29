import type english from '../en/hub';
import { areaLike } from '../phrase';

export default areaLike<typeof english>()({
  groups: 'Nhóm trang',
  character: 'Nhân vật',
  arts: 'Phổ',
  map: 'Bản đồ',
  company: 'Đồng hành',
  records: 'Ghi chép',
  menu: 'Trình đơn',

  close: 'Đóng',
  resume: 'Tiếp tục',
  rejoin: 'Về trận',
  stopped: 'Trận đang dừng',
  state: 'Tình trạng trong trận',
  checking: 'Đang đối chiếu…',
  sending: 'Đang gửi…',
  soon: 'Trang này chưa có gì.',
});
