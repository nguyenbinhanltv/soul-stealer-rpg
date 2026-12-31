import type english from '../en/vows';
import { areaLike } from '../phrase';
import names from './glossary';

export default areaLike<typeof english>()({
  about: 'Vào Tháp với luật khắc nghiệt ngay từ tầng 1. Chọn một, hai hoặc ba luật.',
  shut: 'Mở khi bạn vượt qua tầng {floor}, bằng lớp nào cũng được.',
  shutShort: 'cần vượt tầng {floor}',
  open: 'luật khắc nghiệt',
  rules: { other: '{n} luật' },
  counts: `Có bảng xếp hạng riêng theo lớp và số luật, không tính vào bảng thường hay mùa. Nhiệm vụ ngày, ${names.book} và ${names.ash} vẫn tính như thường.`,
  none: 'Chưa chọn luật nào thì bạn vào Tháp như thường.',
  boards: 'Bảng xếp hạng riêng',
});
