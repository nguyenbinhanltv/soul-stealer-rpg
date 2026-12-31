import type english from '../en/entry';
import { areaLike } from '../phrase.ts';

export default areaLike<typeof english>()({
  // The door of the world
  halfway: 'Đăng nhập chưa hoàn tất. Bạn có thể thử lại.',
  refused: 'Đăng nhập không thành công',
  later: 'Chưa thể đăng nhập. Vui lòng thử lại.',
  shut: 'Không thể vào thế giới',
  kept: 'Đã giữ lại {name}.',
  codeWaits: 'Chưa nhận được trả lời. Thử lại ngay, mã này vẫn dùng được.',
  offline: 'Không thể kết nối đến bến',
  code: 'Mã khôi phục',
  name: 'Tên nhân vật',
  invite: 'Mã mời',
  eraseRule: 'Trong {n} ngày, vào lại là giữ được. Sau đó không lấy lại được nữa.',
  apart: 'Giữ riêng hai nhân vật. Cần mã khôi phục khách để chuyển.',
  entering: 'Đang vào…',
  choose: 'Chọn lớp',
  erase: 'Xóa {name}',
  keep: 'Giữ lại {name}',
  take: 'Chọn nhân vật này',
  link: 'Xác nhận liên kết',
  make: 'Tạo và liên kết',
  restore: 'Khôi phục',
  changeRule: 'Đổi rồi thì chỉ còn mã khôi phục mới giữ lại được {name}.',
  changeAnyway: 'Vẫn đổi',
  other: 'Dùng nhân vật khác',
  stay: 'Giữ nhân vật',
  cancel: 'Hủy đăng nhập',
  switch: 'Đổi tài khoản',
  signIn: 'Đăng nhập · {provider}',
  leaving: '{name} sẽ bị xóa ngày {day}.',
  confirm: 'Xác nhận với {provider}',
  who: 'Nhân vật · {name}',
  endsOld: 'Dùng mã sẽ kết thúc phiên cũ.',
  already: 'Đã có nhân vật?',
  connecting: 'Đang kết nối…',
  reconnect: 'Kết nối lại',

  // Choosing a class
  chooseAgain: 'Chọn lại',
  chosen: 'Lớp đã chọn',
  rehearse: 'Đánh thử',
  become: 'Làm {calling}',
  notChosen: 'Chưa chọn lớp',

  // A man or a woman
  bodyFree: 'Đổi lúc nào cũng được khi không giao chiến. Chỉ đổi hình, sức mạnh giữ nguyên.',
  chooseBody: 'Chọn nam hay nữ',

  // Taking up another class
  now: 'Đang là {calling}',
  changeIn: 'Đổi lớp được sau {n} ngày.',
  changeFree: 'Đổi lớp tại bia đá. Dưới {under} tu vi đổi tự do.',
  changeEvery: 'Đổi lớp tại bia đá. Mỗi {n} ngày đổi được một lần.',
  confirmClass: 'Xác nhận · {calling}',
  changeKeeps: 'Giữ nguyên tu vi, tro và món đã rèn. Bộ chiêu và thông thạo lưu riêng cho từng lớp.',
  backFree: 'Dưới {under} tu vi đổi lại lúc nào cũng được.',
  backLater: 'Lần đổi kế sau {n} ngày.',
  firstChoice: 'Lần đầu chọn lớp không tính vào hạn {n} ngày.',
});
