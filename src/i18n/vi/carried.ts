import type english from '../en/carried';
import { areaLike } from '../phrase';

export default areaLike<typeof english>()({
  loading: 'Đang tải',
  almostReady: 'Sắp sẵn sàng',
  reload: 'Tải lại',
  failed: 'Đã có lỗi xảy ra',
  failedHint: 'Trò chơi dừng lại mà chưa rõ lý do.',
  noWebgl: 'Trình duyệt này không chạy được WebGL 2. Hãy bật tăng tốc phần cứng hoặc đổi trình duyệt, rồi tải lại trang.',
  cardReset: 'Card đồ họa vừa khởi động lại. Trò chơi sẽ chạy tiếp khi card sẵn sàng. Nếu chờ mãi không thấy gì, hãy tải lại trang.',
  cardResetEarly: 'Card đồ họa khởi động lại trong lúc trò chơi đang tải. Hãy tải lại trang.',
  noEncounter: 'Không tải được phần tiếp theo của trận đánh. Kiểm tra mạng rồi tải lại trang.',
  noRecording: 'Bản ghi bị thiếu. Tải lại trang để chọn ô lưu khác.',
  stale: 'Chưa vào được Thế Giới Mở',
  staleHint: 'Trò chơi vừa có bản mới hoặc mạng vừa ngắt. Tải lại trang để vào tiếp.',
});
