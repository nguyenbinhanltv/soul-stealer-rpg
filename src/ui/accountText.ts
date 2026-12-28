import type { Held, Session } from '../net/account';

const at = (ms: number) => {
  const d = new Date(ms);
  return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) + ' ngày ' + d.toLocaleDateString('vi-VN');
};
/** Everything the screens of an account say, in one place. */
export const accountText = {
  /** Signs in and makes the account when there is none yet. */
  open: 'Đăng nhập',
  bare: (provider: string) => provider + ' · Chưa có nhân vật',
  logout: 'Đăng xuất',
  close: 'Xóa tài khoản',
  closeWarning: 'Xóa phiên đăng nhập và mã khôi phục của tài khoản này. Đăng nhập lại sẽ là tài khoản mới.',
  closed: 'Đã xóa tài khoản.',
  stay: 'Giữ tài khoản',
  lost: (provider: string) => 'Mất tài khoản ' + provider,
  lostWarning: (provider: string) =>
    'Tài khoản ' + provider + ' vừa chọn sẽ thay tài khoản đã mất. Mọi thiết bị khác thoát ngay.',
  recover: 'Lấy lại tài khoản',
  /** For somebody who has already signed in with a new one. */
  recoverOld: 'Lấy lại tài khoản cũ',
  /** To whoever has it now. */
  settling: (provider: string, { codes, until, former }: Held) => {
    const shut = 'xóa, giao dịch, góp cho bang hay đổi việc của bang.';
    if (!codes && !former)
      return (
        'Bạn đã lấy lại tài khoản này và mọi mã khôi phục cũ đã bị hủy. Hãy tạo bộ mã mới ngay sau ' +
        at(until!) +
        '. Đến lúc đó bạn cũng chưa thể ' +
        shut
      );
    const ways = [former && 'tài khoản ' + provider + ' trước đó', codes && 'mã khôi phục khác'].filter(Boolean).join(' hoặc ');
    return 'Tài khoản vừa được lấy lại. Đến ' + at(until!) + ', ' + ways + ' vẫn lấy lại được, và bạn chưa thể tạo mã mới, ' + shut;
  },
  /** After those days, to somebody who has nothing left for the next time. */
  due: 'Ba ngày chờ đã hết. Tài khoản chưa có mã khôi phục nào, hãy tạo bộ mã mới.',
  /** To a browser that was put out. */
  moved: (provider: string, { at: when, until, former, ref }: NonNullable<Session['moved']>) =>
    former
      ? 'Lúc ' + at(when) + ', có người dùng mã khôi phục để chuyển tài khoản này sang ' + provider + ' khác. ' +
        'Nếu không phải bạn, hãy đăng nhập như trước hoặc nhập một mã khác, muộn nhất ' + at(until) + '.'
      : 'Lúc ' + at(when) + ', tài khoản này đã được trả cho chủ trước và mọi mã khôi phục đã bị hủy. ' +
        'Nếu đó là tài khoản của bạn, hãy báo người vận hành số ' + ref.toUpperCase() + ' trước ' + at(until) + '.',
  /** To somebody who signs in where the account was before. */
  undo: (provider: string, { at: when, until }: { at: number; until: number }) =>
    'Lúc ' + at(when) + ', có người dùng mã khôi phục để chuyển tài khoản này sang ' + provider + ' khác. ' +
    'Bạn lấy lại được đến ' + at(until) + '. Khi đó mọi thiết bị khác thoát ngay và mọi mã khôi phục cũ bị hủy.',
  recovered: (left?: number) => 'Đã lấy lại tài khoản.' + (left === undefined ? '' : ' Còn ' + left + ' mã.'),
  unanswered: 'Chưa nhận được trả lời. Nếu không còn ô nhập mã, hãy đăng nhập bằng tài khoản vừa chọn.',
  /** Typed where only the code of a guest works. */
  wrongDoor: (provider: string) => 'Mã này thuộc về tài khoản. Hãy chọn Mất tài khoản ' + provider + '.',
  make: 'Tạo mã khôi phục',
  renew: 'Tạo bộ mã mới',
  renewWarning: (left: number) => 'Bộ cũ còn ' + left + ' mã sẽ hết hiệu lực khi bạn lưu xong bộ mới.',
  makeWarning: 'Mã chỉ hiện một lần. Hãy có sẵn chỗ để cất.',
  later: 'Để sau',
  listTitle: 'Mã khôi phục tài khoản',
  listWhy: (provider: string) =>
    'Mất tài khoản ' + provider + ' thì nhập một mã để lấy lại. Mỗi mã dùng một lần. Cất ở nơi riêng tư, ai có mã cũng lấy được.',
  listOnce: 'Các mã này không hiện lại lần nữa. Chưa xác nhận đã lưu thì bộ này tự hủy sau một giờ.',
  copy: 'Sao chép mã',
  copied: 'Đã sao chép',
  copyByHand: 'Chưa sao chép được. Chọn các mã rồi sao chép bằng tay.',
  saved: 'Đã lưu, tiếp tục',
  kept: 'Đã lưu mã',
  unsaved: 'Chưa nhận được trả lời. Hãy bấm lại.',
  failed: 'Chưa tạo được mã. Hãy thử lại sau.',
  none: 'Chưa có mã khôi phục.',
  waiting: (made: number) =>
    'Một bộ mã tạo lúc ' + at(made) + ' chưa được xác nhận đã lưu và tự hủy sau một giờ. ' +
    'Nếu không phải bạn tạo, hoặc bạn chưa kịp chép, hãy hủy bộ đó.',
  void: 'Hủy bộ mã đang chờ',
  voided: 'Đã hủy bộ mã đang chờ.',
  left: (left: number, made: string) => 'Còn ' + left + ' mã, tạo ngày ' + made + '.',
  why: (provider: string) => 'Mất tài khoản ' + provider + ' thì chỉ mã này lấy lại được nhân vật.',
  again: 'Tạo mã',
  leave: 'Có thể phải đăng nhập lại, khi đó bạn rời bến một lát.',
  eraseLater: (until: number) => 'Tài khoản vừa được lấy lại. Xóa được sau ' + at(until) + '.',
};
