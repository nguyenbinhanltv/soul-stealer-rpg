import type english from '../en/boards';
import { areaLike } from '../phrase.ts';

export default areaLike<typeof english>()({
  tabs: 'Các bảng',
  dungeons: 'Phụ bản',
  byRealm: 'Xếp theo tu vi. Bằng nhau thì ai đạt trước đứng trên. Bảng ghi lại mỗi phút.',
  byTime: 'Chỉ tính thời gian giao đấu, và cả nhóm phải đi cùng nhau từ trận đầu đến trận cuối. Những lần vượt trước khi có bảng không được tính.',

  dungeon: 'Phụ bản',
  back: 'Phụ bản trước',
  on: 'Phụ bản sau',
  mode: 'Độ khó',
  story: 'Truyện',
  hard: 'Hiểm',
  people: 'Số người',
  party: { other: '{n} người' },
  more: 'và {n} người khác',

  nobody: 'Chưa có thành tích nào. Ai vượt qua đầu tiên sẽ đứng đầu.',
  empty: 'Chưa ai có tu vi.',
});
