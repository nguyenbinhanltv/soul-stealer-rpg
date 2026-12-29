/** What a character of the open world wears, by its class. In Vietnamese these are the names of the open world itself, which
 * the server says (tests/fighter.test.ts). `level` is empty, or how far it has been reinforced. */
import { area } from '../phrase';

export default area({
  'sword-reed': 'Kiếm trúc{level} (Bamboo sword)',
  'sword-sun': 'Nhật kiếm{level} (Sun sword)',
  'sword-mist': 'Vũ kiếm{level} (Rain sword)',
  'fist-reed': 'Quấn vải{level} (Cloth wraps)',
  'fist-sun': 'Nhật quyền{level} (Sun fists)',
  'fist-mist': 'Vũ quyền{level} (Rain fists)',
  'seal-reed': 'Bút trúc{level} (Bamboo brush)',
  'seal-sun': 'Nhật bút{level} (Sun brush)',
  'seal-mist': 'Vũ bút{level} (Rain brush)',
  cord: 'Dây buộc{level} (Cord)',
  coal: 'Bùa lửa{level} (Fire charm)',
  pearl: 'Ngọc trai{level} (Pearl)',
});
