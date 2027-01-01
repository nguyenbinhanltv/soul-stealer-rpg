/** Who he is in this run: his rank, what his strength has come to, his blessings and who serves him. */
import { marksIn } from '../../engine/arms';
import { carriesBlades } from '../../engine/calling';
import { FAMILIES, KINDS } from '../../engine/souls';
import { heatOf } from '../../engine/worth';
import { accountTower, flags } from '../../flags';
import { ARMS, BLESSINGS, BOND, BONDS, GUARD, MAX_TIER, OATH, OATHS } from '../../game/config';
import { bondOf, twinOf } from '../../game/bonds';
import type { OathId } from '../../game/types';
import { useT } from '../../i18n/useT';
import { clock, countIn, glossOf, percent, pointed, rankAt, rankIn, roman, times } from '../format';
import { useSession } from '../lobby/useSession';
import { Amounts } from '../parts/Amounts';
import { Character } from '../parts/Carried';
import { Emblem } from '../parts/Emblem';
import { Meter } from '../parts/Meter';
import { Ladders } from '../profile/Ladders';
import { meaningOf, PAGES } from '../screens/pages';
import { useHud, type HudGift } from '../store';
import { useVoice } from '../voice';
import { Figures } from './Figures';
import type { Place } from './place';

function Rank() {
  const t = useVoice();
  const index = useHud((s) => s.rank);
  const points = useHud((s) => s.rankPoints);
  const floor = useHud((s) => s.rankFloor);
  const next = useHud((s) => s.rankNext);
  const goal = t('fight.rankGoal', { points: Math.round(next - points), rank: rankAt(t, index + 1) });
  return (
    <div className="page-rank">
      <p className="page-run">
        <span className="page-run__at display" lang="vi">
          {rankAt(t, index)}
        </span>
        <span>{rankIn(t, index)}</span>
      </p>
      <Meter label={t('fight.rankWay')} value={(points - floor) / (next - floor)} text={goal} className="meter--thin" />
      <p className="settings__hint">{goal}</p>
    </div>
  );
}

/** What this run has made of him so far. */
function Strength() {
  const t = useT('tower');
  const health = useHud((s) => t('pages.share', { now: Math.ceil(s.hp), all: s.maxHp }));
  const power = useHud((s) => pointed(t, times(s.power)));
  // In a duel and in a rush there are no floors, only the one he fights in.
  const floor = useHud((s) => (s.duel ? null : countIn(t, s.wave)));
  const kills = useHud((s) => countIn(t, s.kills));
  const lords = useHud((s) => countIn(t, s.bossKills));
  const time = useHud((s) => clock(s.time));
  const fervor = useHud((s) => s.fervor);
  const { damage, speed } = heatOf(fervor);
  return (
    <>
      <Figures
        rows={[
          [t('run.power'), power],
          [t('glossary.health'), health],
          ...(floor ? ([[t('glossary.floor'), floor]] as const) : []),
          [t('run.time'), time],
          [t('run.kills'), kills],
          [t('run.bosses'), lords],
        ]}
      />
      {flags.heat && <p className="settings__hint">{t('pages.heat', { heat: percent(fervor), damage: percent(damage), speed: percent(speed) })}</p>}
    </>
  );
}

/** One blessing with what it does, and what it wakes together with its twin. */
function Gift({ blessing, level, bond, worth = [] }: HudGift) {
  const t = useVoice();
  const { name } = BLESSINGS[blessing];
  const meaning = glossOf(name, t(`gifts.${blessing}`));
  const twin = twinOf(blessing);
  return (
    <li className="page-gift">
      <Emblem sign={blessing} />
      <div>
        <p className="page-gift__name">
          <span className="display" lang="vi">
            {name}
          </span>{' '}
          <span className="display">{roman(level)}</span> <span className="page-soft">{meaning}</span>
        </p>
        <p>{t(level > 1 && !worth.length ? `gifts.${blessing}Again` : `gifts.${blessing}First`)}</p>
        {worth.length > 0 && <Amounts worth={worth} className="page-gift__worth" />}
        {bond ? (
          <p className="page-gift__bond">
            <b lang="vi">{BONDS[bond].name}</b> {t(`gifts.${bond}`)}
          </p>
        ) : (
          level >= BOND.level && <p className="page-soft">{t('pages.twin', { blessing: BLESSINGS[twin].name, effect: t(`gifts.${bondOf(blessing)}`) })}</p>
        )}
      </div>
    </li>
  );
}

/** One that he has sworn, to a black lotus or before he set out. */
function Oath({ oath, vowed }: { oath: OathId; vowed?: boolean }) {
  const t = useVoice();
  return (
    <li className="page-gift page-gift--oath">
      <Emblem sign={oath} />
      <div>
        <p className="page-gift__name">
          <span className="display" lang="vi">
            {vowed ? t('glossary.vowed') : OATH.name}: {OATHS[oath].name}
          </span>
        </p>
        <p>{t(`gifts.${oath}Gives`)}</p>
        <p className="oath__takes">{vowed ? t(`gifts.${oath}Vowed`) : t(`gifts.${oath}Takes`)}</p>
      </div>
    </li>
  );
}

function Gifts() {
  const t = useT('tower');
  const gifts = useHud((s) => s.gifts);
  const oath = useHud((s) => s.oath);
  const vows = useHud((s) => s.sworn);
  const climbs = useHud((s) => !s.duel);
  const none = gifts.length === 0 && !oath && !vows.length;
  // No lotus opens in a duel.
  if (none && !climbs) return null;
  return (
    <section className="settings__part">
      <h3 className="menu__label">{t('gifts.list')}</h3>
      {none ? (
        <p>{t('pages.noGifts')}</p>
      ) : (
        <ul className="page-gifts">
          {gifts.map((gift) => (
            <Gift key={gift.blessing} {...gift} />
          ))}
          {vows.map((id) => (
            <Oath key={id} oath={id} vowed />
          ))}
          {oath && <Oath oath={oath} />}
        </ul>
      )}
    </section>
  );
}

function Servants() {
  const t = useT('tower');
  const lords = useHud((s) => s.lords);
  if (lords.length === 0) return null;
  return (
    <section className="settings__part">
      <h3 className="menu__label">{t('pages.lords')}</h3>
      <ul className="page-gifts">
        {lords.map((kind) => {
          const [{ name }, art] = [PAGES[kind], GUARD[kind].name];
          return (
            <li key={kind} className="page-gift">
              <Emblem sign={kind} />
              <div>
                <p className="page-gift__name">
                  <span className="display" lang="vi">
                    {name}
                  </span>{' '}
                  <span className="page-soft">{meaningOf(t, kind)}</span>
                </p>
                <p>
                  <b lang="vi">{art}</b> <span className="page-soft">{t(`notices.${kind}Serves`)}</span>
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Between two runs he has nothing yet, so here stands what stays from one to the next. */
function Lasting() {
  const t = useT('tower');
  const marks = useHud((s) => marksIn(s.duels));
  const met = useHud((s) => Object.keys(s.souls.foes).length);
  const forged = useHud((s) => FAMILIES.reduce((sum, family) => sum + s.souls.blades[family], 0));
  const arms = useHud((s) => (carriesBlades(s.calling) ? s.arms : null));
  const share = (now: number, all: number) => t('pages.share', { now, all });
  return (
    <>
      <section className="settings__part">
        <Ladders mode="tower" />
        <p>{t('pages.fresh')}</p>
      </section>
      <section className="settings__part">
        <Figures
          rows={[
            [t('pages.souls'), share(met, KINDS.length)],
            // Whoever carries no blades does not lack any.
            ...(arms ? ([[t('pages.forged'), share(forged, FAMILIES.length * MAX_TIER)]] as const) : []),
            [t('pages.marks'), share(marks, 3 * KINDS.length)],
            ...(arms ? ([[t('title.arms'), ARMS[arms].name]] as const) : []),
          ]}
        />
      </section>
    </>
  );
}

/** Whom he plays in the open world. It is only shown here: in the tower everybody has the same strength. */
function Elsewhere() {
  const t = useT('tower');
  const { fighter } = useSession(accountTower).known.session ?? {};
  return fighter?.carried ? <Character t={t} who={fighter} /> : null;
}

export function CharacterPage({ place }: { place: Place }) {
  return (
    <>
      <OfTheTower place={place} />
      {accountTower && <Elsewhere />}
    </>
  );
}

function OfTheTower({ place }: { place: Place }) {
  if (place === 'title') return <Lasting />;
  return (
    <>
      <section className="settings__part">
        <Rank />
        <Strength />
      </section>
      <Gifts />
      <Servants />
    </>
  );
}
