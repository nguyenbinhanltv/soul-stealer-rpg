import type english from '../en/worldSettings';
import { areaLike } from '../phrase';
import names from './glossary';
import settings from './settings';

export default areaLike<typeof english>()({
  shared: `Dùng chung với ${names.tower}. Thay đổi có hiệu lực ngay.`,
  picture: settings.picture,
  audio: settings.audio,
  warnings: 'Cảnh báo',
  motion: 'Chuyển động',
  world: names.world,

  quality: settings.quality,
  adaptive: settings.adaptive,
  adaptiveHint: 'Giảm nét khi hình chậm',
  sound: settings.sound,
  effects: 'Kiếm và quái',
  output: settings.output,
  warning: settings.warning,
  warningHint: settings.warningHint,
  patterns: settings.patterns,
  patternsHint: settings.patternsHint,
  flashes: settings.flashes,
  looks: 'Đổi góc nhìn khi về bến',
  rumble: settings.rumble,
  rumbleHint: 'Khi đỡ chuẩn hoặc trúng đòn',
  largeText: 'Chữ lớn',
  fieldMusic: 'Nhạc thế giới',
  fieldMusicHint: `Không đổi nhạc ở ${names.tower}`,
  others: 'Tiếng người khác',
  allyFx: 'Hiệu ứng bạn',
  allyFxHint: 'Luôn giữ vùng trận và đòn địch',
  shake: settings.shake,

  allyFull: 'Đủ',
  allySoft: 'Gọn',
  allyOff: 'Tối thiểu',
});
