/** The rift of one minute: a strip at the top while somebody is in one, and its mark on the map. */
import { useT } from '../i18n/useT';
import type { Hero } from '../world/build';
import type { Frame } from '../world/protocol';
import { placeOf, prizes, prizeSaid, type RiftView } from '../world/rift';
import { spot } from '../world/say';
import { distance, type Point } from '../world/shore';
import { Meter } from './parts/Meter';
import { Mark } from './parts/Mark';
import { useWords } from './words';

/** Whoever is far away has nothing to read but the map. */
export const inRift = (rift?: RiftView): rift is Extract<RiftView, { step: number }> => !!rift && 'step' in rift;

export function RiftStrip({ rift: r, hero }: { rift: Extract<RiftView, { step: number }>; hero: Hero }) {
  const t = useT('world'),
    words = useWords(hero);
  const over = !r.left;
  return (
    <section className="boss world-rift">
      <h2 className="boss__name display">{over ? t('rift.over') : t('rift.open', { n: r.left })}</h2>
      {!over && (
        <div className="boss__health">
          <Meter label={t('rift.bar')} className="meter--boss" value={r.felled / r.need} text={r.felled + '/' + r.need} />
          <span role="img" aria-label={t('rift.won', { n: r.got })}>
            {prizes.map((_, i) => (
              <Mark key={i} of={i < r.got ? 'full' : 'hollow'} />
            ))}
          </span>
        </div>
      )}
      <p className="boss__line">
        {over ? (
          r.got ? t('rift.won', { n: r.got }) : t('rift.none')
        ) : (
          <>
            {t('rift.next', { prize: words(prizeSaid(r.step)) })}
            {' · '}
            {t('rift.foes', { n: r.need - r.felled })}
          </>
        )}
      </p>
    </section>
  );
}

/** The line round it as on the ground, and the crack within. */
const Sign = () => (
  <g fill="none" stroke="rgb(var(--divine))" strokeLinejoin="round">
    <circle r="12" fill="rgb(var(--ink))" strokeWidth="1.8" strokeDasharray="14 3" />
    <path d="M-2.5 -9L2 -2.5 -2 1.5 2.5 9" strokeWidth="2.4" />
  </g>
);
/** On the map, in place of the camp's own sign. How long it lasts is said above, where no name stands in the way. */
export function RiftMark({ rift, area }: Pick<Frame, 'rift' | 'area'>) {
  if (!rift?.left) return null;
  const { x, z } = placeOf(area, rift.camp);
  return (
    <g transform={`translate(${x} ${z})`} pointerEvents="none">
      <Sign />
    </g>
  );
}
/** The camps of the ice lake have no names, so the sign itself says what to look for on the map. */
export function RiftLine({ frame: { rift, area }, self, hero }: { frame: Frame; self: Point; hero: Hero }) {
  const t = useT('world'),
    words = useWords(hero);
  if (!rift?.left) return null;
  return (
    <p className="world-atlas__rift">
      <svg viewBox="-14 -14 28 28" aria-hidden="true">
        <Sign />
      </svg>
      {t('rift.open', { n: rift.left })}
      {area === 'shore' && ' · ' + words(spot(area, 'camp' + rift.camp))} · {Math.ceil(distance(self, placeOf(area, rift.camp)))} m
    </p>
  );
}
