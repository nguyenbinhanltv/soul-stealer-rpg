import { useState } from 'react';
import type { PlainKey } from '../i18n';
import {
  artOn,
  awaited,
  befriended,
  blows,
  compare,
  errands,
  ferryman,
  master,
  narrow,
  ownPaths,
  paths,
  proven,
  forms,
  reason,
  tier,
  trained,
  tried,
  drills,
  reverse,
  validBond,
  equippedArt,
  walkText,
  type Art,
} from '../world/arts';
import { families } from '../world/build';
import { numbered, thing } from '../world/say';
import { distance, places } from '../world/shore';
import { HZ } from '../world/protocol';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';
import { Confirm, useAsk } from './parts/Confirm';
import type { AdventureProps } from './WorldAdventure';
import { opening, placeIn, useLines, useWords } from './words';

const verses = {
  slash: 'study.slashVerse',
  pierce: 'study.pierceVerse',
  crush: 'study.crushVerse',
} as const satisfies Record<string, PlainKey>;

export function WorldArts({ hero: h, frame, self, send, track, open, busy }: AdventureProps) {
  const b = h.journey!.arts!,
    kit = b.kits[h.active],
    n = tier(h),
    using = equippedArt(h),
    own = ownPaths(h),
    t = useLines(h),
    v = useWords(h);
  // Whoever comes to the forge without an art is there for what thợ Lâm teaches.
  const [picked, pick] = useState<Art>(
    kit.art !== 'none' && own.includes(kit.art)
      ? kit.art
      : own.includes('ward') && distance(self, places.forge) <= 12 && frame.area === 'shore'
        ? 'ward'
        : own[0],
  );
  const a = own.includes(picked) ? picked : own[0];
  const [repeat, again] = useState<number>();
  const [beside, together] = useState(false);
  const [feedback, answer] = useState('');
  const [asked, ask, sent] = useAsk(frame, () => [b.vow, b.met, h.active], busy);
  const progress = b.lessons[a];
  const rests = !artOn(h, a);
  const teacher = master(a);
  const advance = trained(b, a) && n >= 8 && !b.alternate.includes(a);
  const exercise = repeat !== undefined ? drills[a][repeat] : advance ? reverse[a] : drills[a][progress];
  const atForge = frame.area === 'shore' && distance(self, places.forge) <= 12 && !frame.combat;
  const atDummy = frame.area === 'shore' && distance(self, places.dummy) <= 3 && !frame.combat;
  const here = atDummy || (a === 'ward' && atForge);
  const act = (s: string) => {
    sent();
    send('path:art:' + s);
  };
  const unmet = reason(h, a, kit.bond);
  const trying = tried(h),
    ready = proven(b, a),
    rows = compare(b, a),
    back = awaited(b);
  /** A scene with a borrowed set, with the ferryman if he is asked along. */
  const play = (scene: string) => send('study:' + (beside && befriended(h) ? 'with:' : '') + scene);
  const title = (k: Art | 'none') => v(thing(k)),
    named = { art: title(a) };
  const go = (id: string, label: string) => (
    <Button onClick={() => track(frame.area === 'shore' ? id : 'ferry')}>
      {frame.area === 'shore' ? label : t('field.pinBoatHome')}
    </Button>
  );
  const goThere = go(teacher.pin, t(teacher.way));
  const near = a === 'ward' ? distance(self, places.forge) <= 12 : distance(self, places.dummy) <= 3;
  const known = blows[a].slice(0, progress);
  // From Hóa Kình on the comparison below names this art and the empty slot.
  const lanterns = [...paths, 'none' as const].flatMap((k) =>
    b.lanterns?.[k] && (n < 5 || (k !== a && k !== 'none')) ? [[k, b.lanterns[k]] as const] : [],
  );
  const questions = exercise && (
    <>
      <p>{t(exercise[0])}</p>
      {here && (
        <div className="world-row">
          {[0, 1].map((i) => (
            <Button
              key={i}
              disabled={busy}
              onClick={() => {
                if (repeat !== undefined) {
                  answer(i === exercise[3] ? t('study.right') : t(exercise[4]));
                  if (i === exercise[3]) again(undefined);
                  return;
                }
                answer(i === exercise[3] ? '' : t(exercise[4]));
                act((advance ? 'reverse' : 'study') + ':' + a + ':' + progress + ':' + i);
              }}
            >
              {t(exercise[i ? 2 : 1])}
            </Button>
          ))}
        </div>
      )}
      {feedback && <p>{feedback}</p>}
    </>
  );
  const empty = (kit.art !== 'none' || trying) && atForge && (
    <Button disabled={busy} onClick={() => act('set:none:0')}>
      {title('none')}
    </Button>
  );
  return (
    <>
      <p className="settings__label">
        {t('arena.set', { n: h.active + 1 })} · {title(trying ?? kit.art)}
        {(trying ?? kit.art) !== 'none' && !using
          ? ' · ' + t('study.paused')
          : trying
            ? ' · ' + t('study.onTrial')
            : kit.alternate && ' · ' + t('study.variant')}
      </p>
      <Choice
        label={t('relics.art')}
        className="choice--words"
        value={a}
        options={own.map((value) => ({ value, name: title(value), content: title(value) }))}
        onChange={(value) => {
          pick(value);
          again(undefined);
          answer('');
        }}
      />
      <h3 className="display">
        {v(thing(`${a}School`))} · {progress}/{drills[a].length}
      </h3>
      <p>{t(forms[a][0])}</p>
      {rests ? (
        <>
          <p className="world-unmet">{t('study.resting')}</p>
          {empty}
        </>
      ) : n < 4 ? (
        <>
          <p className="world-unmet">{t('craft.doorArts')}</p>
          <Button onClick={() => open('realm')}>{t('glossary.realm')}</Button>
        </>
      ) : (
        <>
          {teacher.words && (
            <p>
              {t(teacher.name)} · {t(teacher.words[progress])}
            </p>
          )}
          {befriended(h) && here && (
            <Button aria-pressed={beside} onClick={() => together(!beside)}>
              {t('study.withFerryman')}
            </Button>
          )}
          {repeat !== undefined ? (
            <>
              <p className="settings__label">{t('study.saved')}</p>
              {questions}
            </>
          ) : advance ? (
            <>
              <p className="settings__label">
                {v(numbered('realm', 8))} · {t('study.variant')}
              </p>
              <p>{t(narrow[a])}</p>
              {here && (
                <Button primary onClick={() => send('study:reverse:' + a)}>
                  {t('study.toBridge')}
                </Button>
              )}
              <details className="world-camps" key={a + ' reverse'}>
                <summary>{t('study.slowly')}</summary>
                <p>{t('study.slowlyVariant')}</p>
                {questions}
              </details>
            </>
          ) : (
            exercise && (
              <>
                <p className="settings__label">
                  {t('study.lesson', { n: progress + 1 })} · {t(teacher.name)}
                </p>
                <p>{t(blows[a][progress])}</p>
                {here && (
                  <Button primary onClick={() => play('art:' + a + ':' + progress)}>
                    {t('study.borrow')}
                  </Button>
                )}
                <details className="world-camps" key={a}>
                  <summary>{t('study.slowly')}</summary>
                  <p>{t('study.slowlyCounts')}</p>
                  {questions}
                </details>
              </>
            )
          )}
          {!here &&
            (frame.combat && frame.area === 'shore' && near ? (
              <p className="world-unmet">{t('field.isFighting')}</p>
            ) : (
              goThere
            ))}
          {!!known.length && here && (
            <details className="world-camps" key={a + ' known'}>
              <summary>{t('study.again')}</summary>
              {known.map((text, i) => (
                <button key={text} type="button" onClick={() => play('art:' + a + ':' + i)}>
                  {t(text)}
                </button>
              ))}
              {b.alternate.includes(a) && n >= 8 && (
                <button type="button" onClick={() => send('study:reverse:' + a)}>
                  {t(narrow[a])}
                </button>
              )}
            </details>
          )}
          <h3 className="display">{t('lessons.lanternTitle')}</h3>
          <p>
            {t('study.lantern')}
          </p>
          {here && (
            <div className="world-row">
              <Button onClick={() => play('lantern:' + a)}>{t('study.walkWith', named)}</Button>
              {atDummy && <Button onClick={() => play('lantern:none')}>{t('study.walkBare')}</Button>}
            </div>
          )}
          {lanterns.map(([k, w]) => (
            <p key={k}>
              {title(k)} · {v(walkText(w))}
            </p>
          ))}
          {a === 'breath' && (
            <>
              <p className="settings__label">
                {t('study.bond')} · {kit.bond ? v(thing(kit.bond)) : t('study.noBond')}
              </p>
              {families.map((f) => {
                const has = h.presets[h.active].pair.includes(f);
                const ready = trained(b, a) && validBond(h, f) && has && atForge;
                const bonded = b.bonds.includes(f);
                const lack = bonded
                  ? ''
                  : !validBond(h, f)
                    ? t('craft.forMastery')
                    : !has
                      ? t('craft.intoPair')
                      : '';
                const state = bonded
                  ? t('study.bonded')
                  : b.vow === f && !b.met
                    ? t('craft.withFamily')
                    : t('study.canLearn');
                const family = v(thing(f));
                return (
                  <div className="world-recipe" key={f}>
                    <div>
                      <p>
                        {family} · {h.mastery[f]}
                        {!lack && ' · ' + state}
                        {h.mastery[f] >= 960 && h.quests.includes('master-' + f) && ' · ' + t(verses[f])}
                      </p>
                      {lack && <p className="world-unmet">{lack}</p>}
                    </div>
                    {ready &&
                      kit.bond !== f &&
                      (bonded ? (
                        <Button disabled={busy} onClick={() => act('bond:' + f)}>
                          {t('study.choose', { family })}
                        </Button>
                      ) : b.vow !== f ? (
                        asked === f && b.vow ? (
                          <Confirm
                            label={t('study.vow', { family })}
                            busy={busy}
                            onConfirm={() => act('vow:' + f)}
                            onCancel={() => ask('')}
                          >
                            <p>{t('study.vowLoses', { family: v(thing(b.vow)) })}</p>
                          </Confirm>
                        ) : (
                          <Button disabled={busy} onClick={() => (b.vow && b.met ? ask(f) : act('vow:' + f))}>
                            {t('study.vow', { family })}
                          </Button>
                        )
                      ) : b.met ? (
                        <Button disabled={busy} onClick={() => act('bind:' + f)}>
                          {t('study.bind')}
                        </Button>
                      ) : null)}
                  </div>
                );
              })}
            </>
          )}
          {a === 'ward' && <p>{t('study.wardHow')}</p>}
          {b.alternate.includes(a) && <p>
              {t('study.variant')} · {t(forms[a][1])}
            </p>}
          {a === 'body' && !h.owned.includes('form') && (
            <p className="world-unmet">{t('study.noThird')}</p>
          )}
          {unmet ? (
            <p className="world-unmet">{v(unmet)}</p>
          ) : ready ? (
            trying === a && <p>{t('study.shown', named)}</p>
          ) : trying === a ? (
            <p className="world-unmet">{t(errands[a]!)}</p>
          ) : (
            <p>{t('study.tryFirst', named)}</p>
          )}
          {atForge ? (
            <div className="world-row">
              {!unmet && (ready || trying !== a) && (
                <Button
                  aria-pressed={!trying && kit.art === a && !kit.alternate}
                  disabled={busy}
                  onClick={() => act('set:' + a + ':0')}
                >
                  {!ready ? t('study.takeOut', named) : trying === a ? t('study.save', named) : t('study.use', named)}
                </Button>
              )}
              {!unmet && ready && b.alternate.includes(a) && (
                <Button
                  aria-pressed={!trying && kit.art === a && kit.alternate}
                  disabled={busy}
                  onClick={() => act('set:' + a + ':1')}
                >
                  {t('study.useVariant')}
                </Button>
              )}
              {empty}
            </div>
          ) : (
            (a !== 'ward' || here) && go('forge', t('relics.pin'))
          )}
          {trained(b, a) && n >= 6 && (
            <details className="world-camps">
              <summary>
                {v(numbered('realm', 6))} · {t('study.keepScene')}
              </summary>
              {here
                ? drills[a].map(([question], i) => (
                    <button
                      key={question}
                      type="button"
                      aria-pressed={b.situations[a] === i}
                      disabled={busy}
                      onClick={() => act('save:' + a + ':' + i)}
                    >
                      {t(question)}
                    </button>
                  ))
                : goThere}
              {here && b.situations[a] !== undefined && (
                <div className="world-row">
                  <Button onClick={() => send('study:saved:' + a)}>{t('study.setUp')}</Button>
                  <Button
                    onClick={() => {
                      answer('');
                      again(b.situations[a]);
                    }}
                  >
                    {t('study.revise')}
                  </Button>
                </div>
              )}
            </details>
          )}
          {n >= 7 && (
            <>
              <h3 className="display">
                {v(numbered('realm', 7))} · {v(thing('ferryman'))}
              </h3>
              <p>{v(ferryman(b))}</p>
              {b.parted && <p>{t('study.away')}</p>}
              {atDummy && (
                <Button onClick={() => send('study:ferry')}>{back ? t('study.hisWay') : t('study.withHim')}</Button>
              )}
              {atDummy && (b.mercy === undefined || back) && (
                <details className="world-camps">
                  <summary>{t('study.answerHim')}</summary>
                  <div className="world-row">
                    {back !== 'lead' && (
                      <Button disabled={busy} onClick={() => act('aid')}>
                        {t('study.aid')}
                      </Button>
                    )}
                    {back !== 'aid' && (
                      <Button disabled={busy} onClick={() => act('lead')}>
                        {t('study.lead')}
                      </Button>
                    )}
                  </div>
                </details>
              )}
            </>
          )}
          {n >= 5 && (
            <>
              <h3 className="display">{t('study.compare')}</h3>
              <p>{t('study.compareRule')}</p>
              {rows.camps.map(({ camp, tries }) => (
                <div key={camp}>
                  <p className="settings__label">{opening(placeIn(v, 'shore', 'camp' + camp))}</p>
                  {tries.map((s, i) => (
                    <p key={i}>
                      {title(i ? 'none' : a)} ·{' '}
                      {s ? t('study.cleared', { seconds: (s.ticks / HZ).toFixed(1), n: s.hits }) : t('study.notCleared')}
                    </p>
                  ))}
                </div>
              ))}
              <p className="settings__label">{t('lessons.lanternTitle')}</p>
              {rows.lantern.map((w, i) => (
                <p key={i}>
                  {title(i ? 'none' : a)} · {w ? v(walkText(w)) : t('study.noWalk')}
                </p>
              ))}
              {go('camp5', t('chronicle.pin', { place: placeIn(v, 'shore', 'camp5') }))}
            </>
          )}
        </>
      )}
    </>
  );
}
