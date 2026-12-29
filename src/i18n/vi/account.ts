import type english from '../en/account';
import { areaLike } from '../phrase';

export default areaLike<typeof english>()({
  open: 'Đăng nhập',
  bare: '{provider} · Chưa có nhân vật',
  logout: 'Đăng xuất',
  close: 'Xóa tài khoản',
  closeWarning: 'Xóa phiên đăng nhập và mã khôi phục của tài khoản này. Đăng nhập lại sẽ là tài khoản mới.',
  closed: 'Đã xóa tài khoản.',
  closeWait: { other: 'Nếu tài khoản có tiến trình Tháp Vô Hạn, cả hai sẽ bị xóa sau {n} ngày. Trước đó bạn vẫn đổi ý được.' },
  closeToo: 'Tiến trình Tháp Vô Hạn và cài đặt trên tài khoản cũng bị xóa.',
  closing: 'Tài khoản này sẽ bị xóa ngày {day}.',
  stay: 'Giữ tài khoản',
  stays: 'Đã giữ lại tài khoản.',
  lost: 'Mất tài khoản {provider}',
  lostWarning: 'Tài khoản {provider} vừa chọn sẽ thay tài khoản đã mất. Mọi thiết bị khác thoát ngay.',
  recover: 'Lấy lại tài khoản',
  recoverOld: 'Lấy lại tài khoản cũ',

  moment: '{time} ngày {day}',
  settling:
    'Tài khoản vừa được lấy lại. Từ giờ đến {until}, {ways} vẫn lấy lại được, và bạn chưa thể tạo mã mới, xóa, giao dịch, góp cho bang hay đổi việc của bang.',
  formerWay: 'tài khoản {provider} trước đó',
  codeWay: 'mã khôi phục khác',
  bothWays: 'tài khoản {provider} trước đó hoặc mã khôi phục khác',
  settled:
    'Bạn đã lấy lại tài khoản này và mọi mã khôi phục cũ đã bị hủy. Hãy tạo bộ mã mới ngay sau {until}. Từ giờ đến lúc đó bạn cũng chưa thể xóa, giao dịch, góp cho bang hay đổi việc của bang.',
  due: 'Ba ngày chờ đã hết. Tài khoản chưa có mã khôi phục nào, hãy tạo bộ mã mới.',
  movedBack: 'Tài khoản đã về lại với bạn lúc {at}, nên phiên cũ trên máy này đã kết thúc. Hãy đăng nhập lại.',
  movedFormer:
    'Lúc {at}, có người dùng mã khôi phục để chuyển tài khoản này sang một tài khoản {provider} khác. Nếu không phải bạn, hãy đăng nhập như trước hoặc nhập một mã khác, muộn nhất {until}.',
  movedCode:
    'Lúc {at}, có người dùng mã khôi phục để chuyển tài khoản này sang một tài khoản {provider} khác. Nếu không phải bạn, hãy nhập một mã khác, muộn nhất {until}. Không còn mã thì báo người vận hành số {ref}.',
  movedOperator:
    'Lúc {at}, tài khoản này đã sang tay người khác và mã khôi phục của bạn không còn dùng được. Nếu đây là tài khoản của bạn, hãy báo ngay người vận hành số {ref}, muộn nhất {until}.',
  undo: 'Lúc {at}, có người dùng mã khôi phục để chuyển tài khoản này sang một tài khoản {provider} khác. Bạn lấy lại được đến {until}. Khi bạn lấy lại, mọi thiết bị khác thoát ngay và mọi mã khôi phục cũ bị hủy.',
  gameMoved: 'Tài khoản này vừa đổi chủ nên phiên này đã kết thúc. Vào lại để xem cần làm gì.',
  recovered: 'Đã lấy lại tài khoản.',
  recoveredLeft: { other: 'Đã lấy lại tài khoản. Còn {n} mã.' },
  unanswered: 'Chưa nhận được trả lời. Nếu không còn ô nhập mã, hãy đăng nhập bằng tài khoản vừa chọn.',
  wrongDoor: 'Mã này thuộc về tài khoản. Hãy chọn Mất tài khoản {provider}.',

  make: 'Tạo mã khôi phục',
  renew: 'Tạo bộ mã mới',
  renewWarning: { other: 'Bộ cũ còn {n} mã sẽ hết hiệu lực khi bạn lưu xong bộ mới.' },
  makeWarning: 'Mã chỉ hiện một lần. Hãy có sẵn chỗ để cất.',
  later: 'Để sau',
  listTitle: 'Mã khôi phục tài khoản',
  listWhy:
    'Mất tài khoản {provider} thì nhập một mã để lấy lại. Mỗi mã dùng một lần. Cất ở nơi riêng tư, ai có mã cũng lấy được.',
  listOnce: 'Các mã này không hiện lại lần nữa. Chưa xác nhận đã lưu thì bộ này tự hủy sau một giờ.',
  copy: 'Sao chép mã',
  copied: 'Đã sao chép',
  copyByHand: 'Chưa sao chép được. Chọn các mã rồi sao chép bằng tay.',
  saved: 'Đã lưu, tiếp tục',
  kept: 'Đã lưu mã',
  unsaved: 'Chưa nhận được trả lời. Hãy bấm lại.',
  failed: 'Chưa tạo được mã. Hãy thử lại sau.',
  none: 'Chưa có mã khôi phục.',
  waiting: 'Bộ mã tạo lúc {made} chưa được xác nhận, sẽ tự hủy sau một giờ. Nếu không phải bạn tạo, hãy hủy ngay.',
  void: 'Hủy bộ mã đang chờ',
  voided: 'Đã hủy bộ mã đang chờ.',
  left: { other: 'Còn {n} mã, tạo ngày {day}.' },
  why: 'Mất tài khoản {provider} thì chỉ mã này lấy lại được nhân vật.',
  again: 'Tạo mã',
  leave: 'Có thể phải đăng nhập lại, khi đó bạn rời bến một lát.',
  eraseLater: 'Tài khoản vừa được lấy lại. Xóa được sau {until}.',

  guildWaits: 'Đã đến hạn giải tán, còn đợi tài khoản bang chủ. Việc của bang tạm khóa.',
});
