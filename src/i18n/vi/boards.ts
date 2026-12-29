import type english from '../en/boards';
import { areaLike } from '../phrase.ts';

export default areaLike<typeof english>()({
  tabs: 'Các bảng',
  dungeons: 'Phụ bản',
  byRealm: 'Xếp theo tu vi. Bằng nhau thì ai đạt trước đứng trên. Bảng ghi lại mỗi phút.',
  byTime: 'Tính thời gian giao đấu, khi vẫn những người đó đi từ trận đầu đến trận cuối. Lần vượt từ trước khi có bảng không có thời gian.',

  dungeon: 'Phụ bản',
  back: 'Phụ bản trước',
  on: 'Phụ bản sau',
  mode: 'Độ khó',
  story: 'Truyện',
  hard: 'Hiểm',
  people: 'Số người',
  party: { other: '{n} người' },
  more: 'và {n} người khác',

  nobody: 'Chưa ai có thời gian ở đây. Lần vượt đầu tiên sẽ đứng đầu.',
  empty: 'Chưa ai có tu vi.',
});
