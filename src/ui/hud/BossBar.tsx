/** The boss at the top of the screen: name, epithet, health and phase. */
import { useT } from '../../i18n/useT';
import { percent } from '../format';
import { useLinger } from '../hooks';
import { ofLord } from '../lords';
import { Meter } from '../parts/Meter';
import { useHud } from '../store';

/** Long enough to see the bar run empty after the killing blow. */
const FAREWELL_MS = 1600;

function BossHealth({ name }: { name: string }) {
  const t = useT('tower');
  const hp = useHud((s) => s.boss?.hp ?? 0);
  return <Meter label={t('fight.bossHealth', { name })} value={hp} text={percent(hp)} className="meter--boss" trail />;
}

/** Where the bar splits, one crack after another, in the units of `.boss__cracks`. The later ones branch off those before. */
const CRACKS = [
  'M181 0L190 3L186 4.500L201 8',
  'M392 0L380 3.500L385 5L369 8',
  'M58 0L70 4L66 5L78 8',
  'M288 0L279 2.500L284 4.500L268 8',
  'M190 3L211 4L225 1.500L238 0',
  'M471 0L460 4L464 5.500L449 8',
  'M380 3.500L357 4L346 6L331 8',
  'M66 5L41 4L27 6L17 8',
  'M279 2.500L257 5L246 4L243 8',
  'M464 5.500L487 4L494 6L509 8',
];

/** The bar cracks like the stone it stands for. */
function Cracks() {
  const count = useHud((s) => s.boss?.cracks ?? 0);
  if (!count) return null;
  return (
    <svg className="boss__cracks" viewBox="0 0 520 8" preserveAspectRatio="none" aria-hidden="true">
      {CRACKS.slice(0, count).map((path) => (
        <path key={path} d={path} />
      ))}
    </svg>
  );
}

export function BossBar() {
  const t = useT('tower');
  const name = useLinger(useHud((s) => s.boss?.name ?? null), FAREWELL_MS);
  const epithet = useLinger(useHud((s) => s.boss?.epithet ?? null), FAREWELL_MS);
  const art = useHud((s) => s.boss?.art ?? null);
  const phase = useLinger(useHud((s) => s.boss?.phase ?? null), FAREWELL_MS);
  if (!name.shown) return null;

  return (
    <section className="boss" aria-label={t('fight.boss')} data-phase={phase.shown} data-leaving={name.leaving}>
      <h2 className="boss__name display" lang="vi">
        {name.shown}
      </h2>
      <div className="boss__health">
        <BossHealth name={name.shown} />
        <Cracks />
      </div>
      <p className="boss__line">
        {art ? (
          <span key={art.name} className="boss__epithet boss__art display-italic">
            <span lang="vi">{art.name}</span>{' '}
            <span className="boss__meaning">{ofLord(t, art.meaning)}</span>
          </span>
        ) : (
          <span className="boss__epithet display-italic">{ofLord(t, epithet.shown ?? '')}</span>
        )}
        <span className="boss__phase">
          <span className="sr-only">{t('fight.phase', { phase: phase.shown ?? 1 })}</span>
          <i className="lozenge" data-on="true" />
          <i className="lozenge" data-on={phase.shown === 2} />
        </span>
      </p>
    </section>
  );
}
