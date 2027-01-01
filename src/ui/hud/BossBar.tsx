/** The boss at the top of the screen: name, epithet, health and phase. */
import { useT } from '../../i18n/useT';
import { percent } from '../format';
import { useLinger } from '../hooks';
import { ofLord } from '../lords';
import { Cracks } from '../parts/LordBar';
import { Meter } from '../parts/Meter';
import { useHud } from '../store';
import { useWorkshopLord } from '../tower/WorkshopFight';

/** Long enough to see the bar run empty after the killing blow. */
export const FAREWELL_MS = 1600;

function BossHealth({ name }: { name: string }) {
  const t = useT('tower');
  const hp = useHud((s) => s.boss?.hp ?? 0);
  return <Meter label={t('fight.bossHealth', { name })} value={hp} text={percent(hp)} className="meter--boss" trail />;
}

export function BossBar() {
  const t = useT('tower');
  const workshop = useWorkshopLord(t);
  const name = useLinger(useHud((s) => s.boss ? workshop?.name ?? s.boss.name : null), FAREWELL_MS);
  const epithet = useLinger(useHud((s) => s.boss?.epithet ?? null), FAREWELL_MS);
  const art = useHud((s) => s.boss?.art ?? null);
  const cracks = useHud((s) => s.boss?.cracks ?? 0);
  const phase = useLinger(useHud((s) => s.boss?.phase ?? null), FAREWELL_MS);
  if (!name.shown || (workshop && !workshop.present)) return null;

  return (
    <section className="boss" aria-label={t('fight.boss')} data-phase={phase.shown} data-leaving={name.leaving}>
      <h2 className="boss__name display" lang={workshop ? undefined : 'vi'}>
        {name.shown}
      </h2>
      <div className="boss__health">
        <BossHealth name={name.shown} />
        <Cracks count={cracks} />
      </div>
      <p className="boss__line">
        {workshop ? <span className="boss__epithet display-italic">{workshop.hint}</span> : art ? (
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
