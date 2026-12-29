import type english from '../en/world';
import { areaLike } from '../phrase';
import names from './glossary';

export default areaLike<typeof english>()({
  leave: `Về ${names.tower}`,
  entry: `${names.world} · Bến Đèn`,

  noFoe: 'Không có địch trong tầm',
  noCircle: 'Chưa có trận',
  noHeat: 'Chưa đủ Nhiệt',
  noOpening: 'Chưa có địch sơ hở',
  noBlades: 'Kiếm đang trong Kiếm Luân',
  resting: '{n} giây',

  rush: 'Song Kình',
  inscribe: 'Bày Trận',
  cast: names.blade,
  thrust: 'Xuyên Vân',
  wheel: names.wheel,
  myriad: 'Vạn Kiếm',
  issen: 'Nhất Thiểm',

  closed: `Thế giới đang bảo trì. Bạn vẫn có thể vào ${names.tower}.`,
});
