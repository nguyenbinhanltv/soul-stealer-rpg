/** The page where he chooses his keys. What ends in `World` is what the same key does in the open world. */
import { area } from '../phrase';
import names from './glossary';
import hub from './hub';

export default area({
  title: 'Keys',
  how: 'Choose what to change, then press the key for it',
  ask: 'Press a key',
  taken: 'That key is taken. Choose another, or Esc to keep the old one.',
  moved: '{name} is on {key} now.',
  // Said once, with the new keys behind it: "Keys have changed: Map G".
  changed: 'Keys have changed',
  changedPad: 'Buttons have changed',
  changedTouch: 'Buttons have moved',
  touch: '{cut} is in the lower corner, dash to its left',
  touchMap: 'the circle at the top opens the map',

  up: 'Forward',
  left: 'Left',
  down: 'Back',
  right: 'Right',
  dash: names.dash,
  volley: 'Volley',
  wheel: names.wheel,
  myriad: names.myriad,
  formation: names.formation,
  slash: names.slash,
  slash_fist: 'Punch',
  slash_seal: 'Draw',
  cycleTarget: 'Next target',
  toggleAuto: `${names.auto} on, off`,

  volleyWorld: names.blade,
  // The skill that every class has had from the start, under its own name.
  swordSkill: 'Phi Kiếm (flying blade)',
  fistSkill: 'Song Kình (twin strike)',
  sealSkill: 'Bày Trận (lay a circle)',
  // And the others of a swordsman. `swordRing` is the key that two of them share.
  thrust: 'Xuyên Vân (cloud piercer)',
  swordWheel: 'Kiếm Luân (blade wheel)',
  swordRain: 'Vạn Kiếm Quy Tông (ten thousand swords)',
  swordRing: 'Kiếm Luân · Vạn Kiếm Quy Tông',
  issen: 'Nhất Thiểm (one flash)',
  // Those of a brawler. The last three are what `chain`, on one key, can turn into.
  ward: 'Hộ Thể (body ward)',
  wardOut: 'Phát Kình (force release)',
  quake: 'Địa Chấn (earthquake)',
  chain: 'Liên Hoàn (chain strike)',
  chainThrust: 'Xuyên Tâm (heart piercer)',
  chainPush: 'Đẩy Sơn (mountain push)',
  chainWhirl: 'Toàn Phong (whirlwind)',
  // Those of a master of seals.
  shift: 'Di Trận (circle swap)',
  // With the switch `skills_still`, on Q.
  moon: 'Huyền Nguyệt (hanging moon)',
  moonShut: 'Khép Nguyệt (closing moon)',
  thunder: 'Thốn Lôi (inch thunder)',
  star: 'Điểm Tinh (star mark)',
  grand: 'Đại Trận (great circle)',
  unseal: 'Khai Trận (circle burst)',
  wheelWorld: hub.map,
  myriadWorld: hub.company,
  formationWorld: 'Interact',
  cycleTargetWorld: hub.arts,
  cycleTargetWorld_fist: hub.arts,
  cycleTargetWorld_seal: hub.arts,
});
