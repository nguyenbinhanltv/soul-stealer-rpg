import type english from '../en/worldSettings';
import { areaLike } from '../phrase';
import names from './glossary';

export default areaLike<typeof english>()({
  shared: `Dùng chung với ${names.tower}. Thay đổi có hiệu lực ngay.`,

  rumbleHint: 'Khi đỡ chuẩn hoặc trúng đòn',
  looks: 'Đổi góc nhìn khi về bến',
  effects: 'Kiếm và quái',
  effects_fist: 'Đòn đánh và quái',
  effects_seal: 'Đòn đánh và quái',

  largeText: 'Chữ lớn',
  fieldMusic: 'Nhạc thế giới',
  fieldMusicHint: `Không đổi nhạc ở ${names.tower}`,
  others: 'Tiếng người khác',
  allyFx: 'Hiệu ứng bạn',
  allyFxHint: 'Luôn giữ vùng trận và đòn địch',
  allyFull: 'Đủ',
  allySoft: 'Gọn',
  allyOff: 'Tối thiểu',
});
