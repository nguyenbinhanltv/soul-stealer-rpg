import type english from '../en/gear';
import { areaLike } from '../phrase';

export default areaLike<typeof english>()({
  'sword-reed': 'Kiếm trúc{level}',
  'sword-sun': 'Nhật kiếm{level}',
  'sword-mist': 'Vũ kiếm{level}',
  'fist-reed': 'Quấn vải{level}',
  'fist-sun': 'Nhật quyền{level}',
  'fist-mist': 'Vũ quyền{level}',
  'seal-reed': 'Bút trúc{level}',
  'seal-sun': 'Nhật bút{level}',
  'seal-mist': 'Vũ bút{level}',
  cord: 'Dây buộc{level}',
  coal: 'Bùa lửa{level}',
  pearl: 'Ngọc trai{level}',
});
