import type english from '../en/world';
import { areaLike } from '../phrase';
import names from './glossary';

export default areaLike<typeof english>()({
  leave: `Về ${names.tower}`,
  entry: `${names.world} · Bến Đèn`,

  noFoe: 'Không có địch trong tầm',
  noCircle: 'Chưa có trận',
  resting: '{n} giây',

  closed: `Thế giới đang bảo trì. Bạn vẫn có thể vào ${names.tower}.`,
});
