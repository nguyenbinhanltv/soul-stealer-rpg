/** Everything the screens of an account say, in one place. */
export const accountText = {
  /** Signs in and makes the account when there is none yet. */
  open: 'Đăng nhập',
  bare: (provider: string) => provider + ' · Chưa có nhân vật',
  codes: 'Mã khôi phục',
  logout: 'Đăng xuất',
  close: 'Xóa tài khoản',
  closeWarning: 'Xóa phiên đăng nhập và mã khôi phục của tài khoản này. Đăng nhập lại sẽ là tài khoản mới.',
  closed: 'Đã xóa tài khoản.',
  stay: 'Giữ tài khoản',
  lost: (provider: string) => 'Mất tài khoản ' + provider,
  lostWarning: (provider: string) =>
    'Tài khoản ' + provider + ' vừa chọn sẽ thay tài khoản đã mất. Mọi thiết bị khác thoát ngay.',
  recover: 'Lấy lại tài khoản',
  recovered: (left: number) => 'Đã lấy lại tài khoản. Còn ' + left + ' mã.',
  unanswered: 'Chưa nhận được trả lời. Nếu không còn ô nhập mã, hãy đăng nhập bằng tài khoản vừa chọn.',
  /** Typed where only the code of a guest works. */
  wrongDoor: (provider: string) => 'Mã này thuộc về tài khoản. Hãy chọn Mất tài khoản ' + provider + '.',
  make: 'Tạo mã khôi phục',
  renew: 'Tạo bộ mã mới',
  renewWarning: (left: number) => 'Bộ cũ còn ' + left + ' mã sẽ hết hiệu lực.',
  makeWarning: 'Mã chỉ hiện một lần. Hãy có sẵn chỗ để cất.',
  later: 'Để sau',
  listTitle: 'Mã khôi phục tài khoản',
  listWhy: (provider: string) =>
    'Mất tài khoản ' + provider + ' thì nhập một mã để lấy lại. Mỗi mã dùng một lần. Cất ở nơi riêng tư, ai có mã cũng lấy được.',
  listOnce: 'Các mã này không hiện lại lần nữa.',
  copy: 'Sao chép mã',
  copied: 'Đã sao chép',
  copyByHand: 'Chưa sao chép được. Chọn các mã rồi sao chép bằng tay.',
  saved: 'Đã lưu, tiếp tục',
  failed: 'Chưa tạo được mã. Hãy thử lại sau.',
  none: 'Chưa có mã khôi phục.',
  left: (left: number, made: string) => 'Còn ' + left + ' mã, tạo ngày ' + made + '.',
  why: (provider: string) => 'Mất tài khoản ' + provider + ' thì chỉ mã này lấy lại được nhân vật.',
  again: 'Tạo mã',
  leave: 'Có thể phải đăng nhập lại, khi đó bạn rời bến một lát.',
};
