/** The rift of one minute: a strip at the top while somebody is in one, and its mark on the map. */
import { useT } from '../i18n/useT';
import type { Hero } from '../world/build';
import type { Frame } from '../world/protocol';
import { placeOf, prizes, prizeSaid, type RiftView } from '../world/rift';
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

/** On the map: the line round it as on the ground. How long it lasts is said below, where no name stands in the way. */
export function RiftMark({ rift, area }: Pick<Frame, 'rift' | 'area'>) {
  if (!rift?.left) return null;
  const { x, z } = placeOf(area, rift.camp);
  return (
    <g transform={`translate(${x} ${z})`} pointerEvents="none">
      <circle r="12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeDasharray="14 3" />
      <path d="M-2 -8L1.5 -2 -1.5 1 2 8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    </g>
  );
}
export function RiftLine({ frame: { rift, area }, self }: { frame: Frame; self: Point }) {
  const t = useT('world');
  if (!rift?.left) return null;
  return (
    <p>
      {t('rift.open', { n: rift.left })} · {Math.ceil(distance(self, placeOf(area, rift.camp)))} m
    </p>
  );
}
