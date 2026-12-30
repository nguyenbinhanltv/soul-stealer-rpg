import { useState } from 'react';
import type { PlainKey } from '../i18n';
import { animals, grade, hint, levels, onRoad, tame, ticksFor, type Mount, type Pet } from '../world/animals';
import { thing } from '../world/say';
import { distance, marks } from '../world/shore';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';
import { pressing } from './pending';
import type { AdventureProps } from './WorldAdventure';
import { placeIn, useLines, useWords } from './words';

/** What each grade adds. A mount only changes how it looks and waits, and a pet notices a little more. */
const looks: PlainKey[] = [
  'stable.look1',
  'stable.look2',
  'stable.look3',
];
const gains: Record<Mount | Pet, PlainKey[]> = {
  horse: looks,
  deer: looks,
  bird: [
    'stable.bird1',
    'stable.bird2',
    'stable.bird3',
  ],
  fox: [
    'stable.fox1',
    'stable.fox2',
    'stable.fox3',
  ],
};
const tabs = {
  mounts: 'stable.mounts',
  pets: 'stable.pets',
} as const satisfies Record<string, PlainKey>;

export function WorldStable({ hero: h, self, frame, track, send, open, sending }: AdventureProps) {
  const [tab, set] = useState('mounts'),
    v = useWords(h),
    t = useLines(h),
    named = (k: Mount | Pet) => v(thing(k));
  const b = animals(h)!;
  const riding = tab === 'mounts';
  const own = pressing(send, sending, 'path:pet:');
  const here = (area: string, id: string) =>
    frame.area === area && distance(self, marks(frame.area)[id]) <= 6 && !frame.combat;
  const dock = here('shore', 'dock');
  const kinds: (Mount | Pet)[] = riding ? ['horse', 'deer'] : ['bird', 'fox'];
  return (
    <>
      <p className="settings__label">
        {b.mount ? named(b.mount) : t('stable.onFoot')} · {b.pet ? named(b.pet) : t('stable.alone')}
      </p>
      <Choice
        label={t('field.stable')}
        className="choice--words"
        options={Object.entries(tabs).map(([value, name]) => ({ value, name: t(name), content: t(name) }))}
        value={tab}
        onChange={set}
      />
      <p>
        {riding
          ? t('stable.mountRule')
          : t('stable.petRule')}
      </p>
      {riding && b.mount && onRoad(self, frame.area, frame.winter) && !frame.combat && (
        <Button primary onClick={() => send('ride')}>
          {t(frame.riding ? 'field.dismount' : 'field.mount')}
        </Button>
      )}
      {kinds.map((k) => {
        const active = k === b.pet || k === b.mount,
          owned = b.owned.includes(k),
          count = ticksFor(b, k);
        const area = k === 'deer' || k === 'bird' ? 'lake' : 'shore';
        const id = k === 'horse' && b.footsteps ? 'ferry' : area === 'lake' ? 'shrine' : 'bridge';
        const locate = owned ? 'dock' : id,
          region = owned ? 'shore' : area;
        const action = k === 'horse' && !b.footsteps ? 'trail' : k;
        return (
          <div className="world-recipe" key={k}>
            <h3 className="display">
              {named(k)}
              {active && ' · ' + t('stable.chosen')}
            </h3>
            {owned ? (
              <>
                <p>
                  {t('stable.grade', { grade: grade(b, k) })} ·{' '}
                  {riding ? t('stable.posts', { n: count }) : t('stable.trips', { n: count })} ·{' '}
                  {t('stable.steps', { steps: levels(k).join(' / ') })}
                </p>
                <p>
                  {grade(b, k) > 0 && t('stable.has', { gain: t(gains[k][grade(b, k) - 1]) })}
                  {grade(b, k) > 0 && grade(b, k) < 3 && '. '}
                  {grade(b, k) < 3 && t('stable.next', { gain: t(gains[k][grade(b, k)]) })}
                </p>
              </>
            ) : (
              <p className={tame(h, k) ? undefined : 'world-unmet'}>{v(hint(k))}</p>
            )}
            <div className="world-row">
              {!active &&
                (here(region, locate) ? (
                  <Button disabled={!owned && !tame(h, k)} {...own(action)}>
                    {owned
                      ? t('stable.choose', { pet: named(k) })
                      : action === 'trail'
                        ? t('stable.trail')
                        : k === 'deer'
                          ? t('stable.rein')
                          : t('stable.welcome', { pet: named(k) })}
                  </Button>
                ) : (
                  <Button onClick={() => track(frame.area === region ? locate : 'ferry')}>
                    {frame.area === region ? t('chronicle.pin', { place: placeIn(v, region, locate) }) : t('field.pinBoat')}
                  </Button>
                ))}
              {!owned && h.journey?.features.includes('story') && (
                <Button onClick={() => open('story')}>{t('chronicle.follow')}</Button>
              )}
              {active && dock && <Button {...own(riding ? 'rest' : 'dismiss')}>{t('stable.rest')}</Button>}
              {active && k === 'bird' && grade(b, k) >= 2 && (
                <Button aria-pressed={b.rare} {...own('rare')}>
                  {t('stable.rare')}
                </Button>
              )}
            </div>
          </div>
        );
      })}
      <Button aria-pressed={b.hideOthers} {...own('hide')}>
        {t('stable.hide')}
      </Button>
    </>
  );
}
