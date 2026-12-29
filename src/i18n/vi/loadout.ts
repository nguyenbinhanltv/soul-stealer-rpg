import type english from '../en/loadout';
import { areaLike } from '../phrase.ts';

export default areaLike<typeof english>()({
  // The book of skills
  gear: 'Trang bị',
  ink: 'Nét mực',
  store: 'Kho bến',
});
