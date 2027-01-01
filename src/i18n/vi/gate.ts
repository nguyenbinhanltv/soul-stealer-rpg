import type english from '../en/gate';
import { areaLike } from '../phrase.ts';

export default areaLike<typeof english>()({
  // The session and the account
  sessionOver: 'Phiên đã hết hạn. Hãy tải lại trang.',
  sessionEnded: 'Phiên đã hết hạn',
  sessionChanged: 'Phiên vừa thay đổi. Hãy tải lại.',
  deviceOver: 'Phiên trên thiết bị này đã kết thúc.',
  deviceGone: 'Thiết bị không còn phiên.',
  hasFighter: 'Tài khoản đã có nhân vật.',
  hasFighterHere: 'Đã có nhân vật trên thiết bị này.',
  noFighter: 'Chưa có nhân vật',
  taken: 'Tài khoản này đã có nhân vật. Hãy chọn tài khoản khác.',
  settling: 'Tài khoản vừa được lấy lại nên việc này khóa trong ba ngày.',
  changedSignIn: 'Tài khoản vừa thay đổi. Hãy đăng nhập lại.',
  changedReload: 'Tài khoản vừa thay đổi. Hãy tải lại trang.',
  codesOld: 'Bộ mã này đã hết hạn hoặc vừa bị thay. Hãy tạo bộ mới.',
  recoveredOther: 'Tài khoản này vừa lấy lại một tài khoản khác. Hãy chọn tài khoản khác.',
  guestChanged: 'Phiên khách đã đổi. Đăng nhập lại.',
  guestNeedsCode: 'Tạo mã khôi phục cho khách trước khi đổi nhân vật.',

  // Signing in
  signInClosed: 'Chưa mở đăng nhập',
  signInMissing: 'Chưa cấu hình đăng nhập.',
  signInTooMany: 'Quá nhiều yêu cầu đăng nhập',
  signInNotReady: 'Địa chỉ đăng nhập chưa sẵn sàng',
  signInVoid: 'Phiên đăng nhập không còn hiệu lực',
  identityMissing: 'Không tìm thấy danh tính',
  signInDown: 'Tạm thời không đăng nhập được. Nhân vật khách vẫn dùng được.',
  signInDownCodes: 'Tạm thời không đăng nhập được nên chưa tạo được mã.',
  signInDownRecover: 'Tạm thời không đăng nhập được. Mã vẫn dùng được sau.',
  signInDownErase: 'Tạm thời không đăng nhập được nên chưa xóa được.',
  confirmOver: 'Xác nhận đã hết hạn. Đăng nhập lại.',
  otherAccountErase: 'Bạn vừa chọn tài khoản khác. Chưa xóa gì.',
  otherAccountCodes: 'Bạn vừa chọn tài khoản khác. Mã cũ vẫn giữ nguyên.',
  noCodeNeeded: 'Tài khoản này không cần mã. Hãy chọn Đăng nhập để lấy lại.',

  // A new fighter and a code
  wrongInvite: 'Mã mời không đúng',
  badName: 'Tên cần 2–18 chữ hoặc số',
  codeUsed: 'Mã đã dùng, đã thay hoặc không đúng.',
  guestCodeUsed: 'Mã đã dùng, hết hạn hoặc không đúng.',
  signOutFirst: 'Đăng xuất trước khi dùng mã của khách.',
  keepCodeFirst: 'Hãy lưu mã khôi phục trước khi đăng xuất.',

  // Deleting a fighter
  leaving: 'Nhân vật đang chờ xóa',
  eraseLeaveGuild: 'Rời bang trước khi xóa nhân vật.',
  eraseHandGuild: 'Trao chức bang chủ rồi rời bang trước khi xóa nhân vật.',
  eraseCloseGuild: 'Giải tán bang trước khi xóa nhân vật.',
  eraseEndDeal: 'Khép lượt trao đổi trước khi xóa nhân vật.',
  eraseMarket: 'Chợ còn giữ hàng hoặc đồng của bạn. Đợi lô khép lại rồi xóa.',
  unknownFighter: 'Không có nhân vật này',
  marketBookMissing: 'Thiếu sổ chợ',

  // The door of the world
  saving: 'Đang lưu thế giới, xin chờ.',
  leavingReload: 'Nhân vật đang chờ xóa. Tải lại nếu muốn giữ.',
  overUseCode: 'Phiên đã hết hạn. Dùng mã khôi phục để trở lại.',
  regionRests: 'Vùng đang khôi phục, xin chờ',
  outdated: 'Thế giới đã đổi phiên bản. Tải lại để tiếp tục.',
  otherTab: 'Nhân vật đang chơi ở tab khác.',
  regionFull: 'Vùng đã đầy. Thử lại sau.',
  regionReserved: 'Bến đang giữ chỗ cho trận giữ đèn. Thử lại sau ít phút.',
  arenaNeedsAccount: 'Liên kết tài khoản để vào Võ Đài.',
  arenaOnly: 'Nhân vật này mới vào được Võ Đài. Nhập mã mời ở sảnh để sang Thế Giới Mở.',
  arenaInvites: 'Lúc này Võ Đài chỉ nhận nhân vật của Thế Giới Mở.',
  arenaCrowd: 'Mạng này vừa tạo nhiều nhân vật. Thử lại sau một giờ.',
  arenaFull: 'Võ Đài đã đầy. Thử lại sau.',
  arenaTooOften: 'Ra vào Võ Đài quá nhiều lần. Đợi một phút rồi thử lại.',
  tooFast: 'Thao tác quá nhanh. Đợi một giây rồi thử lại.',
  badPage: 'Trang sổ không hợp lệ',

  // Orders that came twice or too late
  orderUsed: 'Lệnh đã dùng cho thao tác khác',
  balanceMoved: 'Số dư vừa thay đổi, hãy kiểm tra lại',
  bellOnce: 'Chuông chỉ gióng lần đầu qua hồ',
  badTrip: 'Chuyến đò không hợp lệ',
  otherServer: 'Quyền điều khiển vùng đã thay đổi',
  seatOver: 'Hết thời gian giữ chỗ trên đò',

  // What the Tower brings
  eraseWaits: 'Tài khoản đang chờ xóa.',
  runTaken: 'Lượt này đã được nhận.',
  runWrong: 'Phiếu này không đúng.',
  runOther: 'Phiếu này thuộc tài khoản khác.',
  runOld: 'Phiếu này đã quá bảy ngày.',
  runDaily: 'Thử thách ngày không có tro.',
  runLater: 'Chưa nhận được phiếu này. Hãy thử lại sau.',
  importUndo: 'Chỉ hoàn tác được lần nhập gần nhất trong {n} ngày.',
});
