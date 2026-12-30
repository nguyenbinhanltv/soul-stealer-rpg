/** The number of the floor, the way to the next lord, what is left to do, and the omen over it all. */
import { OMENS, stepOf, WAVES_PER_ZONE } from '../../game/config';
import type { Say } from '../../i18n';
import { useT } from '../../i18n/useT';
import { useHud, type HudState } from '../store';
import { useVoice } from '../voice';

/** What is left to do on this floor. */
export function goalOf(t: Say, { bolts, offer, wavePhase, boss, gate, remaining: n }: HudState): string {
  if (bolts > 0) return t('fight.bolts', { n: bolts });
  if (offer) return t('fight.choose');
  switch (wavePhase) {
    case 'intermission':
      return t('fight.between');
    case 'boss':
      return t(boss?.kind ? `foes.${boss.kind}Goal` : 'fight.lordComes');
    case 'cleared':
      return t('fight.conquered');
    case 'fighting':
      return gate ? t('fight.gate', { n }) : t('fight.foes', { n });
  }
}

function Omen() {
  const t = useT('tower');
  const omen = useHud((s) => s.omen);
  const lit = useHud((s) => s.lit);
  if (!omen) return null;
  return (
    <p className="wave__omen" data-omen={omen} data-lit={lit}>
      <span className="wave__sign display" lang="vi">
        {OMENS[omen].name}
      </span>
      <span>{t(lit ? 'fight.lit' : `fight.${omen}Brief`)}</span>
    </p>
  );
}

/** His blades have lightning in them. */
function Levin() {
  const t = useVoice();
  const laden = useHud((s) => s.laden);
  if (laden === 0) return null;
  return (
    <p className="wave__omen" data-omen="levin">
      <span className="wave__sign display" lang="vi">
        {t('notices.levinName')}
      </span>
      <span>{t('fight.laden', { n: laden })}</span>
    </p>
  );
}

export function WavePanel() {
  const t = useT('tower');
  const wave = useHud((s) => s.wave);
  const practice = useHud((s) => s.practice);
  const phase = useHud((s) => s.wavePhase);
  const season = useHud((s) => s.biome);
  const goal = useHud((s) => goalOf(t, s));
  const step = stepOf(wave);
  const markState = (mark: number) => (mark < step || phase === 'cleared' ? 'done' : mark === step ? 'now' : 'ahead');

  return (
    <section className="wave" aria-label={t('fight.progress')}>
      <p className="wave__title display">{t('fight.floor', { floor: wave })}</p>
      <ol className="wave__marks" aria-hidden="true">
        {Array.from({ length: WAVES_PER_ZONE }, (_, i) => (
          <li key={i} className={`wave__mark wave__mark--${markState(i + 1)}`} />
        ))}
      </ol>
      <p className="wave__detail">
        <span className="wave__season display-italic">{t(practice?.school ? 'notices.schoolName' : practice ? 'title.sandbox' : `glossary.${season}`)}</span>
        <span>{goal}</span>
      </p>
      <Omen />
      <Levin />
    </section>
  );
}
