import type english from '../en/foes';
import { areaLike } from '../phrase';

export default areaLike<typeof english>()({
  husk: 'Xác chết đuối',
  wisp: 'Đốm lửa đèn',
  kasa: 'Quỷ dù giấy',
  brute: 'Quỷ đá',
  gate: 'Cổng ma',
  toad: 'Cóc trăng',
  spider: 'Nhện tơ',
  mada: 'Ma nước',
  warden: 'Vệ thần đèn đá',
  rival: 'Bóng của chính bạn',
  dragon: 'Rồng lũ',
  giant: 'Vạn bộ xương',
  fox: 'Cáo chín đuôi',

  wardenGoal: 'Hạ vệ thần',
  rivalGoal: 'Hạ cái bóng của bạn',
  dragonGoal: 'Hạ giao long',
  giantGoal: 'Hạ bộ xương khổng lồ',
  foxGoal: 'Hạ hồ ly',

  springTitle: 'Người canh hoa rụng',
  summerTitle: 'Người canh liễu rủ',
  autumnTitle: 'Người canh chiều đỏ',
  winterTitle: 'Người canh tuyết lặng',
  rivalTitle: 'Bóng của chính bạn',
  dragonTitle: 'Rồng của cơn lũ dâng',
  giantTitle: 'Đoàn người chưa được chôn',
  foxTitle: 'Bà chúa động chìm',

  springArt: 'Vạn đóa hoa rơi',
  summerArt: 'Lưới trúc xanh',
  autumnArt: 'Nhát chém lá đỏ',
  winterArt: 'Hoa băng',
  rivalArt: 'Nhát chém ba bóng',
  dragonArt: 'Nước lũ cuồn cuộn',
  giantArt: 'Ngục xương trắng',
  foxArt: 'Mê cung lạc hồn',
});
