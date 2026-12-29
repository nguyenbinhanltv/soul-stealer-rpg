import type english from '../en/world';
import { areaLike } from '../phrase';
import names from './glossary';

export default areaLike<typeof english>()({
  leave: `Về ${names.tower}`,
  entry: `${names.world} · Bến Đèn`,

  noFoe: 'Không có địch trong tầm',
  noCircle: 'Chưa có trận',
  noHeat: 'Chưa đủ Nhiệt',
  noOpening: 'Chưa có địch sơ hở',
  noBlades: 'Kiếm đang trong Kiếm Luân',
  resting: '{n} giây',

  rush: 'Song Kình',
  inscribe: 'Bày Trận',
  cast: names.blade,
  thrust: 'Xuyên Vân',
  wheel: names.wheel,
  myriad: 'Vạn Kiếm',
  issen: 'Nhất Thiểm',

  saysCast: 'Phóng kiếm vào địch trong tầm.',
  saysThrust: 'Lao thẳng tới, đâm xuyên mọi địch trên đường.',
  saysWheel: `Đòn trúng làm tăng ${names.fervor}, vòng ngoài quanh nút. Tới vạch là mở được: kiếm xoay quanh bạn, bấm lần nữa để phóng. Khi kiếm đang xoay thì chưa dùng được ${names.blade}.`,
  saysMyriad: `Đỡ, né và hạ địch làm tăng ${names.intent}, vòng trong quanh nút. Đầy thì chiêu này thay ${names.wheel}: mưa kiếm, rồi một thanh kiếm lớn bổ xuống.`,
  saysIssen: 'Đánh dồn hoặc đỡ đúng lúc làm địch sơ hở trong chốc lát. Khi đó lướt xuyên qua và chém một nhát nặng.',
  saysRush: 'Lao vào mục tiêu, đánh liên tiếp hai quyền.',
  saysInscribe: 'Vẽ trận phía trước để đón địch. Có thể đặt trước khi địch đến.',
  takesHeat: `Đủ ${names.fervor}`,
  takesIntent: `Đầy ${names.intent}`,
  takesOpening: 'Địch sơ hở',

  closed: `Thế giới đang bảo trì. Bạn vẫn có thể vào ${names.tower}.`,
});
