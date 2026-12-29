import type english from '../en/tales';
import { areaLike } from '../phrase';
import names from './glossary';

export default areaLike<typeof english>()({
  huskTale: 'Mặt hồ giữ họ lâu đến mức họ quên cả tên mình. Chỉ cơn đói là họ chưa quên.',
  huskAdvice: 'Nó cào mọi thứ trước mặt. Một con thì chậm. Năm con thì không.',
  wispTale: 'Một chiếc đèn giấy thả trên nước cho người chết. Một người đã dọn vào ở.',
  wispAdvice: 'Nó giữ khoảng cách và phun lửa chậm. Chém đúng lúc lửa tới, lửa sẽ bay ngược lại.',
  kasaTale: 'Bị bỏ ngoài mưa cả trăm năm, đến khi nó tự học được cách nhảy về nhà.',
  kasaAdvice: 'Nó lướt dọc dải sáng như một lưỡi kiếm xoay. Đứng trước đèn đá rồi bước sang bên, nó sẽ choáng.',
  bruteTale: 'Xưa nó canh một ngôi chùa. Chùa không còn, mà chẳng ai bảo nó thôi.',
  bruteAdvice: 'Cú nện của nó đẩy một vòng nước lan ra: lướt xuyên qua. Khi đá trên người nó đã nứt, mọi đòn ăn sâu hơn.',
  gateTale: 'Nơi nào đủ nhiều người chết đuối, nó mọc lên ở đó. Nó mở từ phía bên kia.',
  gateAdvice: 'Đánh khi cửa đang mở. Nó giữ hồn của mọi kẻ nó thả ra, và trả lại hết khi đổ xuống.',
  wardenTale: 'Những cây đèn đá quanh hồ là phiên canh của nó. Nó thắp đèn cho bốn mùa, chưa bao giờ cho người sống.',
  wardenAdvice: 'Nó bổ hai nhát liền, và nhảy theo kẻ bỏ chạy. Khi đèn hóa đỏ, nó gọi sức mạnh của mùa mình canh.',
  toadTale: 'Nó rơi từ mặt trăng xuống, trên lưng có bảy ngôi sao, và đến giờ vẫn chỉ ăn thứ biết sáng.',
  toadAdvice: 'Nó đớp hồn rơi rồi chạy mất. Hạ nó trước khi nó tiêu hết, hồn sẽ trở lại kèm cả lãi.',
  spiderTale: 'Xưa bà may phục trang cho một rạp hát nay đã chìm. Mặt nạ trên lưng là chiếc cuối cùng bà khâu.',
  spiderAdvice: `${names.thunderSword} mắc vào tơ của bà. Chém tơ, thanh kiếm mắc trong đó sẽ bay vào bà. ${names.mountainBreaker} bay qua trên tơ và đập vỡ mai.`,
  madaTale: 'Ai chết đuối ở đây chỉ được đi khi có người khác thế chỗ.',
  madaAdvice: 'Dưới nước, không kiếm nào chạm tới nó. Khi nó nắm chân bạn, hãy lướt: bạn giật ra được và kéo nó lên theo.',
  rivalTale: 'Nó đã nhìn bạn từ dưới nước trong mọi trận đánh, và nó đã học được.',
  rivalAdvice: 'Nó chém ba nhát liền, rồi gọi kiếm bay về xuyên qua lưng bạn. Sau mỗi lần ra đòn, nó để hở.',
  dragonTale: 'Xưa nó là một con cá chép. Nó vẫn đợi trận lũ sẽ đưa nó ra biển.',
  dragonAdvice: 'Dưới nước, không gì chạm được nó. Khi nó gọi lũ, tìm khe hở trong mỗi bức tường nước.',
  giantTale: 'Một tướng thành danh, vạn bộ xương phơi trắng đồng. Không ai đến chôn, nên họ cùng nhau đứng dậy.',
  giantAdvice: 'Xương sườn của nó gạt mọi thanh kiếm. Đánh vào bàn tay nó vừa đập xuống, hoặc vào đầu. Khi xương khép quanh bạn, chạy tới khe hở.',
  foxTale: 'Người ta đào hồ để dìm động của nàng. Nàng có cả ngàn năm để học nước làm được gì, và nước không giấu nổi gì.',
  foxAdvice: 'Mỗi cái đuôi là một phần chín mạng sống của nàng. Khi sương bày ra nhiều bóng nàng quanh bạn, đánh kẻ có bóng dưới mặt hồ.',

  core: 'Lõi nổ',
  sky: 'Sét',
  bamboo: 'Trúc đổ',
  ferry: 'Lái đò',
  army: 'Âm binh',
});
