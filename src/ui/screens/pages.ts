/** What the Record of Ten Thousand Souls calls each foe. The names are the same in every language, and `tales` has what there is to say about them. */
import type { Say } from '../../i18n';
import type { Bane, EnemyKind } from '../../game/types';

export const PAGES: Record<EnemyKind, { name: string }> = {
  husk: { name: 'Thủy Thi' },
  wisp: { name: 'Ma Trơi' },
  kasa: { name: 'Ô Quỷ' },
  brute: { name: 'Thạch Quỷ' },
  gate: { name: 'Quỷ Môn' },
  warden: { name: 'Thạch Đăng Vệ' },
  toad: { name: 'Thiềm Thừ' },
  spider: { name: 'Nhện Tinh' },
  mada: { name: 'Ma Da' },
  rival: { name: 'Tâm Ma' },
  dragon: { name: 'Giao Long' },
  giant: { name: 'Vạn Cốt' },
  fox: { name: 'Cửu Vĩ Hồ' },
};

const isThing = (bane: Bane): bane is Exclude<Bane, EnemyKind> => !Object.hasOwn(PAGES, bane);

/** Whatever can hurt him, in a word or two. */
export const nameOf = (t: Say, bane: Bane): string => (isThing(bane) ? t(`tales.${bane}`) : t(`foes.${bane}`));
