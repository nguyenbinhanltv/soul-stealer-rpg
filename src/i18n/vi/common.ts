import type english from '../en/common';
import { areaLike } from '../phrase';

export default areaLike<typeof english>()({
  settings: 'Cài đặt',
  language: 'Ngôn ngữ',
  sound: 'Âm thanh',
  soundKey: 'Âm thanh (M)',
  loading: 'Đang tải',
  almostReady: 'Sắp sẵn sàng',
  back: 'Quay lại',
  reload: 'Tải lại',
  failed: 'Đã có lỗi xảy ra',
  failedHint: 'Trò chơi dừng lại mà chưa rõ lý do.',
  noWebgl: 'Trình duyệt này không chạy được WebGL 2. Hãy bật tăng tốc phần cứng hoặc đổi trình duyệt, rồi tải lại trang.',
});
