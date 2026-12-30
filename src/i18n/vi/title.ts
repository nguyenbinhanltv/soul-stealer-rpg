import type english from '../en/title';
import { areaLike } from '../phrase';

export default areaLike<typeof english>()({
  tagline: 'Những lưỡi kiếm nuốt hồn',
  best: 'Lượt tốt nhất: tầng {floor}, {points} điểm',
  sandbox: 'Sân tập',
  arms: 'Kiếm mang theo',
  outdated: 'Trò chơi đã có bản mới từ lúc bạn mở trang này. Lượt chơi không còn vào bảng xếp hạng.',
  renewed: 'Trò chơi đã có bản mới. Hãy tải bản mới để lượt chơi của {name} được vào bảng xếp hạng.',
  renewedVowed: 'Trò chơi đã có bản mới. Hãy tải bản mới để lượt Tầng Kiếp được vào bảng xếp hạng.',
  update: 'Tải bản mới',
});
