/**
 * Every blessing of this run with its level: signs alone during play, with
 * names in the menus, and there with what twins have woken together. What he has
 * sworn comes last, in the colour of danger.
 */
import { BLESSINGS, BOND_ORDER, BONDS, OATH, OATHS } from '../../game/config';
import { useT } from '../../i18n/useT';
import { roman } from '../format';
import { useHud } from '../store';
import { Emblem } from './Emblem';

export function Gifts({ named = false }: { named?: boolean }) {
  const t = useT('tower');
  const gifts = useHud((s) => s.gifts);
  const oath = useHud((s) => s.oath);
  if (gifts.length === 0 && !oath) return null;
  const awake = BOND_ORDER.filter((id) => gifts.some(({ bond }) => bond === id));
  return (
    <>
      <ul className={named ? 'gifts gifts--named' : 'gifts'} aria-label={t('gifts.list')}>
        {gifts.map(({ blessing, level, bond }) => (
          <li key={blessing} className="gift" data-bond={bond ? (BONDS[bond].pair[0] === blessing ? 'first' : 'second') : undefined}>
            <Emblem sign={blessing} />
            <span className={named ? 'gift__name display' : 'sr-only'} lang="vi">
              {BLESSINGS[blessing].name}
            </span>
            <span className="gift__level display">{roman(level)}</span>
          </li>
        ))}
        {oath && (
          <li className="gift gift--oath">
            <Emblem sign={oath} />
            <span className={named ? 'gift__name display' : 'sr-only'} lang="vi">
              {OATHS[oath].name}
            </span>
          </li>
        )}
      </ul>
      {named && oath && (
        <p className="oath">
          <span className="bonds__name display" lang="vi">
            {OATH.name}
          </span>
          {t(`gifts.${oath}Gives`)}. <span className="oath__takes">{t(`gifts.${oath}Takes`)}.</span>
        </p>
      )}
      {named && awake.length > 0 && (
        <ul className="bonds" aria-label={t('gifts.bonds')}>
          {awake.map((id) => (
            <li key={id}>
              <span className="bonds__name display" lang="vi">
                {BONDS[id].name}
              </span>
              {t(`gifts.${id}`)}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
