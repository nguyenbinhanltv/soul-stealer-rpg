/**
 * Every blessing of this run with its level: signs alone during play, with
 * names in the menus, and there with what twins have woken together. What he has
 * sworn comes last, in the colour of danger.
 */
import { BLESSINGS, BONDS, OATH, OATHS } from '../../game/config';
import type { BondId } from '../../game/types';
import { roman } from '../format';
import { useHud } from '../store';
import { useVoice } from '../voice';
import { Emblem } from './Emblem';

export function Gifts({ named = false }: { named?: boolean }) {
  const t = useVoice();
  const gifts = useHud((s) => s.gifts);
  const oath = useHud((s) => s.oath);
  const vows = useHud((s) => s.sworn);
  const sworn = oath ? [...vows, oath] : vows;
  if (gifts.length === 0 && !sworn.length) return null;
  const awake = [...new Set(gifts.flatMap(({ bond }): BondId[] => (bond ? [bond] : [])))];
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
        {sworn.map((id) => (
          <li key={id} className="gift gift--oath">
            <Emblem sign={id} />
            <span className={named ? 'gift__name display' : 'sr-only'} lang="vi">
              {OATHS[id].name}
            </span>
          </li>
        ))}
      </ul>
      {named && !!vows.length && (
        <p className="oath">
          <span className="bonds__name display">{t('glossary.vowed')}</span>
          <span className="oath__takes">{vows.map((id) => `${t(`gifts.${id}Vowed`)}.`).join(' ')}</span>
        </p>
      )}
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
