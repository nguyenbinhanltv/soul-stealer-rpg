import type english from '../en/gifts';
import { areaLike } from '../phrase';
import names from './glossary';

export default areaLike<typeof english>()({
  list: 'Phước lành',
  bonds: 'Hai đóa sen sinh đôi',

  gale: 'Bước chân gió',
  galeFirst: 'Cú lướt chém mọi kẻ trên đường đi',
  galeAgain: 'Cú lướt chém sâu hơn và hồi nhanh hơn',
  thunder: 'Dấu ấn sấm sét',
  thunderFirst: 'Đòn chí mạng phóng sét sang một địch khác',
  thunderAgain: 'Sét lan thêm một địch nữa',
  moons: 'Ba vầng trăng',
  moonsFirst: 'Hai vầng khuyết nhỏ bay cạnh vầng lớn',
  moonsAgain: 'Hai vầng khuyết nhỏ chém sâu hơn',
  mirror: 'Tấm gương trong',
  mirrorFirst: 'Tĩnh Thủy kéo dài hơn và trở lại sớm hơn',
  mirrorAgain: 'Tĩnh Thủy kéo dài hơn và trở lại sớm hơn',
  ember: 'Lửa của hồn',
  emberFirst: 'Nhiệt tăng nhanh hơn và nguội chậm hơn',
  emberAgain: 'Nhiệt tăng nhanh hơn và nguội chậm hơn',
  lotus: 'Sen máu',
  lotusFirst: `Hồn hồi ${names.health} gần gấp đôi`,
  lotusAgain: `Hồn hồi ${names.health} nhiều hơn nữa`,
  swords: 'Điều khiển kiếm',
  swordsFirst: 'Phi kiếm chém sâu hơn và hồi nhanh hơn',
  swordsAgain: 'Phi kiếm chém sâu hơn và hồi nhanh hơn',
  bones: 'Xương sắt',
  bonesFirst: `Thêm ${names.health}, và mọi đòn đều bớt đau`,
  bonesAgain: `Thêm ${names.health}, và mọi đòn đều bớt đau`,

  storm: 'Cú lướt gọi sét xuống kẻ đầu tiên nó chém',
  moonlit: 'Phi kiếm bay cùng vầng khuyết mà không tốn gì',
  tide: 'Tĩnh Thủy khơi nhiệt lên và giữ cho nhiệt không tắt',
  mail: `${names.health} hồi quá mức đầy sẽ thành giáp`,

  soulless: 'Cắt đứt hồn',
  soullessGives: 'Mọi đòn chém sâu hơn hẳn',
  soullessTakes: `Hồn hầu như không hồi ${names.health}`,
  frail: 'Coi nhẹ mạng sống',
  frailGives: 'Chém, lướt và phi kiếm đều nhanh hơn',
  frailTakes: `Mất một phần ba ${names.health}`,
  hunted: 'Gọi ma tới',
  huntedGives: 'Hồn tính gấp đôi cho phi kiếm',
  huntedTakes: 'Địch nhanh hơn và đánh đau hơn',
});
