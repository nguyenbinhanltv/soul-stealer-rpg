import { bellTitle } from '../world/agenda';
import { callingOf } from '../world/callings';
import { useState } from 'react';
import { enabled } from '../world/journey';
import {
  lampFrom,
  lampLimit,
  lampPrice,
  heritage,
  routeQuiz,
  trophies,
  display,
  scene,
} from '../world/heritage';
import { numbered, spot, thing } from '../world/say';
import { ending } from '../world/story';
import { distance, places } from '../world/shore';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';
import { Confirm, useAsk } from './parts/Confirm';
import { Mark } from './parts/Mark';
import { pressing } from './pending';
import { useLines, useWords } from './words';
import type { AdventureProps } from './WorldAdventure';

export function WorldHeritage({ hero: h, self, frame: f, send, track, open, busy, sending }: AdventureProps) {
  const b = heritage(h),
    home = enabled(h, 'home'),
    j = h.journey!;
  const t = useLines(h),
    read = useWords(h);
  const [tab, set] = useState('bells'),
    [pick, select] = useState(String(b?.stone ? 3 : ([0, 1, 2, 3].find((i) => !b?.keeps.includes(i)) ?? 0)));
  const lamps = b?.lamps ?? 0,
    price = lampPrice(lamps);
  const [asked, ask, sent] = useAsk(f, () => lamps, busy);
  if (!b) return null;
  const n = +pick,
    claim = b.keeps.includes(n),
    atDock = f.area === 'shore' && distance(self, places.dock) <= 10,
    atDummy = f.area === 'shore' && distance(self, places.dummy) <= 3;
  const a = b.bamboo,
    w = b.waters;
  const mark = (yes: boolean, text: string) => (
    <p>
      {yes ? <Mark of="done" /> : '·'} {yes && t('chronicle.done') + ' · '}
      {text}
    </p>
  );
  const keepsake = (i: number) => read(numbered('memory', i));
  const tale = (i: number) => t(`chronicle.keepsake${i}` as 'chronicle.keepsake0');
  const ends = (lamp: number) => t(`chronicle.scene${lamp - 1}` as 'chronicle.scene0');
  const trackHome = () => track(f.area === 'shore' ? 'dock' : 'ferry');
  const go = <Button onClick={trackHome}>{t('chronicle.backToDock')}</Button>;
  const own = pressing(send, sending, 'path:memory:');
  const route = w.ice ? 'bridge' : 'ice',
    quiz = w.study < routeQuiz[route].length;
  const asks = (what: 'question' | 'way0x' | 'way1x') => t(`chronicle.${route}${what}${w.study}` as 'chronicle.icequestion0');
  const shelf = display(h),
    light = scene(h),
    earned = trophies(h);
  const volume = Object.keys(b.volumes).sort().reverse();
  return (
    <>
      <Choice
        label={t('chronicle.memories')}
        className="choice--words"
        options={[
          { value: 'bells', content: t('chronicle.fourBells') },
          { value: 'home', content: home ? t('chronicle.homeDock') : t('chronicle.keepsakes') },
          // They are kept of the Lord of the Bell, who stands at the end of a dungeon.
          ...(enabled(h, 'runs') || volume.length ? [{ value: 'records', content: t('chronicle.records') }] : []),
        ].map((o) => ({ ...o, name: o.content }))}
        value={tab}
        onChange={set}
      />
      {tab === 'bells' && (
        <>
          <p>{t('chronicle.keptForGood', { n: b.keeps.filter((k) => k < 4).length })}</p>
          <Choice
            label={t('chronicle.eachBell')}
            className="choice--words"
            options={[0, 1, 2, 3].map((i) => ({ name: read(bellTitle(i)), value: String(i), content: read(bellTitle(i)) }))}
            value={pick}
            onChange={select}
          />
          <h3 className="display">
            {keepsake(n)}
            {claim ? ' · ' + t('chronicle.received') : ''}
          </h3>
          {claim && <p>{tale(n)}</p>}
          {!n && (
            <>
              {mark(a.cut, t('craft.bambooHit'))}
              {mark(a.lure, t('chronicle.lureFell'))}
              {mark(a.guard, t('chronicle.parryOutside'))}
              {mark(
                a.again !== undefined,
                t('chronicle.twoSets', { xp: 1200 }),
              )}
              {a.again === undefined &&
                Object.entries(a.first).map(([camp, set]) => (
                  <p key={camp}>
                    {read(spot('shore', 'camp' + camp))} · {t('chronicle.setUsed', { set: set + 1 })}
                  </p>
                ))}
              {!claim && <Button onClick={() => track(f.area === 'shore' ? 'camp5' : 'ferry')}>{t('chronicle.findCamp')}</Button>}
            </>
          )}
          {n === 1 && (
            <>
              {mark(w.ice, t('chronicle.overIce'))}
              {mark(w.bridge, t('chronicle.overBridge'))}
              {w.bridge !== w.ice && quiz ? (
                <>
                  <p>{t('chronicle.noSeasonNeeded')}</p>
                  {atDummy ? (
                    <>
                      <p className="settings__label">{asks('question')}</p>
                      <div className="world-row">
                        {[0, 1].map((i) => (
                          <Button key={i} {...own('route:' + route + ':' + w.study + ':' + i)}>
                            {asks(i ? 'way1x' : 'way0x')}
                          </Button>
                        ))}
                      </div>
                    </>
                  ) : (
                    <Button onClick={() => track(f.area === 'shore' ? 'dummy' : 'ferry')}>{t('chronicle.tryOtherWay')}</Button>
                  )}
                </>
              ) : null}
              {!claim && <Button onClick={() => track(f.area === 'shore' ? 'ferry' : 'shrine')}>{t('chronicle.toShrine')}</Button>}
            </>
          )}
          {n === 2 && (
            <>
              {mark(!!b.kiln, t('chronicle.lureKeeper'))}
              {mark(
                b.fire,
                t('chronicle.openValve'),
              )}
              {enabled(h, 'pets') && <p>{t('chronicle.redTassel')}</p>}
            </>
          )}
          {n === 3 && (
            <>
              {mark(!!b.stone || claim, t('chronicle.beatLord'))}
              {mark(claim, t('chronicle.lightAfter'))}
              {b.stone &&
                (atDock ? (
                  <Button primary {...own('light')}>
                    {t('chronicle.lightStone')}
                  </Button>
                ) : (
                  go
                ))}
            </>
          )}
          {n >= 2 &&
            (enabled(h, 'runs') ? (
              <Button onClick={() => open('runs')}>{t('chronicle.toDungeons')}</Button>
            ) : (
              !claim && <p className="world-unmet">{t('chronicle.dungeonsShut')}</p>
            ))}
          {claim && <Button onClick={() => set('home')}>{t('chronicle.seeKeepsake')}</Button>}
        </>
      )}
      {tab === 'home' && (
        <>
          <h3 className="display">{light ? ends(light) : t('chronicle.somewhereToGo')}</h3>
          <p className={light ? undefined : 'world-unmet'}>
            {light ? ending(j.story).map(read).join(' ') : t('chronicle.finishStory')}
          </p>
          {!light && <Button onClick={() => open('story')}>{t('chronicle.goOn')}</Button>}
          {!earned.length && <p>{t('chronicle.firstKeepsake')}</p>}
          {home && earned.length > 0 && (
            <>
              <p>
                {t('chronicle.showOne')} {enabled(h, 'guild') && t('chronicle.lendOne')}
              </p>
              {!atDock && go}
            </>
          )}
          {earned.map((i) => (
            <section className="world-recipe" key={i}>
              <p className="settings__label">
                {keepsake(i)}
                {shelf === i ? ' · ' + t('chronicle.onShow') : ''}
              </p>
              <p>{tale(i)}</p>
              {i === 0 && (
                <p>
                  {callingOf(h) === 'sword'
                    ? t('chronicle.jadeOnYours')
                    : t('chronicle.jadeOnSwords')}
                </p>
              )}
              {atDock &&
                home &&
                (i === shelf ? (
                  <Button {...own('hide')}>{t('chronicle.putAway')}</Button>
                ) : (
                  <Button {...own('show:' + i)}>{t('chronicle.setUp', { keepsake: keepsake(i) })}</Button>
                ))}
            </section>
          ))}
          {home && (
            <>
              <h3 className="display">
                {t('chronicle.lampsAfloat')} · {lamps}/{lampLimit}
              </h3>
              <p>{t('chronicle.lampRule')}</p>
              {h.xp < lampFrom ? (
                <p className="world-unmet">{t('chronicle.opensAt', { xp: lampFrom })}</p>
              ) : !atDock ? (
                !earned.length && go
              ) : (
                <div className="world-row">
                  {lamps < lampLimit &&
                    (h.ash < price ? (
                      <p className="world-unmet">
                        {t('chronicle.nextLampCosts', { price, ash: h.ash })}
                      </p>
                    ) : asked ? (
                      <Confirm
                        label={t('chronicle.confirmLamp')}
                        busy={busy}
                        onConfirm={() => {
                          sent();
                          send('path:memory:lamp:' + lamps);
                        }}
                        onCancel={() => ask('')}
                      >
                        <p>
                          {t('chronicle.lampTakes', { price, left: h.ash - price })}
                        </p>
                      </Confirm>
                    ) : (
                      <Button disabled={busy} onClick={() => ask('lamp')}>
                        {t('chronicle.setAfloat', { price })}
                      </Button>
                    ))}
                  {!!lamps && <Button {...own('lamps')}>{b.dim ? t('chronicle.afloatAgain') : t('chronicle.takeIn')}</Button>}
                </div>
              )}
            </>
          )}
          {home && enabled(h, 'echoes') && enabled(h, 'teaching') && !b.echo && (
            <>
              <h3 className="display">{keepsake(4)}</h3>
              {mark(b.keeps.length >= 4, t('chronicle.gatherFour'))}
              {mark(!!light && shelf !== undefined, t('chronicle.endAndShow'))}
              {mark(!!j.school?.best[3], t('craft.threeBorrowed'))}
              {!j.school?.best[3] ? (
                <Button onClick={() => open('teaching')}>{t('chronicle.practiseThree')}</Button>
              ) : (
                atDock &&
                b.keeps.length >= 4 &&
                !!light &&
                shelf !== undefined && (
                  <Button primary {...own('pass')}>
                    {t('chronicle.passOn')}
                  </Button>
                )
              )}
            </>
          )}
        </>
      )}
      {tab === 'records' && (
        <>
          <p>
            {t('chronicle.recordRule')}
          </p>
          {!volume.length && (
            <Button
              onClick={() => {
                select('3');
                set('bells');
              }}
            >
              {t('chronicle.seeStone')}
            </Button>
          )}
          {volume.map((period) => (
            <section className="world-recipe" key={period}>
              <h3 className="display">{period}</h3>
              {Object.values(b.volumes[period]).map((v) => (
                <div key={v.mode}>
                  <p className="settings__label">
                    {t(`chronicle.${v.mode}Mode`)} · {t('chronicle.seconds', { seconds: (v.ticks / 60).toFixed(1) })} ·{' '}
                    {t('chronicle.hitsTaken', { n: v.hits })}
                  </p>
                  <p>
                    {t('chronicle.set', { set: v.set + 1 })} ·{' '}
                    {t('chronicle.pair', { first: read(thing(v.pair[0])), second: read(thing(v.pair[1])) })} ·{' '}
                    {v.lamp ? ends(v.lamp) : t('chronicle.notEnded')}
                  </p>
                </div>
              ))}
            </section>
          ))}
        </>
      )}
    </>
  );
}
