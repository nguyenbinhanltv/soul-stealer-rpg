import type english from '../en/lords';
import { areaLike } from '../phrase';

export default areaLike<typeof english>()({
  dragon: 'Giao Long',
  dragonPlace: 'Vực Giao Long',
  dragonEntry: 'Vượt Điện Vọng Chuông',
  dragon_lead: 'Theo dõi vệt nước, gọi chỗ nó trồi lên và khe hở của lũ.',
  dragon_blade: 'Bám sát đầu rồng, dồn đòn khi nó đuối sức.',
  dragon_cover: 'Đứng gần đầu rồng, đỡ cú đớp cho cả đội.',
  dragonPeril: 'Lũ dâng hai đợt, khe đợt sau nằm chỗ khác.',
  dragonOmen: 'Rồng lặn thì không gì chạm tới. Vệt nước chỉ chỗ nó trồi lên. Lũ là bức tường nước có một khe hở.',

  /** While nothing reaches him, in the corner where the goal stands. */
  wait: 'Chờ thời cơ',

  dragonWater: 'Nhìn mặt nước, vệt nước chỉ chỗ nó trồi lên.',
  dragonSwims: 'Nó bơi quanh sân. Đuổi theo hoặc chờ nó tới.',
  dragonBites: 'Đỡ hoặc né cú đớp.',
  dragonOpen: 'Đầu rồng nằm đó. Tấn công!',
  dragonCoils: 'Nó đang quây vòng. Đừng đứng trên thân rồng.',
  dragonRolls: 'Rời khỏi thân rồng, vào trong hoặc ra ngoài vòng.',
  dragonDives: 'Dưới nước không gì chạm tới nó. Theo dõi vệt nước.',
  dragonBursts: 'Nó sắp trồi lên. Rời vòng đỏ!',
  dragonSpent: 'Nó đuối sức. Tấn công!',
  dragonRoars: 'Giao Long nổi giận. Đánh khi nó gầm.',
  dragonCalls: 'Nó sắp gọi lũ. Tìm khe hở.',
  dragonFlood: 'Vào khe hở, hoặc lướt xuyên lũ.',
});
