import type english from '../en/towerGate';
import { areaLike } from '../phrase.ts';

export default areaLike<typeof english>()({
  enter: 'Vào Tháp',
  back: 'Về Bến Đèn',
  backNote: 'đúng chỗ cũ',
  backText: 'Bạn sẽ đứng lại trước cổng Tháp ở Bến Đèn.',

  closed: 'Cổng Tháp đang đóng.',
  far: 'Hãy đến gần ngọn tháp ở Bến Đèn.',
  party: 'Hãy rời nhóm trước. Bạn vào Tháp một mình.',
});
