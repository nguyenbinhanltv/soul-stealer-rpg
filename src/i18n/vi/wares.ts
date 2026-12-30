import type english from '../en/wares';
import { areaLike } from '../phrase.ts';

export default areaLike<typeof english>()({
  // Goods by the piece
  reed: '{n} Đốt trúc',
  ore: '{n} Quặng',
  blank: '{n} Phôi',
  reins: '{n} Dây cương',
  frame: '{n} Khung đèn',
  seat: '{n} Yên thêu',
  silver: '{n} Tinh quặng',
  gem: '{n} Đá khắc vân',
  chime: '{n} Chuông gió',
  spare: '{n} Phôi dự phòng',
  inscription: '{n} Bản khắc',
  mold: '{n} Khuôn Huyền',
});
