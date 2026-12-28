import type english from '../en/choices';
import { areaLike } from '../phrase';

export default areaLike<typeof english>()({
  true: 'Bật',
  false: 'Tắt',
  off: 'Tắt',
  soft: 'Nhẹ',
  full: 'Đủ',
  low: 'Thấp',
  medium: 'Vừa',
  high: 'Cao',
  vermilion: 'Đỏ',
  yellow: 'Vàng',
  flat: 'Gốc',
  phone: 'Điện thoại',
  headphones: 'Tai nghe',
  0: 'Tắt',
  25: '25%',
  30: '30',
  45: '45',
  50: '50%',
  60: '60',
  75: '75%',
  100: 'Đủ',
  vi: 'Tiếng Việt',
  en: 'English',
});
