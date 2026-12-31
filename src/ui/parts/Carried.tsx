/** The character of the open world, for the screens that only show it: who it is, and what it has on it. */
import type { Say } from '../../i18n';
import type { Traveler, Worn } from '../../net/account';
import { countIn } from '../format';
import { Coin } from '../lobby/Coin';
import { stageOf } from '../lobby/doors';
import { realmName } from '../lobby/realm';
import { Figures } from '../tower/Figures';

const levelOf = ({ level }: Worn) => (level > 0 ? ` +${level}` : '');
/** Each class has its own word for what it fights with. The charms are the same for all. */
function weaponOf(t: Say, { calling = 'sword', carried }: Traveler): string {
  const { model } = carried!.weapon;
  return model === 'reed' || model === 'sun' || model === 'mist' ? t(`gear.${calling}-${model}`, { level: levelOf(carried!.weapon) }) : '';
}
function charmOf(t: Say, { carried }: Traveler): string {
  const { model } = carried!.charm;
  return model === 'cord' || model === 'coal' || model === 'pearl' ? t(`gear.${model}`, { level: levelOf(carried!.charm) }) : '';
}

/** Might, gear, coins and ash, each under its name. What the server does not count is left out. */
export function figuresOf(t: Say, who: Traveler): (readonly [label: string, value: string])[] {
  const { might, coins, ash } = who.carried!;
  return [
    ...(might === undefined ? [] : [[t('glossary.power'), countIn(t, might)] as const]),
    [t('arena.weapon'), weaponOf(t, who)],
    [t('arena.charm'), charmOf(t, who)],
    ...(coins === undefined ? [] : [[t('saves.coins'), countIn(t, coins)] as const]),
    [t('glossary.ash'), countIn(t, ash)],
  ];
}

/** On the page of the character: the portrait, the name, the realm, and all of that. */
export function Character({ t, who }: { t: Say; who: Traveler }) {
  const at = stageOf(who);
  return (
    <section className="settings__part">
      <h3 className="menu__label">{t('saves.character')}</h3>
      <div className="page-who">
        <Coin calling={who.calling} body={who.body} />
        <div>
          <bdi className="page-who__name display">{who.name}</bdi>
          <p className="page-soft">
            {t(`glossary.${who.calling ?? 'sword'}`)}
            {at && `, ${realmName(t, at)}`}
          </p>
        </div>
      </div>
      <Figures rows={figuresOf(t, who)} />
      <p>{t('saves.standard')}</p>
    </section>
  );
}

/** What a name means stands behind it in brackets. A narrow phone leaves that to the page of the character. */
function Named({ children }: { children: string }) {
  const at = children.indexOf(' (');
  if (at < 0) return children;
  return (
    <>
      {children.slice(0, at)}
      <span className="lobby__means">{children.slice(at)}</span>
    </>
  );
}

/** The same in the lobby, where name and portrait stand in the corner already. */
export function Belongings({ t, who }: { t: Say; who: Traveler }) {
  // These two go without their names where there is little room.
  const worn: string[] = [t('arena.weapon'), t('arena.charm')];
  return (
    <div className="lobby__carried">
      <dl>
        {figuresOf(t, who).map(([label, value]) => (
          <div key={label} data-worn={worn.includes(label) || undefined}>
            <dt>{label}</dt>
            <dd>
              <Named>{value}</Named>
            </dd>
          </div>
        ))}
      </dl>
      <p className="lobby__note">{t('saves.standard')}</p>
    </div>
  );
}
