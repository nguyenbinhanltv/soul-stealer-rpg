/**
 * The portrait beside the name. It is small here, so it has small pictures of its own, and only the one it shows is
 * fetched. Each is a little over 4 KiB: a smaller one would be written into the script, for everybody.
 */
import { useId } from 'react';
import type { Calling } from '../../world/callings';
import type { Title } from '../../world/ranks';
import type { Watch } from '../../world/terms';
import { Laurel } from '../parts/Crest';
import fist from './portraits/fist.webp';
import seal from './portraits/seal.webp';
import sword from './portraits/sword.webp';

const portraits: Record<Calling, string> = { sword, fist, seal };

export function Coin({ calling = 'sword', title }: { calling?: Calling; title?: Title | Watch }) {
  const id = useId();
  return (
    <svg className="lobby__coin" viewBox="-53 -53 106 106" aria-hidden="true">
      <clipPath id={id}>
        <circle r="37" />
      </clipPath>
      <circle r="46" fill="rgb(var(--iron-1))" stroke="rgb(var(--ink))" strokeWidth="4" />
      <circle r="44" fill="none" stroke="rgb(var(--iron-8))" strokeWidth="2" />
      <circle r="40" fill="rgb(var(--iron-5))" />
      <image href={portraits[calling]} x="-42" y="-48" width="85" height="85" clipPath={`url(#${id})`} />
      <circle r="38" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path
        fill="rgb(var(--iron-9))"
        stroke="rgb(var(--iron-3))"
        strokeWidth=".8"
        d="M0 -53L7 -46L16 -44L8 -41L0 -36L-8 -41L-16 -44L-7 -46Z M-48 8L-52 0L-48 -11L-45 -6L-41 0ZM48 8L52 0L48 -11L45 -6L41 0Z M-17 43L-6 41L0 37L6 41L17 43L0 52Z"
      />
      {title && <Laurel title={title} />}
    </svg>
  );
}
