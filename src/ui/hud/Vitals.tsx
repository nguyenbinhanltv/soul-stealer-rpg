/** Health, and the souls gathered towards the next blade. */
import type { CSSProperties } from 'react';
import { BOUND, WHEEL } from '../../game/config';
import { useT } from '../../i18n/useT';
import { clamp01, percent } from '../format';
import { Meter } from '../parts/Meter';
import { useHud } from '../store';
import { useVoice } from '../voice';
import { useLook } from './Skills';

/** The scene starts to lose its colour at the same point. */
export const LOW_HEALTH = 0.3;

function Health() {
  const hp = useHud((s) => Math.ceil(s.hp));
  const max = useHud((s) => Math.ceil(s.maxHp));
  const mail = useHud((s) => s.mail);
  const won = useHud((s) => s.mended);
  return <HealthBar hp={hp} max={max} mail={mail} won={won} />;
}

function HealthBar({ hp, max, mail = 0, won }: { hp: number; max: number; mail?: number; won?: number }) {
  const t = useT('tower');
  const low = hp < max * LOW_HEALTH;
  return (
    <div className={low ? 'health health--low' : 'health'}>
      <p className="health__numbers display" aria-hidden="true">
        <span>
          <span className="health__now">{hp}</span>
          {mail > 0 && <span className="health__mail">+{mail}</span>}
        </span>
        <span className="health__max">{max}</span>
      </p>
      <Meter label={t('fight.health')} value={hp / max} text={mail > 0 ? t('fight.healthMail', { now: hp, most: max, mail }) : t('fight.healthNow', { now: hp, most: max })} className="meter--health" trail won={won} />
      <div className="health__petals" data-worn={mail > 0} style={{ '--mail': mail / (max * BOUND.mail.most) } as CSSProperties} />
    </div>
  );
}

/** The blade of the katana in the units of `.edge`, from the guard to the point. */
const BLADE = 'M21.500 8.800C43 7.600 64 5.800 82 2';

function Souls() {
  const t = useVoice();
  const gauge = useHud((s) => Math.floor(s.gauge));
  const need = useHud((s) => s.need);
  return (
    <>
      <Meter label={t('fight.soulsFor')} value={gauge / need} text={t('fight.soulsNow', { now: gauge, need })} className="meter--souls" />
      <p aria-hidden="true">{t('fight.souls', { now: gauge, need })}</p>
    </>
  );
}

/** The katana, bright from the guard as far as souls have filled its edge. */
function Edge() {
  const t = useT('tower');
  const edge = useHud((s) => s.edge);
  return (
    <svg className="edge" viewBox="0 0 84 14" data-full={edge === 1} role="meter" aria-label={t('fight.edge')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(edge * 100)} aria-valuetext={edge === 1 ? t('fight.full') : percent(edge)}>
      <path className="edge__hilt" d="M1.500 11L17 9.300M19.300 5V13" />
      <path className="edge__blade" d={BLADE} />
      <path className="edge__blade edge__souls" d={BLADE} pathLength={1} strokeDashoffset={1 - edge} />
    </svg>
  );
}

/** Recent souls raise attack speed and damage, and past the notch they can turn the blade wheel. This says how much of that is left. */
function Fervor() {
  const t = useT('tower');
  const fervor = useHud((s) => clamp01(s.fervor));
  const ready = useHud((s) => s.wheelReady || s.volley === 'wheel');
  return (
    <div className="fervor" data-ready={ready} style={{ '--fervor': fervor, '--notch': percent(WHEEL.ready) } as CSSProperties}>
      <Meter label={t('glossary.fervor')} value={fervor} text={percent(fervor)} className="meter--thin" />
      <p className="fervor__label" aria-hidden="true">
        {t('glossary.fervor')}
      </p>
    </div>
  );
}

/** The great sword on its side, from the pommel to the point. */
const GREAT = { hilt: 'M1 6H4M6 4.500V7.500M8 6H24M26 1.500C28.500 3 28.500 9 26 10.500M26 6H31', blade: 'M34 3.800C80 3.200 130 3.200 176 3.600L188 6L176 8.400C130 8.800 80 8.800 34 8.200Z' };

/** Kiếm Ý: every fine stroke adds to it, and when the sword is bright to its point it can be called. */
function Intent() {
  const t = useT('tower');
  const intent = useHud((s) => s.intent);
  const calls = useHud((s) => s.calls);
  return <SwordGauge label={t('glossary.intent')} value={intent} ready={calls} />;
}

function SwordGauge({label,value:intent,ready:calls=false}:{label:string;value:number;ready?:boolean}) {
  const t = useT('tower');
  return (
    <div className="intent" data-ready={calls}>
      <svg viewBox="0 0 190 12" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(intent * 100)} aria-valuetext={calls ? t('fight.full') : percent(intent)}>
        <path className="intent__hilt" d={GREAT.hilt} />
        <path className="intent__blade" d={GREAT.blade} />
        <path className="intent__blade intent__light" d={GREAT.blade} style={{ clipPath: `inset(-4px ${(1 - intent) * 100}% -4px 0)` }} />
      </svg>
      <p aria-hidden="true">{label}</p>
    </div>
  );
}

/** Nội Lực or Pháp Lực, for whoever grows stronger himself where others get a blade. */
export function Force() {
  const t = useVoice();
  const force = useHud((s) => s.force);
  return (
    <p className="force" lang="vi">
      {t('fight.force')} <b className="display">{force}</b>
    </p>
  );
}

export function Vitals() {
  const t = useVoice();
  const look = useLook();
  return (
    <section className="vitals" aria-label={t('fight.ronin')}>
      <Health />
      <div className="souls">
        <Souls />
        {!look && <Edge />}
        <Fervor />
        {look ? <Force /> : <Intent />}
      </div>
    </section>
  );
}
