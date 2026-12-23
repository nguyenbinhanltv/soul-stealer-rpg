/** Every blessing of this run with its level: signs alone during play, with names in the menus. */
import { BLESSINGS } from '../../game/config';
import { roman } from '../format';
import { useHud } from '../store';
import { Emblem } from './Emblem';

export function Gifts({ named = false }: { named?: boolean }) {
  const gifts = useHud((s) => s.gifts);
  if (gifts.length === 0) return null;
  return (
    <ul className={named ? 'gifts gifts--named' : 'gifts'} aria-label="Blessings">
      {gifts.map(({ blessing, level }) => (
        <li key={blessing} className="gift">
          <Emblem blessing={blessing} />
          <span className={named ? 'gift__name display' : 'sr-only'} lang="vi">
            {BLESSINGS[blessing].name}
          </span>
          <span className="gift__level display">{roman(level)}</span>
        </li>
      ))}
    </ul>
  );
}
