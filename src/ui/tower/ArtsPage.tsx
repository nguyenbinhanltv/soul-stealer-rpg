/** Phổ: the blades he carries and what they are good against, how they fly, what the next run begins with, and the school. */
import { useState } from 'react';
import { ARMS, BLADES, FORMATION_ORDER, FORMATIONS, MAX_BLADES, MAX_TIER, RELICS } from '../../game/config';
import { marksIn, openWith } from '../../engine/arms';
import { useT } from '../../i18n/useT';
import { schoolEnabled } from '../../storage/school';
import { glossOf, halvesOf, roman } from '../format';
import type { Stop } from '../hub/way';
import { ArmsAhead, ArmsChoice } from '../parts/ArmsChoice';
import { BladeGlyph } from '../parts/BladeGlyph';
import { Choice } from '../parts/Choice';
import { Counters } from '../parts/Counters';
import { School } from '../parts/School';
import { SwordOnly } from '../parts/SwordOnly';
import { FAMILY, preyOf } from '../screens/Record';
import { looks } from '../crafts';
import type { Look } from '../crafts/look';
import { Icon } from '../parts/icons';
import { useHud, type GameCommands, type HudBlade } from '../store';
import { useVoice } from '../voice';
import type { Place } from './place';
import { Tabs, type Tab } from './Tabs';

/** The blade he has picked out of the fan: what it is good against, and what it has awakened to. */
function Blade({ archetype, tier }: HudBlade) {
  const t = useT('tower');
  const { name } = BLADES[archetype];
  return (
    <div className="page-blade">
      <p className="page-gift__name">
        <span className="display" lang="vi">
          {name}
        </span>{' '}
        <span className="display">{roman(tier)}</span> <span className="page-soft">{glossOf(name, t(FAMILY[archetype]))}</span>
      </p>
      <p>{t(`notices.${archetype}Counters`)}</p>
      <p className="page-soft">
        {t('record.undoes')}: {preyOf(t, archetype).join(', ')}
      </p>
      {tier === MAX_TIER && (
        <p className="page-blade__relic">
          <b lang="vi">{RELICS[archetype].name}</b> {t(`notices.${archetype}Awake`)}
        </p>
      )}
    </div>
  );
}

function Fan() {
  const t = useT('tower');
  const blades = useHud((s) => s.blades);
  const [picked, pick] = useState<number | null>(null);
  const shown = blades.find(({ id }) => id === picked) ?? blades[0];
  return (
    <section className="settings__part">
      <h3 className="menu__label">{t('pages.carried')}</h3>
      {shown ? (
        <>
          <div className="page-fan" role="group" aria-label={t('pages.carried')}>
            {Array.from({ length: MAX_BLADES }, (_, i) => {
              const blade = blades[i];
              if (!blade) return <span key={i} className="page-fan__slot" data-empty role="img" aria-label={t('fight.empty')} />;
              const { id, archetype, tier } = blade;
              return (
                <button key={i} type="button" className="page-fan__slot" data-awake={tier === MAX_TIER} aria-pressed={id === shown.id} aria-label={`${t(FAMILY[archetype])} ${roman(tier)}`} onClick={() => pick(id)}>
                  <BladeGlyph archetype={archetype} tier={tier} />
                  <span className="display">{roman(tier)}</span>
                </button>
              );
            })}
          </div>
          <Blade {...shown} />
        </>
      ) : (
        <p>{t('pages.noBlades')}</p>
      )}
      <p className="settings__hint">{t('pages.merge')}</p>
    </section>
  );
}

function Formation({ game }: { game: GameCommands }) {
  const t = useT('tower');
  const formation = useHud((s) => s.formation);
  return (
    <section className="settings__part">
      <h3 className="menu__label">{t('glossary.formation')}</h3>
      <Choice
        label={t('glossary.formation')}
        className="choice--words"
        options={FORMATION_ORDER.map((value) => ({ value, name: t(`practice.${value}`), content: <span lang="vi">{FORMATIONS[value].name}</span> }))}
        value={formation}
        onChange={(id) => game.setFormation(id)}
      />
      <p>{t(`notices.${formation}`)}</p>
      <p className="settings__hint">{t('pages.formationRule')}</p>
    </section>
  );
}

function Arms({ game }: { game: GameCommands }) {
  const t = useT('tower');
  const arms = useHud((s) => s.arms);
  const chooses = useHud((s) => openWith(marksIn(s.duels)).length > 1);
  return (
    <section className="settings__part">
      <h3 className="menu__label">{t('pages.nextArms')}</h3>
      {chooses ? (
        <ArmsChoice onChange={(arms) => game.setArms(arms)} />
      ) : (
        <p>
          <span lang="vi">{ARMS[arms].name}</span>. {t(`arms.${arms}`)}
        </p>
      )}
      <ArmsAhead />
    </section>
  );
}

/** What whoever has no blades fights with instead, as the page of techniques in the open world tells it. */
function Skills({ look: { skills } }: { look: Look }) {
  const t = useVoice();
  return (
    <section className="settings__part">
      <h3 className="menu__label">{t('fight.skills')}</h3>
      <ul className="page-gifts">
        {Object.entries(skills).map(([id, skill]) => {
          if (skill!.former) return;
          const [name, meaning] = halvesOf(t(skill!.name));
          return (
            <li key={id} className="page-gift">
              <Icon name={skill!.icon} brushed />
              <div>
                <p className="page-gift__name">
                  <span className="display" lang="vi">
                    {name}
                  </span>{' '}
                  <span className="page-soft">{meaning}</span>
                </p>
                <p>{t(skill!.says)}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Carried({ game, place }: { game: GameCommands; place: Place }) {
  return (
    <>
      {place !== 'title' && <Fan />}
      {place === 'run' && <Formation game={game} />}
      <section className="settings__part">
        <Counters />
      </section>
      <Arms game={game} />
    </>
  );
}

const Techniques = ({ look }: { look: Look }) => (
  <>
    <Skills look={look} />
    <section className="settings__part">
      <Counters />
    </section>
  </>
);

function SchoolTab({ game, place }: { game: GameCommands; place: Place }) {
  const t = useT('tower');
  const biome = useHud((s) => s.biome);
  return (
    <>
      {place === 'run' && <p className="settings__hint">{t('pages.ends')}</p>}
      <SwordOnly fight />
      <School game={game} biome={biome} />
    </>
  );
}

export function ArtsPage({ at, game, place }: { at: Stop<string>; game: GameCommands; place: Place }) {
  const t = useT('tower');
  const look = useHud((s) => s.hand.calling && looks[s.hand.calling]);
  const blades: Tab = look ? ['blades', t('fight.skills'), () => <Techniques look={look} />] : ['blades', t('pages.blades'), () => <Carried game={game} place={place} />];
  if (!schoolEnabled()) return blades[2]();
  return <Tabs at={at} label={t('hub.arts')} tabs={[blades, ['school', t('glossary.school'), () => <SchoolTab game={game} place={place} />]]} />;
}
