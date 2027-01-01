/** Vạn Hồn Lục in the frame: everybody he has met and every blade he has forged, each of which opens where it stands. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { countMarks, marksOf } from '../../engine/duels';
import { FAMILIES, isKnown, KINDS } from '../../engine/souls';
import { BLADES, MAX_TIER, RECORD } from '../../game/config';
import type { BladeTier, EnemyKind, Exhibit } from '../../game/types';
import { useT } from '../../i18n/useT';
import { glossOf, roman } from '../format';
import { BladeGlyph } from '../parts/BladeGlyph';
import { Button } from '../parts/Button';
import { SwordOnly } from '../parts/SwordOnly';
import { nameOf, PAGES } from '../screens/pages';
import { BladeText, FAMILY, FoeText, Tally, useFound } from '../screens/Record';
import { useHud, type GameCommands } from '../store';
import type { Place } from './place';
import { WorkshopScroll } from './WorkshopScroll';
import { WorkshopChoices } from './WorkshopChoices';

interface TabProps {
  game: GameCommands;
  place: Place;
}

const TIERS = Array.from({ length: MAX_TIER }, (_, i) => (i + 1) as BladeTier);
const same = (a: Exhibit | null, b: Exhibit) => JSON.stringify(a) === JSON.stringify(b);

/** What a line opens to comes into sight with it. */
function Told({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Browsers of today answer with a promise, which React would take for what to do as the line closes.
    ref.current?.scrollIntoView({ block: 'nearest' });
  }, []);
  return (
    <div ref={ref} className="page-told">
      {children}
    </div>
  );
}

/** Before they stand in front of him they are on the pond itself, so that only goes from the lobby, and so does a duel. */
function Meet({ game, kind }: { game: GameCommands; kind: EnemyKind }) {
  const t = useT('tower');
  return (
    <>
      <div className="settings__line">
        <Button onClick={() => game.duel(kind)}>{t('record.duel')}</Button>
        <Button onClick={() => game.openRecord({ sort: 'foe', kind })}>{t('pages.upClose')}</Button>
      </div>
      <SwordOnly fight />
    </>
  );
}

function Foe({ kind, open, turn, game, place }: TabProps & { kind: EnemyKind; open: boolean; turn(): void }) {
  const t = useT('tower');
  const souls = useHud((s) => s.souls);
  const marks = useHud((s) => countMarks(marksOf(s.duels, kind)));
  const known = isKnown(souls, { sort: 'foe', kind });
  const { name } = PAGES[kind];
  return (
    <li>
      <button type="button" className="page-entry" data-known={known} aria-expanded={open} onClick={turn}>
        <span className="page-entry__name display" lang="vi">
          {name}
        </span>
        <span className="page-soft">{known ? glossOf(name, nameOf(t, kind)) : t('record.unmet')}</span>
        <Tally t={t} shown={marks} />
      </button>
      {open && (
        <Told>
          <FoeText kind={kind}>{place === 'title' && <Meet game={game} kind={kind} />}</FoeText>
        </Told>
      )}
    </li>
  );
}

function Blades({ open, turn }: { open: Exhibit | null; turn(page: Exhibit): void }) {
  const t = useT('tower');
  const souls = useHud((s) => s.souls);
  return (
    <ul className="page-entries">
      {FAMILIES.map((family) => (
        <li key={family}>
          <div className="page-family" role="group" aria-label={t(FAMILY[family])}>
            <BladeGlyph archetype={family} tier={(souls.blades[family] || 1) as BladeTier} />
            <span className="page-entry__name display" lang="vi">
              {BLADES[family].name}
            </span>
            {TIERS.map((tier) => {
              const page: Exhibit = { sort: 'blade', archetype: family, tier };
              const known = isKnown(souls, page);
              const name = `${t(FAMILY[family])} ${roman(tier)}`;
              return (
                <button key={tier} type="button" className="page-tier display" data-known={known} data-awake={known && tier === MAX_TIER} aria-expanded={same(open, page)} aria-label={known ? name : t('record.unforged', { blade: name })} onClick={() => turn(page)}>
                  {roman(tier)}
                </button>
              );
            })}
          </div>
          {open?.sort === 'blade' && open.archetype === family && (
            <Told key={open.tier}>
              <BladeText archetype={family} tier={open.tier} />
            </Told>
          )}
        </li>
      ))}
    </ul>
  );
}

export function BookTab({ game, place }: TabProps) {
  const t = useT('tower');
  const { now, all } = useFound();
  // It opens where he last was: whoever comes back from a duel or from the pond finds the same page again.
  const last = useHud((s) => s.page);
  const [open, show] = useState<Exhibit | null>(last.sort === 'foe' && last.kind === KINDS[0] ? null : last);
  const turn = (page: Exhibit) => show(same(open, page) ? null : page);
  return (
    <>
      {game.startWorkshop && (
        <details className="settings__part">
          <summary>{t('workshops.title')} · {t('workshops.seals')}</summary>
          <WorkshopScroll />
          {place === 'title' && <details>
            <summary>{t('workshops.practice')}</summary>
            <WorkshopChoices game={game} rehearsal />
          </details>}
        </details>
      )}
      <section className="settings__part">
        <p>{t('record.found', { title: RECORD.name, now, all })}</p>
        {place !== 'title' && <p className="settings__hint">{t('pages.readOnly')}</p>}
        <h3 className="menu__label">{t('pages.foes')}</h3>
        <ul className="page-entries">
          {KINDS.map((kind) => {
            const page: Exhibit = { sort: 'foe', kind };
            return <Foe key={kind} kind={kind} open={same(open, page)} turn={() => turn(page)} game={game} place={place} />;
          })}
        </ul>
      </section>
      <section className="settings__part">
        <h3 className="menu__label">{t('pages.blades')}</h3>
        <SwordOnly />
        <Blades open={open} turn={turn} />
      </section>
    </>
  );
}
