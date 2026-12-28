import type english from '../en/world';
import { areaLike } from '../phrase';
import names from './glossary';

export default areaLike<typeof english>()({
  leave: `Về ${names.tower}`,
  entry: `${names.world} · Bến Đèn`,
  closed: `Thế giới đang bảo trì. Bạn vẫn có thể vào ${names.tower}.`,
  stale: `Chưa vào được ${names.world}`,
  staleHint: 'Trò chơi vừa có bản mới hoặc mạng vừa ngắt. Tải lại trang để vào tiếp.',
});
