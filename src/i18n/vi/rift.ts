import type english from '../en/rift';
import { areaLike } from '../phrase.ts';

export default areaLike<typeof english>()({
  opens: 'Khe nứt mở tại {place} · 60 giây',
  opensLake: 'Khe nứt mở trên Băng Hồ · 60 giây',
  prize: 'Khe nứt {n}/{all}',

  open: 'Khe nứt · {n} giây',
  bar: 'Tới phần thưởng kế tiếp',
  next: 'Sắp được: {prize}',
  foes: { other: 'Còn {n} quái' },
  over: 'Khe nứt đã khép',
  won: { other: 'Đã nhận {n} phần thưởng' },
  none: 'Lần sau hãy góp sức hạ vài con để có phần',
});
