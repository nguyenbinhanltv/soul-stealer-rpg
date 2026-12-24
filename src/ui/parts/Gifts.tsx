/**
 * Every blessing of this run with its level: signs alone during play, with
 * names in the menus, and there with what twins have woken together.
 */
import { BLESSINGS, BOND, BOND_ORDER, BONDS } from '../../game/config';
import { roman } from '../format';
import { useHud } from '../store';
import { Emblem } from './Emblem';

export function Gifts({ named = false }: { named?: boolean }) {
  const gifts = useHud((s) => s.gifts);
  if (gifts.length === 0) return null;
  const awake = BOND_ORDER.filter((id) => gifts.some(({ bond }) => bond === id));
  return (
    <>
      <ul className={named ? 'gifts gifts--named' : 'gifts'} aria-label="Blessings">
        {gifts.map(({ blessing, level, bond }) => (
          <li key={blessing} className="gift" data-bond={bond ? (BONDS[bond].pair[0] === blessing ? 'first' : 'second') : undefined}>
            <Emblem blessing={blessing} />
            <span className={named ? 'gift__name display' : 'sr-only'} lang="vi">
              {BLESSINGS[blessing].name}
            </span>
            <span className="gift__level display">{roman(level)}</span>
          </li>
        ))}
      </ul>
      {named && awake.length > 0 && (
        <ul className="bonds" aria-label={BOND.meaning}>
          {awake.map((id) => (
            <li key={id}>
              <span className="bonds__name display" lang="vi">
                {BONDS[id].name}
              </span>
              {BONDS[id].effect}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
