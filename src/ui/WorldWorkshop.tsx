import { callingOf } from '../world/callings';
import { numbered, say, thing, type Said, type Word } from '../world/say';
import { number, opening, placeIn, useLines, useWords, whyNot } from './words';
import { Fragment, useEffect, useState } from 'react';
import {
  canTry,
  canWork,
  capacity,
  decorations,
  deposits,
  engraved,
  engravings,
  jobGrades,
  knownPatterns,
  lineOf,
  linePrice,
  lot,
  materials,
  nodesAt,
  orderSkill,
  patternPrice,
  quality,
  restOf,
  shelvedBy,
  slotOf,
  tariff,
  techniques,
  total,
  trades,
  upgrade,
  usedBy,
  wideHelps,
  work,
  type Decor,
  type Item,
  type Material,
} from '../world/workshop';
import { resolveHero, strength, type Hero } from '../world/build';
import { enabled } from '../world/journey';
import { orderPoints } from '../world/market';
import { hasStature } from '../world/progression';
import { distance, places } from '../world/shore';
import { serverNow } from '../net/world';
import { Button } from './parts/Button';
import { losses } from '../world/compare';
import { WorldCompare } from './WorldCompare';
import { Choice } from './parts/Choice';
import { Confirm } from './parts/Confirm';
import { Mark } from './parts/Mark';
import { wishFor } from './trial';
import type { AdventureProps } from './WorldAdventure';
import type { PlainKey } from '../i18n';

const describe = (h: Hero) => {
  const { power, tempo, max } = resolveHero(h),
    health = String(max);
  // Beside Lực chiến with its thousands, a dot can no longer stand for the decimal comma.
  return hasStature(h)
    ? say('bench.figuresMight', { power: number(power, 2), tempo: number(tempo, 2), health, might: strength(h).total })
    : say('bench.figures', { power: power.toFixed(1), tempo: tempo.toFixed(1), health });
};
const linePrices = {
  free: 'bench.priceFree',
  paper: 'bench.pricePaper',
  ash: 'bench.priceAsh',
} as const satisfies Record<string, PlainKey>;
/** The parts of the workshop. The page of the trades opens on the second one. */
const parts = { forge: 'bench.forge', jobs: 'bench.trades', materials: 'glossary.materials' } as const satisfies Record<string, PlainKey>;
type Part = keyof typeof parts;
type Offer = { cmd: string; name: string; rev: number };
export function WorldWorkshop({
  hero: h,
  frame,
  self,
  track,
  send,
  busy,
  jobsFirst = false,
  tab: first = '',
}: AdventureProps & { jobsFirst?: boolean }) {
  const t = useLines(h),
    v = useWords(h);
  const b = h.journey!.bench!,
    /** Whether every change is shown on the card first. */
    carded = frame.areaPreview || enabled(h, 'relics');
  const model = (it: Item) =>
    v(say('plan.gearAt', { gear: thing(it.model), level: it.level })) + (it.id === it.model ? '' : ' · ' + it.id.slice(1));
  const wares = (k: Material, n: number) => v(say(`wares.${k}`, { n })),
    listing = (all: string[]) => all.join(', '),
    turns = (from: number, to: number) => (
      <>
        {number(from, 2)} <Mark of="next" says={t('loadout.becomes')} /> {number(to, 2)}
      </>
    );
  // The marks are drawn on the blade, so nobody sees them on a hand wrap or a brush.
  const sword = callingOf(h) === 'sword';
  /** Of no use to anybody as long as there is nothing to ride. */
  const waits = (k: Material) => k === 'seat' && !enabled(h, 'pets');
  const shown = (k: Decor) =>
    waits(k) ? t('bench.seatWaits') : k === 'mold' && !sword ? t('bench.moldSword', { calling: t('glossary.sword') }) : t(`bench.${k}`);
  const on = enabled(h, 'jobs');
  const [tab, setTab] = useState<Part>(first === 'materials' ? first : jobsFirst && on ? 'jobs' : 'forge');
  const [chosen, choose] = useState(b.refs[h.active].weapon?.id ?? '');
  const [offer, ask] = useState<Offer>();
  const [count, size] = useState('1');
  const [idx, select] = useState(first.startsWith('trade') ? +first.slice(5) : (b.pin ?? 0));
  const [wrong, tryAgain] = useState(false);
  const can = canWork(h),
    ready = frame.area === 'shore' && distance(self, places.forge) <= 12 && !frame.combat;
  const now = serverNow(),
    here = { area: frame.area, areaPreview: frame.areaPreview, winter: frame.winter, iceOpen: frame.iceOpen, x: self.x, z: self.z },
    node = nodesAt(here);
  const usable = ready && can;
  const n = Number(count);
  const act = (arg: string) => send('path:shop:' + arg + '@' + tariff);
  useEffect(() => {
    if (offer && (h.version !== offer.rev || frame.combat || frame.dead || !ready)) ask(undefined);
  }, [offer, h.version, ready, frame.combat, frame.dead]);
  const offerFor = (cmd: string, name: string) => (
    <Button key={cmd} onClick={() => ask({ cmd, name, rev: h.version })}>
      {name}
    </Button>
  );
  /** Costs nothing and can be taken back, so it is not asked about. */
  const free = (cmd: string, name: string) => (
    <Button key={cmd} disabled={busy} onClick={() => act(cmd)}>
      {name}
    </Button>
  );
  const pointing = (id: string, label: PlainKey) => <Button onClick={() => track(id)}>{t(label)}</Button>;
  const quantity = (
    <Choice
      className="choice--words"
      label={t('bench.quantity')}
      value={count}
      onChange={size}
      options={['1', '5', '10'].map((value) => ({ value, name: value, content: value }))}
    />
  );
  const wideNote = (
    <p>
      {t('craft.wideRule')}
      {!wideHelps(h) && ' ' + t('bench.wideIdle')}
    </p>
  );
  const inventory = (
    <p>{v([say('loadout.ash', { amount: h.ash }), say('bench.stones', { n: b.issued - b.spent }), say('bench.blanks', { n: total(b, 'blank') })])}</p>
  );
  if (offer && offer.rev === h.version && usable) {
    const copy = structuredClone(h),
      next = copy.journey!.bench!;
    let result: Said = [],
      error: Word = '',
      trial: Hero | undefined;
    try {
      result = work(copy, here, offer.cmd, now);
      // A piece that arrives is shown as if it were put on, because that is what it is for.
      const arrived = enabled(h, 'relics') && next.items.find((x) => !b.items.some((y) => y.id === x.id));
      if (arrived) work((trial = structuredClone(copy)), here, 'equip:' + arrived.id + ':' + arrived.revision, now);
    } catch (e) {
      error = whyNot(e);
    }
    const changes = materials.filter((k) => total(b, k) !== total(next, k));
    const piece = /^decor:(\w+)/.exec(offer.cmd)?.[1] as Decor | undefined;
    return (
      <>
        <p className="settings__label">{t('bench.forgeSet', { n: h.active + 1 })}</p>
        <h3 className="display">{offer.name}</h3>
        {error ? (
          <>
            <p className="world-unmet">{v(error)}</p>
            <Button onClick={() => ask(undefined)}>{t('common.back')}</Button>
          </>
        ) : (
          <>
            <p>{v(result)}</p>
            {trial && <p>{t('relics.ifWorn', { n: h.active + 1 })}</p>}
            {carded ? (
              <WorldCompare before={h} after={trial ?? copy} workshop />
            ) : v(describe(h)) !== v(describe(copy)) && (
              <>
                <p>{t('bench.before')} · {v(describe(h))}</p>
                <p>{t('bench.after')} · {v(describe(copy))}</p>
                {hasStature(h) && !!losses(h, copy).length && (
                  <p className="world-alert">
                    {t('relics.lost')} {losses(h, copy).map(v).join(' · ')}
                  </p>
                )}
              </>
            )}
            {offer.cmd.endsWith(':wide') && wideNote}
            {piece && <p>{shown(piece)}</p>}
            <Confirm
              label={t('relics.confirm')}
              busy={busy}
              onConfirm={() => {
                ask(undefined);
                act(offer.cmd);
              }}
              onCancel={() => ask(undefined)}
            >
              {offer.cmd.startsWith('melt') && <p>{t('bench.meltRule')}</p>}
              {piece && <p>{t('bench.decorRule')}</p>}
              <p>
                {t('glossary.ash')} {turns(h.ash, copy.ash)} · {t('glossary.stone')} {turns(b.issued - b.spent, next.issued - next.spent)}
              </p>
              {!!changes.length && (
                <p>
                  {changes.map((k, i) => (
                    <Fragment key={k}>
                      {i > 0 && ' · '}
                      {v(thing(k))} {turns(total(b, k), total(next, k))} ({t('bench.bound', { amount: String(lot(next, k).bound) })})
                    </Fragment>
                  ))}
                </p>
              )}
            </Confirm>
          </>
        )}
      </>
    );
  }
  const it = b.items.find((i) => i.id === chosen) ?? b.items[0];
  const pick = it && b.refs[h.active][slotOf(it.model)];
  const q = it && upgrade(h, it),
    id = it && it.id + ':' + it.revision;
  const worn = it ? usedBy(b, it.id) : [];
  const others = it ? shelvedBy(h, it.id).map((c) => t(`glossary.${c}`)) : [];
  const slot = it && slotOf(it.model);
  const moulds = knownPatterns(h),
    mould = (k: number) => v(numbered('pattern', k));
  const tempering = it && it.level >= 8 && (!b.proof || (it.level === 9 && !b.badges.includes(it.id)));
  const grade = b.grades[idx],
    skill = b.skill[idx],
    product = techniques[idx * 4].id;
  return (
    <>
      <p className="settings__label">
        {t('bench.room', { set: h.active + 1, held: b.items.length, all: capacity })}
      </p>
      {inventory}
      <Choice
        label={t('bench.title')}
        className="choice--words"
        value={tab}
        options={(Object.keys(parts) as Part[]).filter((value) => on || value !== 'jobs').map((value) => ({ value, name: t(parts[value]), content: t(parts[value]) }))}
        onChange={(id) => setTab(id as Part)}
      />
      {!can ? (
        <p className="world-unmet">{t('craft.needBook')}</p>
      ) : (
        !ready && (
          <div className="world-row">
            <p className="world-unmet">{frame.combat ? t('field.isFighting') : t('bench.atForge')}</p>
            {frame.area === 'shore' ? pointing('forge', 'relics.pin') : pointing('ferry', 'field.pinBoatHome')}
          </div>
        )
      )}
      {tab === 'forge' && (
        <>
          {!it ? (
            <p className="world-unmet">{t('craft.openGear')}</p>
          ) : (
            <>
              <div className="choice choice--words world-row" role="group" aria-label={t('bench.choosePiece')}>
                {b.items.map((x) => (
                  <button
                    key={x.id}
                    className="choice__option"
                    aria-pressed={x.id === it.id}
                    onClick={() => {
                      choose(x.id);
                      tryAgain(false);
                    }}
                  >
                    {model(x)}
                  </button>
                ))}
              </div>
              <h3 className="display">
                {model(it)} · {v(quality(it.level))}
              </h3>
              <p>
                {worn.length
                  ? t('bench.usedIn', { sets: listing(worn.map((i) => String(i + 1))) })
                  : others.length
                    ? t('bench.usedBy', { others: listing(others) })
                    : t('bench.inChest')}
                {it.guarded && ' · ' + t('bench.guarded')}
              </p>
              <p>
                {v(describe(h))} ·{' '}
                {slot === 'weapon'
                  ? t('bench.powerPve', { share: String(it.level * 0.5) })
                  : t('bench.moreHealth', { share: it.level })}
              </p>
              {it.level < 9 ? (
                <div className="world-recipe">
                  <p>
                    +{q.n} · {listing([say('bench.stones', { n: q.crystals }), say('loadout.ash', { amount: q.ash }), say('bench.blanks', { n: q.blanks })].map(v))}
                  </p>
                  {q.missing.length ? (
                    <p className="world-unmet">{v(q.missing)}</p>
                  ) : (
                    usable && offerFor('raise:' + id, t('bench.raise', { level: q.n }))
                  )}
                </div>
              ) : (
                <>
                  <p>
                    {b.badges.includes(it.id)
                      ? t('craft.badgeStill')
                      : t('bench.stillWay')}
                  </p>
                  <p>
                    {t(b.pure?.includes(it.id) ? 'craft.badgePure' : 'craft.badgeWay')}
                  </p>
                </>
              )}
              {it.level >= 2 && !b.learned && usable && (
                <>
                  <p>{t('bench.question')}</p>
                  {wrong && <p>{t('bench.wrong')}</p>}
                  <div className="world-row">
                    <Button onClick={() => tryAgain(true)}>{t('lessons.wide')}</Button>
                    {free('lesson:blank', t('things.none'))}
                  </div>
                </>
              )}
              {tempering && (
                <p>{t('craft.bringToDummy')}</p>
              )}
              {(tempering || (it.level === 9 && !b.pure?.includes(it.id))) &&
                frame.area === 'shore' &&
                pointing('dummy', 'field.pinDummy')}
              {it.level >= 3 && slot === 'weapon' && wideNote}
              {it.level >= 3 &&
                it.lines.map((tone, i) => {
                  const line = lineOf(slot),
                    next = tone === 'plain' ? line : 'plain',
                    using = pick?.id === it.id && pick.line === i;
                  return (
                    <div key={i} className="world-recipe">
                      <p>
                        {t('bench.line', { n: i + 1 })} · {t(engravings[tone])}
                        {using && ' · ' + t('relics.alternate-true')}
                      </p>
                      {tone === 'plain' && <p>{t(engravings[line])}</p>}
                      {tone === 'plain' && using && canTry(h, slot) && (
                        <>
                          <p>{t('bench.tryRule')}</p>
                          {frame.area === 'shore' && (
                            <Button
                              onClick={() => {
                                wishFor(slot);
                                track('dummy');
                              }}
                            >
                              {t('bench.tryLine', { line: v(engraved(line)) })}
                            </Button>
                          )}
                        </>
                      )}
                      {usable && (
                        <div className="world-row">
                          {offerFor(
                            'line:' + id + ':' + i + ':' + next,
                            (tone === 'plain' ? t('loadout.carve') : t('bench.lineOff')) + ' · ' + t(linePrices[linePrice(b, it, i, next)]),
                          )}
                          {pick?.id === it.id &&
                            !using &&
                            offerFor('switch:' + id + ':' + i, t('bench.useLine', { n: i + 1 }))}
                        </div>
                      )}
                    </div>
                  );
                })}
              {usable && (
                <div className="world-row">
                  {pick?.id !== it.id && offerFor('equip:' + id, t('loadout.equip'))}
                  {free('protect:' + id, it.guarded ? t('bench.unguard') : t('bench.guard'))}
                  {offerFor('copy:' + id, t('bench.copy'))}
                  {!it.guarded &&
                    !worn.length &&
                    !others.length &&
                    it.id !== it.model &&
                    offerFor('melt:' + id, t('bench.melt'))}
                </div>
              )}
            </>
          )}
          {b.waiting.map((x) => (
            <div key={x.id}>
              <p>
                {t('bench.waiting')} · {model(x)}
              </p>
              {usable && (enabled(h, 'relics') ? offerFor : free)('take:' + x.id, t('bench.takeIn'))}
            </div>
          ))}
          {/* The first mould comes with chapter V, and that one waits for the dungeons. */}
          {enabled(h, 'story') && (moulds.length > 0 || enabled(h, 'runs')) && (
            <div className="world-recipe">
              <p>
                {sword
                  ? t('bench.mouldRule')
                  : t('bench.mouldSword', { calling: t('glossary.sword') })}
              </p>
              {!moulds.length ? (
                <p className="world-unmet">{t('bench.mouldFirst')}</p>
              ) : (
                can && (
                  <div className="world-row">
                    {moulds.map((k) =>
                      b.pattern === k
                        ? free('pattern:0', t('bench.mouldOff', { mould: mould(k) }))
                        : free('pattern:' + k, t('bench.mouldOn', { mould: mould(k) })),
                    )}
                    {usable &&
                      moulds.length === 1 &&
                      offerFor('mould', t('bench.mouldLearn', { mould: mould(3 - moulds[0]), ash: patternPrice }))}
                  </div>
                )
              )}
            </div>
          )}
          <p>
            {t('bench.stoneRule', { issued: b.issued, spent: b.spent })}
          </p>
        </>
      )}
      {tab === 'jobs' && on && (
        <>
          <Choice
            label={t('field.professions')}
            className="choice--words"
            value={String(idx)}
            options={trades.map((value) => ({ value: String(value), name: v(numbered('trade', value)), content: v(numbered('trade', value)) }))}
            onChange={(i) => select(+i)}
          />
          <h3 className="display">
            {v(numbered('trade', idx))} · {t('plan.grade', { n: grade + 1 })}
          </h3>
          <p>
            {t('bench.work', { amount: String(skill) })} · {t('bench.delivered', { n: b.orders[idx] })}
          </p>
          <div className="world-row">
            {can &&
              free('pin:' + (b.pin === idx ? 'off' : idx), b.pin === idx ? t('bench.unpinTrade') : t('bench.pinTrade'))}
            {usable &&
              offerFor(
                'order:' + idx + ':' + b.orders[idx],
                t('bench.deliver', { goods: wares(product, 3), work: orderSkill }),
              )}
          </div>
          {deposits.map(
            (d, i) =>
              d.job === idx && (
                <div key={i} className="world-row">
                  <p>
                    {opening(placeIn(v, d.area, d.id))} · {v(thing(d.area))} ·{' '}
                    {restOf(b, i, now) ? t('field.timeLeft', { time: restOf(b, i, now) }) : t('bench.due')}
                    {h.journey!.wallet?.job && i >= orderPoints && ' · ' + t('bench.notForOrder')}
                  </p>
                  {can && node === i && !frame.combat ? (
                    b.due[i] > now ? null : free('gather:' + i, t('field.gatherGood', { good: v(thing(product)) }))
                  ) : (
                    <Button onClick={() => track(d.area === frame.area ? d.id : 'ferry')}>
                      {d.area === frame.area ? t('bench.pinPoint') : t('bench.toBoat')}
                    </Button>
                  )}
                </div>
              ),
          )}
          {grade < 3 && (
            <p>
              {t('bench.nextGrade', { work: String(jobGrades[grade + 1]), goods: wares(techniques[idx * 4 + grade].id, 1) })}
            </p>
          )}
          {usable &&
            grade < 3 &&
            skill >= jobGrades[grade + 1] &&
            offerFor('learn:' + idx + ':' + (grade + 1), t('bench.learnGrade', { n: grade + 2 }))}
          {quantity}
          {techniques.slice(idx * 4, idx * 4 + 4).map(({ id, cost }, i) => (
            <div className="world-recipe" key={id}>
              <p>
                {v(thing(id))}
                {i <= grade &&
                  ' · ' +
                    (Object.keys(cost).length
                      ? t('bench.takes', {
                          goods: Object.entries(cost)
                            .map(([k, each]) => wares(k as Material, each! * n))
                            .join(' · '),
                        })
                      : t('bench.fromCamps'))}
              </p>
              {i > grade && <p className="world-unmet">{t('bench.needsGrade', { n: i + 1 })}</p>}
              {waits(id) && <p>{t('bench.seatWaits')}</p>}
              {i <= grade &&
                usable &&
                !!Object.keys(cost).length &&
                offerFor('make:' + (idx * 4 + i) + ':' + n, t('bench.make', { goods: wares(id, n) }))}
            </div>
          ))}
        </>
      )}
      {tab === 'materials' && (
        <>
          <p>{t('bench.chestRule')}</p>
          {quantity}
          {materials
            .filter((k) => total(b, k) || ['blank', 'reed', 'ore'].includes(k))
            .map((k) => (
              <div className="world-recipe" key={k}>
                <p>
                  {v(thing(k))} · {t('bench.held', { amount: String(total(b, k)) })} · {t('bench.bound', { amount: String(lot(b, k).bound) })}
                </p>
                {usable &&
                  ['blank', 'reed', 'ore'].includes(k) &&
                  offerFor(
                    'buy:' + k + ':' + n,
                    t('bench.buy', { goods: wares(k, n), ash: (k === 'blank' ? 15 : 5) * n }),
                  )}
              </div>
            ))}
          {usable && b.items.some((x) => x.level === 9) && offerFor('exchange', t('bench.exchange'))}
          {on && (
            <>
              <h3 className="display">{t('bench.ornaments')}</h3>
              {decorations.map((k) => {
                const made = techniques.findIndex(({ id }) => id === k),
                  set = b.decor?.[k];
                if (waits(k) && set === undefined && !total(b, k)) return null;
                return (
                  <div className="world-recipe" key={k}>
                    <p>
                      {v(thing(k))}
                      {set !== undefined && ' · ' + (set ? t('bench.setUp') : t('bench.away'))} · {shown(k)}
                    </p>
                    {set !== undefined ? (
                      can && free('decor:' + k + ':' + (1 - set), set ? t('bench.putAway') : t('bench.setUpAgain'))
                    ) : total(b, k) ? (
                      usable && offerFor('decor:' + k + ':1', t('bench.decorate', { goods: wares(k, 1) }))
                    ) : (
                      <p className="world-unmet">
                        {t('bench.madeBy', { goods: wares(k, 1), trade: v(numbered('trade', Math.floor(made / 4))), n: (made % 4) + 1 })}
                      </p>
                    )}
                  </div>
                );
              })}
            </>
          )}
        </>
      )}
    </>
  );
}
