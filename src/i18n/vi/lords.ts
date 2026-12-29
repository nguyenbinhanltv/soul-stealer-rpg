import type english from '../en/lords';
import { areaLike } from '../phrase';

export default areaLike<typeof english>()({
  dragon: 'Giao Long',
  dragonPlace: 'Vực Rồng',
  dragonEntry: 'Vượt Điện Vọng Chuông',
  dragon_lead: 'Theo dõi vệt nước, gọi chỗ nó trồi lên và khe hở của lũ.',
  dragon_blade: 'Bám sát đầu rồng, dồn đòn khi nó đuối sức.',
  dragon_cover: 'Đứng gần đầu rồng, đỡ cú đớp cho cả đội.',
  dragonPeril: 'Lũ dâng hai đợt, khe đợt sau nằm chỗ khác.',
  dragonOmen: 'Rồng lặn thì không gì chạm tới. Vệt nước chỉ chỗ nó trồi lên. Lũ là bức tường nước có một khe hở.',

  giant: 'Vạn Cốt',
  giantPlace: 'Đồi Xương',
  giantEntry: 'Vượt Vực Rồng',
  giant_lead: 'Đứng xa hắn để dụ tay đánh xuống chỗ trống.',
  giant_blade: 'Dồn đòn vào bàn tay vừa đánh, trước khi nó rút về.',
  giant_cover: 'Đỡ bàn tay giáng và cánh tay quét cho cả đội.',
  giantPeril: 'Bàn tay đang hở quặp lại một lần trước khi rút về.',
  giantOmen: 'Nó đứng yên một chỗ, không gì chạm tới. Chỉ bàn tay vừa đánh mới hở, cho tới khi rút về.',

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

  giantWaits: 'Nó không rời chỗ. Chờ bàn tay đánh xuống.',
  giantPalm: 'Tay nó giáng xuống. Đỡ, hoặc rời vòng đỏ.',
  giantDig: 'Tay nó chui lên từ dưới đất. Rời vòng đỏ!',
  giantSweep: 'Cánh tay quét ngang. Đỡ, hoặc lướt xuyên qua.',
  giantClap: 'Hai tay sắp vỗ vào nhau. Rời dải đỏ!',
  giantGnaw: 'Nó cúi xuống cắn. Đỡ, hoặc lùi ra.',
  giantOpen: 'Bàn tay nằm đó. Tấn công!',
  giantBites: 'Đầu nó nằm đó. Tấn công!',
  giantShuts: 'Bàn tay quặp lại! Đỡ, hoặc lùi ra.',
  giantRoars: 'Vạn Cốt nổi giận, đòn này nối đòn kia.',
  giantCalls: 'Nó gọi xương dưới đất lên.',
  giantCage: 'Lồng xương khép lại. Ra theo khe hở.',
  giantBows: 'Nó kiệt sức, đầu gục xuống. Tấn công!',
});
