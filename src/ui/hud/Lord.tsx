/** The lord of this floor in the bar that every mode has. */
import type { ReactNode } from 'react';
import { useT } from '../../i18n/useT';
import { percent } from '../format';
import { useLinger } from '../hooks';
import { ofLord } from '../lords';
import { ActionHint } from '../parts/Button';
import { LordBar } from '../parts/LordBar';
import { useHud } from '../store';
import { useVoice } from '../voice';
import { FAREWELL_MS } from './BossBar';
import { useLook } from './Skills';
import { useWorkshopLord } from '../tower/WorkshopFight';

/** The art he is calling on, or else that he stands open, or that nothing touches him, or else what they call him. */
function Line({ epithet }: { epithet: string }) {
  const t = useVoice();
  const ends = useLook()?.ends ?? 'dash';
  const art = useHud((s) => s.boss?.art ?? null);
  const open = useHud((s) => s.boss?.open ?? false);
  const last = useHud((s) => s.last);
  const roars = useHud((s) => s.boss?.roars ?? false);
  const workshop = useWorkshopLord(t);
  if (art && !workshop) {
    return (
      <span key={art.name} className="boss__art">
        <b lang="vi">{art.name}</b>
        {'\u00a0· ' + ofLord(t, art.meaning)}
      </span>
    );
  }
  if (last || open) {
    return (
      <span>
        {t(last ? 'fight.kneels' : 'fight.reels')} <ActionHint action={last ? ends : 'dash'} />
      </span>
    );
  }
  return <span>{roars ? t('fight.roars') : workshop?.hint ?? ofLord(t, epithet)}</span>;
}

/** How near he is to reeling: it grows from the middle, and once it has reached both ends he reels. */
function Balance({ name }: { name: string }) {
  const t = useT('tower');
  const { shown: balance } = useLinger(useHud((s) => s.boss?.balance ?? null), FAREWELL_MS);
  if (!balance) return null;
  const { share, state } = balance;
  return (
    <div
      className="boss__balance"
      data-state={state}
      role="meter"
      aria-label={t('fight.bossBalance', { name })}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(share * 100)}
      aria-valuetext={state === 'reels' ? t('fight.balanceReels') : state === 'steady' ? t('fight.balanceSteady') : t('fight.balanceStands', { share: Math.round(share * 100) })}
    >
      <i style={{ transform: `scaleX(${share})` }} />
    </div>
  );
}

export function Lord({ children }: { children?: ReactNode }) {
  const t = useT('tower');
  const workshop = useWorkshopLord(t);
  const { shown: name, leaving } = useLinger(useHud((s) => s.boss ? workshop?.name ?? s.boss.name : null), FAREWELL_MS);
  const { shown: epithet } = useLinger(useHud((s) => s.boss?.epithet ?? null), FAREWELL_MS);
  const { shown: phase } = useLinger(useHud((s) => s.boss?.phase ?? null), FAREWELL_MS);
  const hp = useHud((s) => s.boss?.hp ?? 0);
  const cracks = useHud((s) => s.boss?.cracks ?? 0);
  const near = useHud((s) => s.boss?.midway === 'near');
  if (!name || (workshop && !workshop.present)) return children;
  const now = phase ?? 1;
  return (
    <>
      <LordBar
        label={t('fight.boss')}
        leaving={leaving}
        foes={[{ id: name, name, label: t('fight.bossHealth', { name }), hp, text: percent(hp), cracks, below: <Balance name={name} /> }]}
        stages={{ now, of: 2, says: t('fight.phase', { phase: now }), near }}
        line={<Line epithet={epithet ?? ''} />}
      >
        {!leaving && children}
      </LordBar>
      {leaving && children}
    </>
  );
}
