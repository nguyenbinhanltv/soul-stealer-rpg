import type english from '../en/dungeons';
import { areaLike } from '../phrase.ts';

export default areaLike<typeof english>()({
  // The keeper of the coals and the shade of the kiln
  poundCoal: 'Dụ cú nện trúng trụ than',
  poundBoth: 'Dụ cú nện trúng cả hai trụ',
  poundLeft: 'Dụ cú nện trúng {mark}',
  twoValves: 'Chạm hai van trước khi tắt',
  threeValves: 'Chạm ba van trước khi tắt',
  touch: 'Chạm {mark}',
  touchTwo: 'Chạm {mark} và {other}',
  lure: 'Dụ đòn trúng {mark}',
  touchOne: 'Chạm một van · Dụ đòn trúng van còn lại',
  touchTwoLure: 'Chạm hai van · Dụ đòn trúng van còn lại',

  // The ferryman
  touchBoat: 'Chạm thuyền rồi dẫn tới neo',
  catchBoat: 'Bắt thuyền trôi rồi dẫn tới neo',
  leadBoat: 'Dẫn thuyền tới neo, tránh cú nện',
  boatStruck: 'Thuyền bị đánh bật · Chạm lại, đỡ cú nện hoặc dẫn vòng',

  // The two guards of the lanterns
  lightBoth: 'Thắp hai đèn rồi đỡ hoặc né',
  answerRed: 'Đỡ hoặc lướt qua đòn báo đỏ',
  strike: 'Đánh {who}',

  // The lord of the bell
  sealsOn: 'Đi theo Nước, Lửa, Băng',
  sealsBack: 'Đi ngược Băng, Lửa, Nước',
  next: 'Tới {mark}',
  question: 'Chọn giữ thuyền hoặc phá chuông',
  options: 'Chọn: giữ thuyền vững chân, phá chuông lửa mau tắt',
  waitChoice: 'Chờ người giữ điểm lưu chọn',

  coreOpen: 'Lõi đã lộ · Tấn công',

  // On the floor
  coalPillar: 'Trụ than',
  westPillar: 'Trụ tây',
  eastPillar: 'Trụ đông',
  northPillar: 'Trụ bắc',
  southPillar: 'Trụ nam',
  westValve: 'Van tây',
  eastValve: 'Van đông',
  northValve: 'Van bắc',
  southValve: 'Van nam',
  westLamp: 'Đèn tây',
  eastLamp: 'Đèn đông',
  northLamp: 'Đèn bắc',
  southLamp: 'Đèn nam',
  boat: 'Thuyền',
  anchor: 'Neo',
  water: 'Nước',
  fire: 'Lửa',
  ice: 'Băng',

  // Each of the two by himself
  westGuard: 'Hộ đăng tây',
  eastGuard: 'Hộ đăng đông',
});
