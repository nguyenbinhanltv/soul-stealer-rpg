import type english from '../en/ladders';
import { areaLike } from '../phrase';
import names from './glossary';

export default areaLike<typeof english>()({
  tabs: 'Các bảng',
  dungeons: 'Phụ bản',

  title: 'Hồ sơ',
  rank: 'Hạng',
  floorAt: 'Tầng {floor}',
  noFloor: 'Chưa có lượt nào',
  bestRun: '{points} điểm trong {time}',
  bestRunAs: '{run}, bằng {name}',
  firstLord: 'Trùm đầu tiên đợi ở tầng {floor}.',
  nextLord: { other: 'Trùm kế tiếp đợi ở tầng {floor}, còn {n} tầng nữa.' },
  towerWay: 'Đường tới trùm kế tiếp',
  cultivated: '{n} tu vi',
  nextRealm: 'Kế tiếp: {realm}',
  rated: { other: '{points} điểm sau {n} trận' },

  noFighter: `Cần có nhân vật ở ${names.world}.`,
  noBoards: 'Máy chủ chưa mở bảng này.',
  noRealms: 'Máy chủ chưa mở võ cảnh.',
  noRanks: 'Chưa có trận đấu hạng nào.',
});
