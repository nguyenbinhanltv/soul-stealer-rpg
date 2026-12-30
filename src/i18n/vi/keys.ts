import type english from '../en/keys';
import { areaLike } from '../phrase';
import names from './glossary';
import hub from './hub';

export default areaLike<typeof english>()({
  title: 'Phím',
  how: 'Chọn việc cần đổi, rồi bấm phím mới',
  ask: 'Bấm một phím',
  taken: 'Phím này đã dùng cho việc khác. Hãy chọn phím khác, hoặc Esc để giữ phím cũ.',
  moved: '{name} giờ ở phím {key}.',
  changed: 'Phím đã đổi',
  changedPad: 'Nút tay cầm đã đổi',

  up: 'Đi lên',
  left: 'Sang trái',
  down: 'Đi xuống',
  right: 'Sang phải',
  dash: names.dash,
  volley: names.blade,
  wheel: names.wheel,
  myriad: names.myriad,
  formation: names.formation,
  slash: names.slash,
  cycleTarget: 'Đổi mục tiêu',
  toggleAuto: 'Bật, tắt tự đánh',

  volleyWorld: names.blade,
  swordSkill: names.blade,
  fistSkill: 'Song Kình',
  sealSkill: 'Bày Trận',
  thrust: 'Xuyên Vân',
  swordWheel: names.wheel,
  swordRain: names.myriad,
  swordRing: `${names.wheel} · ${names.myriad}`,
  issen: 'Nhất Thiểm',
  ward: 'Hộ Thể',
  wardOut: 'Phát Kình',
  quake: 'Địa Chấn',
  chain: 'Liên Hoàn',
  chainThrust: 'Xuyên Tâm',
  chainPush: 'Đẩy Sơn',
  chainWhirl: 'Toàn Phong',
  shift: 'Di Trận',
  grand: 'Đại Trận',
  unseal: 'Khai Trận',
  wheelWorld: hub.map,
  myriadWorld: hub.company,
  formationWorld: 'Tương tác',
  // The page is still called by this name there, and in the words of each class.
  cycleTargetWorld: 'Kiếm phổ',
  cycleTargetWorld_fist: 'Quyền phổ',
  cycleTargetWorld_seal: 'Trận phổ',
});
