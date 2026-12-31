import type english from '../en/tidings';
import { areaLike } from '../phrase.ts';

export default areaLike<typeof english>()({
  // Quests along the road
  wayOpened: 'Đã mở lối tắt · Miếu cổ và Bến tuyết',
  tabletKept: 'Đã lưu bia hồi sinh',
  bridgeDown: 'Đã hạ cầu trúc',
  firstLamp: 'Đèn thứ nhất · Phá Quỷ Môn',
  threeLamps: 'Đủ ba đèn · Có thể sang Băng Hồ',
  mounted: 'Đã lên thú · Nhanh hơn 25% trên đường',
  dismounted: 'Đã xuống thú',
  wardSet: 'Trấn Lộ · 30 giây',
  shortcut: 'Lối tắt · {place}',

  // Being led
  ledNoMore: 'Không còn cùng nhóm · Đã dừng dẫn đường',
  ledStopped: 'Đã dừng dẫn đường',
  ledIntoFight: 'Giao tranh · Đã dừng',
  ledIntoBlow: 'Coi chừng đòn đánh · Đã dừng',
  mateGone: 'Đồng đội không còn ở đây · Đã dừng',
  mateReached: 'Đã tới chỗ {who}',
  reached: 'Đã đến {place}',
  wayBlocked: 'Đường bị chắn · Hãy chọn lối khác',
  wayShut: 'Đường đã khép · Xem bản đồ',
  mateTooFar: 'Đồng đội còn đi xa · Đã dừng dẫn đường',

  // The gate
  gateStands: 'Hết giờ · Quỷ Môn chưa vỡ',
  gateIdle: 'Quá 45 giây chưa góp công · Lần sau hãy đánh tới khi cổng vỡ',
  gateNoShare: 'Chưa có công · Đánh cổng hoặc đỡ đòn quái giữ cửa',

  // Why the hunt that goes on by itself came to an end
  haltTime: 'Hết giờ',
  haltBag: 'Đầy túi',
  haltDay: 'Hết hạn mức ngày',
  haltHurt: 'Cần hồi phục',
  haltGoods: 'Đủ vật liệu',
  haltEmpty: 'Hết mục tiêu',
  haltYield: 'Nhường bãi cho người khác',
  haltBlocked: 'Đường bị chắn',
  haltLost: 'Mất liên lạc',
  haltFell: 'Đã ngã xuống',
  haltSpecial: 'Đến khu đặc biệt',
  haltServer: 'Máy chủ tạm dừng',
  haltRegion: 'Đổi vùng',
  haltPause: 'Tạm dừng',
  haltLeft: 'Rời thế giới',
  haltSession: 'Đổi phiên',
  haltHand: 'Chơi tay',
  haltStopped: 'Đã dừng',

  // Gathering for a dungeon or a hunt
  dungeonReady: '{dungeon} · Mở Đồng hành để xác nhận',
  huntReady: 'Ải săn {grade} · Mở trang Ải săn để xác nhận',
  inHunt: 'Đang trong ải săn',
  inDungeon: 'Đang trong phụ bản',
  queueMoved: 'Đã rời hàng chờ · Hãy đợi ở Bến Đèn, ngoài giao tranh',
  queueUnfit: 'Đã rời hàng chờ · Không thể ghép nhóm này',
  queueHolder: 'Người giữ điểm lưu đã rời · Đã giải tán nhóm chờ',
  queueOver: 'Hết thời gian chờ nhóm',
  notReady: '{names} chưa sẵn sàng',
  seekMore: 'Tìm thêm người',
  confirmAgain: 'Mở Đồng hành để xác nhận lại',
  runLate: 'Hết giờ',
  runFallen: 'Cả đội đã gục',
  runLeft: 'Đã rời ải săn',
  runWon: 'Đã hạ thủ lĩnh',
  huntPaid: 'Giữ phần của {n}/{all} chặng',

  // Matches
  matchOff: 'Trận đã hủy · Không tính kết quả',
  challenged: '{who} mời giao đấu',
  challengedEven: '{who} mời giao đấu · Cân bằng',
  friendAsks: '{who} mời đấu ở Võ Đài',
  friendAsksEven: '{who} mời đấu ở Võ Đài · Cân bằng',
  otherLeft: 'Đối thủ đã rời đi · Đang tìm tiếp',
  seekStopped: 'Đã dừng tìm trận',
  duelAsked: '{who} mời tranh đèn · Mở Đồng hành',
  flagDown: 'Cờ đã hạ · Chưa gặp đối thủ',
  warShort: 'Đội thiếu một người · Người thay vào khi nghỉ giữa hiệp',
  warCallsSub: 'Đội bạn thiếu người · Mở Tranh đèn để đứng chờ vào thay',
  warOpen: 'Trận giữ đèn đã mở · Mở Tranh đèn để đứng chờ vào thay',
  placeGiven: 'Đã nhường chỗ cho {who}',
  subEnters: '{who} vào sân',

  // The connection
  arenaBack: 'Đã kết nối lại với Võ Đài',
  regionBack: 'Đã kết nối lại với vùng',
  arenaRests: 'Võ Đài đang khôi phục…',
  regionRests: 'Vùng đang khôi phục…',
  arenaEntered: 'Đã vào Võ Đài',
  arenaLeft: 'Đã rời Võ Đài',
  arrived: 'Đã sang {place}',
  dealAsked: '{who} mời trao đổi · Mở Đồng hành, Chợ bến',

  // What a member of the party calls
  calledHere: '{who} · Đến đây',
  calledDanger: '{who} · Nguy hiểm',
  calledHome: '{who} · Về bến',

  // What the companion found
  birdOre: 'Chim đèn · Quặng gần {place}',
  birdReed: 'Chim đèn · Trúc gần {place}',
  foxCall: 'Cáo trúc · {call} · {n} m',
  foxCallLake: 'Cáo trúc · {call} · bên Băng Hồ',
  foxCallShore: 'Cáo trúc · {call} · bên Bến Đèn',
  foxCamp: 'Cáo trúc · {place} còn quái',

  // What somebody fell to
  fellBy: '{who} · {how}',
  fellSweep: 'Quét rộng · Lướt qua mép quạt',
  fellQuake: 'Chấn địa · Ra ngoài vòng',
  fellGate: 'Quỷ Môn quét dọc · Lướt ngang qua mép',
  fellWisp: 'Đạn hồn · Lướt lúc vòng khép',
  fellBrute: 'Nện đất · Ra sau lưng',
  fellHusk: 'Cào · Đỡ khi quạt khép',
  fellBamboo: 'Tre đổ · Lướt ngang',

  // Of the last visit
  lastKept: 'Lần lưu gần nhất',
});
