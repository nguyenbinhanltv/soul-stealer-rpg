import type english from '../en/common';
import { areaLike } from '../phrase';

export default areaLike<typeof english>()({
  settings: 'Cài đặt',
  language: 'Ngôn ngữ',
  sound: 'Âm thanh',
  soundKey: 'Âm thanh (M)',
  back: 'Quay lại',
  point: ',',
});
