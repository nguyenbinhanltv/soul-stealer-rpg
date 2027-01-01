/** He who fights, and how he stands: his face in a coin, his health, and a thin line under it. One for every mode. */
import { memo, useId, type ReactNode } from 'react';
import { Meter } from './Meter';

export const Coin = memo(function Coin({ face }: { face: string }) {
  const id = useId();
  return (
    <svg className="hub-coin" viewBox="-53 -53 106 106" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2=".8" y2="1">
          <stop stopColor="currentColor" />
          <stop offset=".31" stopColor="rgb(var(--iron-7))" />
          <stop offset=".65" stopColor="currentColor" />
          <stop offset="1" stopColor="rgb(var(--iron-6))" />
        </linearGradient>
        <clipPath id={id + 'mask'}>
          <circle r="37" />
        </clipPath>
      </defs>
      <circle r="46" fill="rgb(var(--iron-1))" stroke="rgb(var(--ink))" strokeWidth="4" />
      <circle r="44" fill="none" stroke={`url(#${id})`} strokeWidth="2" />
      <circle r="40" fill="rgb(var(--iron-5))" stroke="currentColor" strokeOpacity=".55" />
      <image href={face} x="-42" y="-48" width="85" height="85" clipPath={`url(#${id}mask)`} />
      <circle r="38" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle r="47" fill="none" stroke="currentColor" strokeDasharray="1 12" opacity=".65" />
      <g fill={`url(#${id})`} stroke="rgb(var(--iron-3))" strokeWidth=".8">
        <path d="M0 -53L7 -46L16 -44L8 -41L0 -36L-8 -41L-16 -44L-7 -46Z M-48 8L-52 0L-48 -11L-45 -6L-41 0ZM48 8L52 0L48 -11L45 -6L41 0Z M-17 43L-6 41L0 37L6 41L17 43L0 52Z" />
      </g>
    </svg>
  );
});

/** A bar in words and as a share of the whole. */
interface Gauge {
  label: string;
  /** 0..1 */
  value: number;
  text: string;
}

interface VitalProps {
  /** Named for screen readers where nothing around it says whose health this is. */
  label?: string;
  low: boolean;
  /** On a page, where the fight goes on behind it. */
  sheet?: boolean;
  /** The coin, or the button it is on. */
  coin: ReactNode;
  /** The signs over the bar, and what they say when he points at them. */
  seals: ReactNode;
  info?: string;
  /** `shown` stands in the bar where the words for screen readers would be too long. */
  health: Gauge & { shown?: ReactNode; gains?: boolean };
  poise?: Gauge;
  /** What he is, and what he has. */
  rank: ReactNode;
  purse: ReactNode;
  /** The way to the next thing he gets. */
  growth: Gauge;
}

export function Vital({ label, low, sheet = false, coin, seals, info, health, poise, rank, purse, growth }: VitalProps) {
  const { shown = health.text, ...hp } = health;
  return (
    <section className={'hub-vital' + (sheet ? '' : ' vitals')} aria-label={label} data-low={low}>
      {coin}
      <div className="hub-read">
        <div className="hub-seals" title={info}>
          {seals}
        </div>
        <div className="hub-health">
          <Meter {...hp} trail />
          <strong aria-hidden="true">{shown}</strong>
        </div>
        {poise && <Meter className="hub-poise" {...poise} />}
        <div className="hub-level">
          {rank}
          {purse}
        </div>
        <Meter className="hub-growth" {...growth} />
      </div>
    </section>
  );
}
