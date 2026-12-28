import type english from '../en/arms';
import { areaLike } from '../phrase';
import names from './glossary';

export default areaLike<typeof english>()({
  pairMeaning: 'Hai thanh kiếm',
  pair: `Một ${names.moonSabre} và một ${names.thunderSword}`,
  moonMeaning: 'Một vầng trăng',
  moon: `Một ${names.moonSabre} bậc II. Bớt 15 ${names.health}`,
  stoneMeaning: 'Một ngọn núi',
  stone: `Một ${names.mountainBreaker}, thêm 25 ${names.health}. Không có kiếm thứ hai`,
  trinityMeaning: 'Trời, đất và người',
  trinity: `Mỗi họ kiếm một thanh. Bớt 15 ${names.health}`,
  emptyMeaning: 'Không mang kiếm',
  empty: `Kiếm ý đầy sẵn: ${names.myriad} chờ bạn gọi. Không có kiếm của riêng mình`,
});
