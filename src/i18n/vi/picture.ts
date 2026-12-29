import type english from '../en/picture';
import { areaLike } from '../phrase';

export default areaLike<typeof english>()({
  title: 'Họa Quyển',
  paintedAs: 'Kiểu vẽ',
  ink: 'Thủy mặc',
  inkLong: 'Tranh thủy mặc',
  print: 'Khắc gỗ',
  printLong: 'Tranh khắc gỗ',
  plain: 'Như cảnh thật',
  save: 'Lưu tranh',
  saved: 'Đã lưu',
  floor: 'Tầng {floor}, {season}',
  duel: 'Quyết đấu, {foe}',

  touch: 'Một ngón để xoay, hai ngón để phóng to và dời khung',
  pad: 'Cần phải để xoay, {nearer} lại gần, {further} ra xa',
  keys: 'Kéo để xoay, lăn chuột để lại gần, {keys} để dời khung',
});
