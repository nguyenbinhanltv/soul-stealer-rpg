/** The same four silhouettes mark a workshop in the book, on the map, and in the sandbox. */
import { SITES, type Site } from '../../game/workshops/types';
import { useT } from '../../i18n/useT';
import { useHud } from '../store';

function Motif({ site }: { site: Site }) {
  switch (site) {
    case 'paper':
      return (
        <>
          <path d="M5 40Q21 40 31 49Q47 32 72 29Q58 35 51 44Q76 40 93 19Q84 45 55 54L46 58L33 58L13 71L24 55Z" fill="currentColor" />
          <path d="M7 41L23 45L32 53L48 42M53 51Q73 44 82 36M11 76L38 63L55 63L73 55" />
          <path d="M65 14L74 18L88 11L75 24Z" fill="currentColor" />
        </>
      );
    case 'kiln':
      return (
        <>
          <path d="M10 55Q50 65 90 55Q83 74 65 77L62 82H38L35 77Q17 74 10 55Z" fill="currentColor" />
          <path d="M24 50Q18 38 38 26Q36 39 42 40Q55 29 52 9Q79 25 66 41Q74 39 79 31Q84 41 76 50M25 50Q50 56 75 50M34 47L42 46Q52 42 56 29L62 46L70 47" />
        </>
      );
    case 'puppet':
      return (
        <>
          <path d="M6 32Q24 43 50 15Q76 43 94 32L83 47H17ZM19 51H81V55H19ZM12 74H88L80 80H20Z" fill="currentColor" />
          <path d="M8 22Q26 36 50 10Q74 36 92 22M27 55V74M36 55V74M64 55V74M73 55V74M26 65L48 68L56 62L74 65" />
        </>
      );
    case 'drum':
      return (
        <>
          <circle cx="50" cy="48" r="39" />
          <circle cx="50" cy="48" r="32" strokeDasharray="3 4" strokeWidth="5" />
          <circle cx="50" cy="48" r="25" />
          <path fill="currentColor" d="M50 23L54 39L67 31L59 44L75 48L59 52L67 65L54 57L50 73L46 57L33 65L41 52L25 48L41 44L33 31L46 39Z" />
        </>
      );
  }
}

export function CraftMark({ site }: { site: Site }) {
  return (
    <svg
      className="atelier__mark"
      viewBox="0 0 100 92"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinejoin="round"
    >
      <Motif site={site} />
    </svg>
  );
}

export function WorkshopScroll() {
  const t = useT('tower');
  const seals = useHud((s) => s.workshopStamps);
  const count = SITES.filter((site) => seals?.includes(site)).length;
  return (
    <section className="settings__part atelier__book">
      <h3 className="menu__label">
        {t('workshops.seals')} · {t('workshops.score', { n: count })}
      </h3>
      <svg viewBox="0 0 480 117" role="img" aria-label={t('workshops.fragments')} className="atelier__scroll">
        <rect width="480" height="117" fill="rgb(var(--iron-4))" />
        <circle cx="265" cy="24" r="21" fill="rgb(var(--divine))" opacity=".6" />
        <path fill="rgb(var(--soul) / .3)" d="M0 60L35 41L84 61L139 36L145 47L185 34L224 61L276 43L308 48L355 27L395 49L478 13L480 111H0Z" />
        <path fill="rgb(var(--iron-3))" d="M0 36L50 63L80 53L98 72L134 63L234 86L299 52L325 67L349 62L382 76L449 46L465 48L480 37V117H0Z" />
        <path fill="rgb(var(--iron-1))" d="M0 101Q72 69 157 91T278 92Q351 78 395 90T480 76V117H0Z" />
        <path
          stroke="rgb(var(--divine) / .7)"
          strokeWidth=".85"
          fill="none"
          d="M0 95Q12 93 35 94L111 99L235 98L327 92L480 95M35 103L105 102L145 106L279 103L385 98M287 108L349 106L476 108"
        />
        {SITES.map((site, i) => (
          <g key={site} transform={`translate(${i * 120} 0)`} data-earned={!!seals?.includes(site)}>
            <g transform="translate(10 7)" color="rgb(var(--divine))" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" fill="none">
              <Motif site={site} />
            </g>
            {!seals?.includes(site) && <rect width="120" height="117" fill="rgb(var(--ink))" opacity=".84" />}
          </g>
        ))}
      </svg>
      <p className="page-soft">{t(count === 4 ? 'workshops.all' : 'workshops.unlock')}</p>
      <ul>
        {SITES.map((site) => (
          <li key={site} data-earned={!!seals?.includes(site)}>
            <CraftMark site={site} />
            <div>
              <p className="display">{t(`workshops.${site}`)}</p>
              <p className="page-soft">{t(`workshops.${site}Goal`)}</p>
              {seals?.includes(site) && <p className="display-italic">{t(`workshops.${site}Tale`)}</p>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
