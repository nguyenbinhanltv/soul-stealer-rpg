/** The boss at the top of the screen: name, epithet, health and phase. */
import { percent } from '../format';
import { useLinger } from '../hooks';
import { Meter } from '../parts/Meter';
import { useHud } from '../store';

/** Long enough to see the bar run empty after the killing blow. */
const FAREWELL_MS = 1600;

function BossHealth({ name }: { name: string }) {
  const hp = useHud((s) => s.boss?.hp ?? 0);
  return <Meter label={`${name} health`} value={hp} text={percent(hp)} className="meter--boss" trail />;
}

export function BossBar() {
  const name = useLinger(useHud((s) => s.boss?.name ?? null), FAREWELL_MS);
  const epithet = useLinger(useHud((s) => s.boss?.epithet ?? null), FAREWELL_MS);
  const art = useHud((s) => s.boss?.art ?? null);
  const phase = useLinger(useHud((s) => s.boss?.phase ?? null), FAREWELL_MS);
  if (!name.shown) return null;

  return (
    <section className="boss" aria-label="Boss" data-phase={phase.shown} data-leaving={name.leaving}>
      <h2 className="boss__name display" lang="vi">
        {name.shown}
      </h2>
      <BossHealth name={name.shown} />
      <p className="boss__line">
        {art ? (
          <span key={art.name} className="boss__epithet boss__art display-italic">
            <span lang="vi">{art.name}</span>{' '}
            <span className="boss__meaning">{art.meaning}</span>
          </span>
        ) : (
          <span className="boss__epithet display-italic">{epithet.shown}</span>
        )}
        <span className="boss__phase">
          <span className="sr-only">Phase {phase.shown} of 2</span>
          <i className="lozenge" data-on="true" />
          <i className="lozenge" data-on={phase.shown === 2} />
        </span>
      </p>
    </section>
  );
}
