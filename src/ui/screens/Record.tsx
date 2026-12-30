/** Vạn Hồn Lục, the Record of Ten Thousand Souls: everybody he has met and every blade he has forged, to be turned about and looked at. */
import { useEffect, useRef, type ReactNode } from 'react';
import { carriesBlades } from '../../engine/calling';
import { countMarks, marksOf } from '../../engine/duels';
import { FAMILIES, isKnown, KINDS } from '../../engine/souls';
import { BLADES, FIRST_MET, GUARD, isLord, MAX_TIER, RECORD, RELICS, UNDOING } from '../../game/config';
import type { BladeArchetype, BladeTier, EnemyKind, Exhibit } from '../../game/types';
import type { Say } from '../../i18n';
import { useT } from '../../i18n/useT';
import { countIn, glossOf, pointed, roman, stopwatch } from '../format';
import { useFocusWhen } from '../hooks';
import { ArmsAhead } from '../parts/ArmsChoice';
import { BladeGlyph } from '../parts/BladeGlyph';
import { Button } from '../parts/Button';
import { Laurels } from '../parts/Laurels';
import { SwordOnly } from '../parts/SwordOnly';
import { Turntable } from '../parts/Turntable';
import { useHud, type GameCommands } from '../store';
import { Menu, type MenuScreenProps } from './Menu';
import { calledWithin, nameOf, PAGES } from './pages';

const TIERS = Array.from({ length: MAX_TIER }, (_, i) => (i + 1) as BladeTier);

/** What a family of blades is called where the names of the rules would say nothing. */
export const FAMILY = { slash: 'glossary.moonSabre', pierce: 'glossary.thunderSword', crush: 'glossary.mountainBreaker' } as const;

export const preyOf = (t: Say, family: BladeArchetype) => KINDS.filter((kind) => UNDOING[kind].by === family).map((kind) => calledWithin(t, kind));

/** How many of the three marks he has earned in duels with somebody. */
export const Tally = ({ t, shown }: { t: Say; shown: number }) =>
  shown > 0 && (
    <span className="record__tally" role="img" aria-label={t('record.marks', { n: shown })}>
      {Array.from({ length: 3 }, (_, i) => (
        <i key={i} data-on={i < shown} />
      ))}
    </span>
  );

/** All there is to be found, whether he has found it or not. */
function Contents({ game }: { game: GameCommands }) {
  const t = useT('tower');
  const souls = useHud((s) => s.souls);
  const page = useHud((s) => s.page);
  const duels = useHud((s) => s.duels);
  const read = (next: Exhibit) => () => game.readPage(next);
  return (
    <nav className="record__contents" aria-label={t('record.pages')}>
      <ul className="record__foes">
        {KINDS.map((kind) => {
          const next: Exhibit = { sort: 'foe', kind };
          const known = isKnown(souls, next);
          const { name } = PAGES[kind];
          return (
            <li key={kind}>
              <button type="button" className="record__entry" data-known={known} aria-current={page.sort === 'foe' && page.kind === kind ? 'page' : undefined} onClick={read(next)}>
                <span className="lozenge" data-on={known} />
                <span className="record__name display" lang="vi">
                  {name}
                </span>
                <span className="record__meaning">{known ? glossOf(name, nameOf(t, kind)) : t('record.unmet')}</span>
                <Tally t={t} shown={countMarks(marksOf(duels, kind))} />
              </button>
            </li>
          );
        })}
      </ul>
      <ul className="record__blades">
        {FAMILIES.map((family) => (
          <li key={family} className="record__family" role="group" aria-label={t(FAMILY[family])}>
            <BladeGlyph archetype={family} tier={(page.sort === 'blade' && page.archetype === family ? page.tier : souls.blades[family] || 1) as BladeTier} />
            {TIERS.map((tier) => {
              const next: Exhibit = { sort: 'blade', archetype: family, tier };
              const known = isKnown(souls, next);
              const name = `${t(FAMILY[family])} ${roman(tier)}`;
              const here = page.sort === 'blade' && page.archetype === family && page.tier === tier;
              return (
                <button key={tier} type="button" className="record__tier display" data-known={known} data-awake={known && tier === MAX_TIER} aria-current={here ? 'page' : undefined} aria-label={known ? name : t('record.unforged', { blade: name })} onClick={read(next)}>
                  {roman(tier)}
                </button>
              );
            })}
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** What a name means, where the language he reads does not say it already. */
const Meaning = ({ of, name }: { of: string; name: string }) => {
  const meaning = glossOf(name, of);
  return meaning && <p className="record__sub display-italic">{meaning}</p>;
};

/** All there is to say about a foe below its name. What can be done with it stands in between. */
export function FoeText({ kind, children }: { kind: EnemyKind; children?: ReactNode }) {
  const t = useT('tower');
  const felled = useHud((s) => s.souls.foes[kind]);
  const duels = useHud((s) => s.duels);
  const best = duels[kind];
  const { by } = UNDOING[kind];
  return (
    <>
      <p className="record__tale">{t(`tales.${kind}Tale`)}</p>
      {felled !== undefined ? (
        <>
          <p className="record__advice">{t(`tales.${kind}Advice`)}</p>
          {isLord(kind) && (
            <p className="record__advice record__service">
              {t('record.service')} <span lang="vi">{GUARD[kind].name}</span>
            </p>
          )}
          <dl className="record__facts">
            <div>
              <dt className="menu__label">{t('record.felled')}</dt>
              <dd className="display">{countIn(t, felled)}</dd>
            </div>
            <div>
              <dt className="menu__label">{t('record.undoneBy')}</dt>
              <dd className="display">{t(by ? FAMILY[by] : 'record.onlyYou')}</dd>
            </div>
            {best && (
              <div>
                <dt className="menu__label">{t('record.bestDuel')}</dt>
                <dd className="display">{pointed(t, stopwatch(best.time))}</dd>
              </div>
            )}
          </dl>
          {children}
          <Laurels kind={kind} marks={marksOf(duels, kind)} />
          <ArmsAhead />
        </>
      ) : (
        <p className="record__advice">{t('record.heard', { floor: FIRST_MET[kind] })}</p>
      )}
    </>
  );
}

function FoePage({ kind, game }: { kind: EnemyKind; game: GameCommands }) {
  const t = useT('tower');
  const acting = useHud((s) => s.acting);
  const { name } = PAGES[kind];
  return (
    <>
      <h3 className="record__title display" lang="vi">
        {name}
      </h3>
      <Meaning name={name} of={nameOf(t, kind)} />
      <FoeText kind={kind}>
        <div className="record__acts">
          <Button onClick={() => game.perform(!acting)}>{t(acting ? 'record.hold' : 'record.show')}</Button>
          <Button onClick={() => game.duel(kind)}>{t('record.duel')}</Button>
        </div>
        <SwordOnly fight />
      </FoeText>
    </>
  );
}

/** The same for a blade at one of its tiers. */
export function BladeText({ archetype, tier }: { archetype: BladeArchetype; tier: BladeTier }) {
  const t = useT('tower');
  const best = useHud((s) => s.souls.blades[archetype]);
  const divine = tier === MAX_TIER;
  return (
    <>
      {best >= tier ? (
        <>
          <p className="record__tale">{t(`notices.${archetype}Counters`)}.</p>
          {divine && (
            <p className="record__advice record__advice--divine">
              <b className="display" lang="vi">
                {RELICS[archetype].name}
              </b>{' '}
              {t(`notices.${archetype}Awake`)}.
            </p>
          )}
          <dl className="record__facts">
            <div>
              <dt className="menu__label">{t('record.undoes')}</dt>
              <dd className="record__prey">{preyOf(t, archetype).join(', ')}</dd>
            </div>
          </dl>
        </>
      ) : (
        <p className="record__advice">{t('record.forge', { from: roman(tier > 1 ? tier - 1 : 1), to: roman(tier > 1 ? tier : 2) })}</p>
      )}
    </>
  );
}

function BladePage({ archetype, tier }: { archetype: BladeArchetype; tier: BladeTier }) {
  const t = useT('tower');
  const { name } = BLADES[archetype];
  return (
    <>
      <h3 className="record__title display" lang="vi">
        {name} <span className="record__rank">{roman(tier)}</span>
      </h3>
      <Meaning name={name} of={t(FAMILY[archetype])} />
      <SwordOnly />
      <BladeText archetype={archetype} tier={tier} />
    </>
  );
}

/** How much of the book he has found. Whoever carries no blades does not lack any. */
export function useFound(): { now: number; all: number } {
  const armed = useHud((s) => carriesBlades(s.calling));
  const met = useHud((s) => Object.keys(s.souls.foes).length);
  const forged = useHud((s) => FAMILIES.reduce((sum, family) => sum + s.souls.blades[family], 0));
  return armed ? { now: met + forged, all: KINDS.length + FAMILIES.length * MAX_TIER } : { now: met, all: KINDS.length };
}

export function Record({ game, open, touch }: MenuScreenProps<GameCommands>) {
  const t = useT('tower');
  const close = useRef<HTMLButtonElement>(null);
  const page = useHud((s) => s.page);
  const { now, all } = useFound();
  useFocusWhen(open, close);
  useEffect(() => {
    if (!open) return;
    const leave = (event: KeyboardEvent) => event.key === 'Escape' && game.closeRecord();
    window.addEventListener('keydown', leave);
    return () => window.removeEventListener('keydown', leave);
  }, [open, game]);

  return (
    <Menu className="record" labelledBy="record-title" open={open}>
      <Turntable game={game} />
      <header className="record__head">
        <h2 id="record-title" className="menu__title display" lang="vi">
          {RECORD.name}
        </h2>
        <p className="record__motto display-italic">
          {t('record.found', { title: t('record.title'), now, all })}
        </p>
      </header>
      <Contents game={game} />
      <article className="record__page" aria-live="polite">
        {page.sort === 'foe' ? <FoePage kind={page.kind} game={game} /> : <BladePage archetype={page.archetype} tier={page.tier} />}
      </article>
      <div className="record__close">
        <Button ref={close} primary hint={touch ? undefined : 'Esc'} onClick={() => game.closeRecord()}>
          {t('common.back')}
        </Button>
      </div>
    </Menu>
  );
}
