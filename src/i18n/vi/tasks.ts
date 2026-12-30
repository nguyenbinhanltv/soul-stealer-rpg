import type english from '../en/tasks';
import { areaLike } from '../phrase.ts';

export default areaLike<typeof english>()({
  title: 'Việc trong ngày',
  about: 'Việc nào cũng làm được ở mọi chế độ. Bỏ một ngày không mất gì.',
  fresh: 'Việc mới sau {h} giờ {m} phút',

  wins: 'Thắng trận',
  winsTower: 'mỗi tầng vượt qua',
  winsWorld: 'mỗi {pack} địch tự tay hạ, hoặc một chặng phụ bản, săn trùm',
  winsArena: 'mỗi hiệp thắng',
  endings: 'Đánh đến cùng',
  endingsTower: 'một lượt qua tầng 5',
  endingsWorld: 'một chặng phụ bản, trọn một chuyến săn trùm, hoặc một lần giữ Quỷ Môn',
  endingsArena: 'một trận đấu đến hết',
  lords: 'Hạ kẻ mạnh',
  lordsTower: 'mỗi trùm tầng',
  lordsWorld: 'mỗi trùm phụ bản, trùm săn, Quỷ Môn hoặc Thạch Vệ',
  lordsArena: 'mỗi trận thắng',
  far: 'Một mạch',
  farTower: 'một lượt qua tầng 10',
  farWorld: 'trọn một phụ bản, hoặc trọn một chuyến săn trùm',
  farArena: 'một trận thắng không thua hiệp nào',
  matches: 'Ở Võ Đài chỉ tính trận gặp qua Tìm trận, và với cùng một người tối đa {n} trận trong {hours} giờ.',

  count: '{done}/{goal}',
  worth: '{ash} tro',
  taken: 'Đã nhận',
  take: 'Nhận {ash} tro',
  taking: 'Đang nhận',
  waits: '{ash} tro chờ nhận',
  yesterday: 'Từ hôm qua: {task}',
  room: 'Hôm nay Tháp, Võ Đài và các việc này còn cho bạn {left}/{most} tro.',
  full: 'Hôm nay không nhận thêm tro được nữa. Việc đã xong sẽ chờ đến ngày mai.',
  refused: 'Chưa nhận được. Hãy thử lại.',

  paid: 'Việc trong ngày: {task} · +{ash} tro',
});
