/** Practice is the only course picker. A pre-integration local save can still be finished here. */
import { useLayoutEffect, useRef, useState } from 'react';
import { flags } from '../../flags';
import { BIOME_ORDER } from '../../game/config';
import { ROLES, SITES, type Site } from '../../game/workshops/types';
import { useT } from '../../i18n/useT';
import { Button } from '../parts/Button';
import { useHud, type GameCommands, type WorkshopStart } from '../store';
import { CraftMark } from './WorkshopScroll';

interface ChoicesProps {
  game: GameCommands;
  initial?: WorkshopStart;
  rehearsal?: boolean;
}

/** The action row stays within reach even when the hub takes half a landscape screen.
 * Let the player jump to the remaining fields, and hide the arrow when all are visible. */
function useMoreBelow() {
  const last = useRef<HTMLLabelElement>(null);
  const footer = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  useLayoutEffect(() => {
    const field = last.current;
    const edge = footer.current;
    if (!field || !edge || typeof field.getBoundingClientRect !== 'function' || typeof edge.getBoundingClientRect !== 'function') return;
    const measure = () => setMore(field.getBoundingClientRect().bottom > edge.getBoundingClientRect().top + 1);
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(edge);
    if (edge.parentElement) observer?.observe(edge.parentElement);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, []);
  return { last, footer, more };
}

/** In the frame the workshop has a place of its own. The standalone sandbox folds it into the same list. */
export function WorkshopDoor({ game }: { game: GameCommands }) {
  const t = useT('tower');
  if (flags.hub) {
    return (
      <section className="settings__part">
        <Button onClick={() => game.openPage('practice', 'workshops')}>{t('workshops.title')}</Button>
      </section>
    );
  }
  return (
    <details className="settings__part">
      <summary>{t('workshops.title')}</summary>
      <WorkshopChoices game={game} />
    </details>
  );
}

export function WorkshopChoices({ game, initial, rehearsal }: ChoicesProps) {
  const t = useT('tower');
  const { last, footer, more } = useMoreBelow();
  const available = useHud((s) => s.workshopResume);
  const hand = useHud((s) => (s.screen === 'title' ? s.calling : (s.workshop?.start.calling ?? s.calling)));
  const season = useHud((s) => s.biome);
  const [site, setSite] = useState<Site>(initial?.site ?? 'paper');
  const [step, setStep] = useState(initial?.step ?? 1);
  const [calling, setCalling] = useState(initial?.calling ?? hand);
  const [biome, setBiome] = useState(initial?.biome ?? season);
  const [seed, setSeed] = useState(String(initial?.seed ?? 321));
  const invalid = !/^[1-9]\d{0,8}$/.test(seed);
  const start = (demo = false) => {
    if (invalid) return;
    game.startWorkshop?.({ site, step, seed: Number(seed), biome, calling, demo });
  };
  return (
    <section className="atelier">
      {!rehearsal && <p className="page-soft">{t('workshops.route')}</p>}
      {available && !rehearsal && game.resumeWorkshop && (
        <div className="atelier__resume">
          <Button onClick={() => game.resumeWorkshop?.()}>{t('workshops.resume')}</Button>
          <span>
            {t(`glossary.${available.calling}`)} · {available.seed} · {t('workshops.local')}
            {available.previousRules && available.calling === 'seal' && <> · {t('workshops.previousRules')}</>}
          </span>
        </div>
      )}
      <p className="page-soft">{t('workshops.isolated')}</p>
      <div className="atelier__sites" role="group" aria-label={t('workshops.choose')}>
        {SITES.map((id) => (
          <button type="button" key={id} data-workshop-site={id} aria-pressed={site === id} onClick={() => setSite(id)}>
            <CraftMark site={id} />
            <span>{t(`workshops.${id}`)}</span>
          </button>
        ))}
      </div>
      <div className="atelier__row" role="group" aria-label={t('workshops.level')}>
        <span>{t('workshops.level')}</span>
        <div>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              type="button"
              key={n}
              data-workshop-step={n}
              aria-pressed={step === n}
              aria-label={t('workshops.step', { n })}
              onClick={() => setStep(n)}
            >
              {n}
              {n === 5 && <small> · {t('fight.boss')}</small>}
            </button>
          ))}
        </div>
      </div>
      <div className="atelier__lesson" aria-live="polite">
        <span className="display">
          {step === 5
            ? t(`workshops.${ROLES[site][2]}`)
            : step === 4
              ? t(`workshops.${site}Elite`)
              : step === 3
                ? ROLES[site]
                    .slice(0, 2)
                    .map((id) => t(`workshops.${id}`))
                    .join(' · ')
                : t(`workshops.${ROLES[site][step - 1]}`)}
        </span>
        <p>{t(`workshops.${site}Hint`)}</p>
      </div>
      <div className="atelier__row" role="group" aria-label={t('glossary.calling')}>
        <span>{t('glossary.calling')}</span>
        <div>
          {(['sword', 'fist', 'seal'] as const).map((id) => (
            <button type="button" key={id} data-workshop-class={id} aria-pressed={calling === id} onClick={() => setCalling(id)}>
              {t(`glossary.${id}`)}
            </button>
          ))}
        </div>
      </div>
      {calling === 'seal' && <p className="page-soft">{t('workshops.sealCover')}</p>}
      <div className="atelier__row" role="group" aria-label={t('glossary.season')}>
        <span>{t('glossary.season')}</span>
        <div>
          {BIOME_ORDER.map((id) => (
            <button type="button" key={id} data-workshop-season={id} aria-pressed={biome === id} onClick={() => setBiome(id)}>
              {t(`glossary.${id}`)}
            </button>
          ))}
        </div>
      </div>
      <label ref={last} className="atelier__row">
        <span>{t('workshops.seed')}</span>
        <input
          inputMode="numeric"
          value={seed}
          maxLength={9}
          aria-invalid={invalid}
          onChange={(event) => setSeed(event.target.value)}
          onKeyDown={(event) => event.stopPropagation()}
        />
      </label>
      <div className="atelier__footer" ref={footer}>
        {invalid && <p role="alert">{t('workshops.seedRange')}</p>}
        <div className="atelier__actions">
          <Button primary disabled={invalid} onClick={() => start()}>
            {t('workshops.practice')}
          </Button>
          <Button disabled={invalid} onClick={() => start(true)}>
            {t('workshops.lesson')}
          </Button>
          {more && (
            <button
              type="button"
              className="atelier__more"
              aria-label={t('workshops.more')}
              title={t('workshops.more')}
              onClick={() => last.current?.scrollIntoView({ block: 'center' })}
            >
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                <path d="m5 6 7 6 7-6M5 12l7 6 7-6" />
              </svg>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
