import { useEffect, useState } from 'react';
import type { PlainKey } from '../i18n';
import { useT } from '../i18n/useT';
import {
  complaints,
  crests,
  dayparts,
  dayOf,
  dyes,
  exhibits,
  greetings,
  helped,
  hoursOf,
  lightPrices,
  notices,
  projects,
  projectGoal,
  ranks,
  shares,
  standing,
  type GuildListing,
  type Report,
} from '../world/community';
import { numbered, readSaid } from '../world/say';
import { guildRead, type Cut } from '../world/pages';
import { feeQuestions, refundReasons, remaining } from '../world/market';
import { display, memories } from '../world/heritage';
import { enabled } from '../world/journey';
import { lot } from '../world/workshop';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';
import { Confirm, useAsk } from './parts/Confirm';
import { atDock, ToDock } from './parts/Dock';
import { Opening } from './parts/Opening';
import { tap } from './parts/tap';
import { dayAndHour, useLines, useWords } from './words';
import type { AdventureProps } from './WorldAdventure';
import { Lend } from './WorldLend';
import { BooksReport, ParcelCase } from './WorldParcel';
export function useHall(send: AdventureProps['send'], available = true) {
  useEffect(() => {
    if (available) send('hall:read');
  }, [available]);
  return (id: string) => send('hall:' + id);
}
export function Pager({ at, go }: { at: Cut; go: (page: number) => void }) {
  const t = useT('world');
  if (at.pages < 2) return null;
  return (
    <div className="world-row" role="group" aria-label={t('trade.page')}>
      {at.page > 0 && <Button onClick={() => go(at.page - 1)}>{t('trade.pageBefore')}</Button>}
      <span className="settings__label">
        {at.page + 1}/{at.pages}
      </span>
      {at.page + 1 < at.pages && <Button onClick={() => go(at.page + 1)}>{t('trade.pageAfter')}</Button>}
    </div>
  );
}
/** Search and pages of the guild list. The server keeps the last page, so a refresh does not jump back. */
export function useDirectory(ask: (cmd: string) => void, saved = '') {
  const t = useT('world');
  const [typed, write] = useState<string>();
  const find = typed ?? saved;
  const search = (text: string) => ask(guildRead(0, text));
  const field = (
    <div className="world-row">
      <input
        className="world-field"
        placeholder={t('guild.findName')}
        aria-label={t('guild.findName')}
        value={find}
        maxLength={20}
        onChange={(e) => write(e.target.value.replace(/[^\p{L}\p{M}0-9 ]/gu, ''))}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Enter') search(find);
        }}
      />
      <Button onClick={() => search(find)}>{t('guild.find')}</Button>
      {find && (
        <Button
          onClick={() => {
            write('');
            search('');
          }}
        >
          {t('guild.showAll')}
        </Button>
      )}
    </div>
  );
  return { field, turn: (page: number) => ask(guildRead(page, saved)) };
}
/** Parts of the day, any number of them, written down together. */
type HoursProps = { label: string; value?: number; busy?: boolean; save(n: number): void };
function Hours({ label, value = 0, busy, save }: HoursProps) {
  const t = useT('world');
  const [n, set] = useState(value);
  useEffect(() => set(value), [value]);
  return (
    <>
      <p className="settings__label">{label}</p>
      <div role="group" aria-label={label} className="choice choice--words">
        {dayparts.map(([name, span], i) => (
          <button
            key={name}
            type="button"
            className="choice__option"
            aria-label={t('guild.span', { part: t(name), hours: span })}
            aria-pressed={!!(n & (1 << i))}
            {...tap(() => set(n ^ (1 << i)))}
          >
            {t(name)}
          </button>
        ))}
      </div>
      {n !== value && (
        <Button disabled={busy} onClick={() => save(n)}>
          {t('guild.saveHours')}
        </Button>
      )}
    </>
  );
}
/** Lines of the history that show before somebody asks for the rest. */
const recent = 8;
const tabs = {
  guild: 'guild.title',
  near: 'guild.near',
  privacy: 'field.privacy',
  support: 'guild.support',
} as const satisfies Record<string, PlainKey>;
type Tab = keyof typeof tabs;
export function WorldCommunity({ hero: h, hall: v, frame, send, self, track, busy, tab: first }: AdventureProps) {
  const t = useLines(h),
    words = useWords(h);
  const act = useHall(send);
  const directory = useDirectory(act, v?.look.find);
  const [tab, set] = useState((first as Tab | undefined) ?? (frame.run ? 'near' : 'guild')),
    [name, write] = useState(''),
    [crest, pick] = useState('0'),
    [member, detail] = useState(''),
    [whole, unroll] = useState(false);
  const s = h.journey!.friends!,
    g = v?.guild,
    chief = g?.members.find((m) => m.id === g.owner),
    rank = s.guild?.rank ?? -1,
    shelf = display(h),
    own = g?.members.find((m) => m.id === self.id),
    blanks = h.journey!.bench ? lot(h.journey!.bench, 'blank').bound : 0,
    full = !!own && standing(own, v!.at) > 0,
    /** The keepsake at his own dock, while the guild shows another one of his or none. */
    gift = shelf !== undefined && own?.display !== memories[shelf] && enabled(h, 'home') ? words(numbered('memory', shelf)) : '',
    lights = g?.lights ?? 0,
    price: number | undefined = lightPrices[lights];
  const here = atDock(frame, self) && !frame.combat && !frame.dead,
    /** Of a guild that waits to be dissolved the server takes nothing but this. The line under its name says so. */
    stands = (cmd: string) => !g?.closing || /^(collect|cancel|leave|expel|review|safe)/.test(cmd);
  const [asked, confirm, sent] = useAsk(
    frame,
    (id) =>
      g && [g.id, g.owner, g.lights, g.closing, g.successor?.id, g.members.length, /^(give|lamps):/.test(id) && here],
    busy,
  );
  const open: Tab[] = [...(enabled(h, 'guild') ? (['guild'] as const) : []), 'near', 'privacy', ...(v?.staff ? (['support'] as const) : [])];
  const rankName = (n: number) => words(numbered('rank', n)),
    hours = (n?: number) => hoursOf(n).map((part) => t(part)).join(', '),
    // The books keep the names of the keepsakes and the works in the words of whoever wrote them down.
    keepsake = (name: string) => (memories.includes(name) ? words(numbered('memory', memories.indexOf(name))) : name),
    work = (name: string) => (projects.includes(name) ? words(numbered('project', projects.indexOf(name))) : name),
    left = (until: number) => words(remaining(until - v!.at));
  const guild = (a: string) => act('guild:' + a);
  const safe = (a: string) => act('safe:' + a);
  /** `open` is false for what the server refuses for now. A line beside it says why. */
  const order = (label: string, cmd: string, open = true, primary = false) => (
    <Button primary={primary} disabled={busy || !open || !stands(cmd)} onClick={() => guild(cmd)}>
      {label}
    </Button>
  );
  /** `cost` says what is spent, lost or changed by it. */
  const ask = (label: string, id: string, cost = '', open = true) =>
    asked === id ? (
      <Confirm
        label={t('relics.confirm') + ' · ' + label}
        busy={busy}
        onConfirm={() => {
          sent();
          if (/^(review|safe):/.test(id)) act(id);
          else guild(id);
        }}
        onCancel={() => confirm('')}
      >
        {cost && <p>{cost}</p>}
      </Confirm>
    ) : (
      <Button disabled={busy || !open || !stands(id)} onClick={() => confirm(id)}>
        {label}
      </Button>
    );
  /** The question about a ticket stands at the foot, away from its ticket, so it names it. */
  const decide =
    (r: Report) =>
    (label: string, id: string, cost = '') =>
      ask(label, id, t('guild.ticket', { id: r.id.slice(0, 8), name: r.target.name }) + ' ' + cost);
  const money = (n: number) => t('trade.coins', { n });
  const page = open.includes(tab) ? tab : 'near';
  const about = (a: GuildListing) => (
    <>
      <p>
        {t(crests[a.crest])} · {a.name} · {a.id.slice(0, 4)} · {a.count}/24
      </p>
      {(a.hours || a.greet !== undefined) && (
        <p>
          {[
            a.hours && t('guild.usually') + ' · ' + hours(a.hours),
            a.greet !== undefined && '“' + t(greetings[a.greet]) + '”',
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      )}
    </>
  );
  const door = (a: GuildListing) =>
    a.closed ? (
      <p>{t('guild.closing')}</p>
    ) : a.count >= 24 && !a.asked && !a.invited ? (
      <p className="world-unmet">{t('guild.full')}</p>
    ) : a.invited ? (
      <div className="world-row">
        {order(t('arena.accept'), 'join:' + a.id)}
        {order(t('arena.decline'), 'withdraw:' + a.id)}
      </div>
    ) : (
      order(a.asked ? t('guild.withdraw') : t('guild.apply'), (a.asked ? 'withdraw:' : 'apply:') + a.id)
    );
  return (
    <>
      <Choice
        label={words(numbered('project', 0))}
        className="choice--words"
        options={open.map((value) => ({ name: t(tabs[value]), value, content: t(tabs[value]) }))}
        value={page as string}
        onChange={(value) => {
          set(value as Tab);
          confirm('');
          detail('');
        }}
      />
      {!v ? (
        <Opening what={t('guild.book')} ask={() => act('read')} />
      ) : (
        <>
          {page === 'guild' &&
            (!h.linked ? (
              <p className="world-unmet">
                {t('guild.needsAccount')}
              </p>
            ) : !g ? (
              <>
                {directory.field}
                {v.directory.length === 0 && <p>{t('guild.none')}</p>}
                {v.directory.map((a) => (
                  <div key={a.id} className="world-recipe">
                    {about(a)}
                    {door(a)}
                  </div>
                ))}
                <Pager at={v.guildPage} go={directory.turn} />
                <p className="settings__label">{t('guild.found')}</p>
                <input
                  className="world-field"
                  placeholder={t('guild.name')}
                  aria-label={t('guild.name')}
                  value={name}
                  maxLength={20}
                  onChange={(e) => write(e.target.value)}
                  onKeyDown={(e) => e.stopPropagation()}
                />
                <Choice
                  label={t('guild.emblem')}
                  className="choice--words"
                  options={crests.map((name, i) => ({ name: t(name), value: String(i), content: t(name) }))}
                  value={crest}
                  onChange={pick}
                />
                {!h.quests.includes('lake') ? (
                  <p className="world-unmet">{t('guild.bellFirst')}</p>
                ) : (
                  !here && <ToDock what={'guild.foundAtDock'} {...{ frame, track }} />
                )}
                {order(t('guild.create'), 'create:' + crest + ':' + name, here && h.quests.includes('lake'), true)}
              </>
            ) : (
              <>
                <p className="settings__label">
                  {t(crests[g.crest])} · {g.name} · {g.id.slice(0, 4)} · {g.members.length}/24
                </p>
                <p>
                  {own && own !== chief
                    ? t('guild.underMaster', { rank: rankName(standing(own, v.at)), name: chief?.name ?? '' })
                    : t('guild.youMaster')}
                  {!!g.hours && ' · ' + t('guild.usuallyAt', { hours: hours(g.hours) })}
                </p>
                {g.greet !== undefined && <p>“{t(greetings[g.greet])}”</p>}
                {own && !full && (
                  <p>
                    {t('guild.trial', { time: left(own.trial ?? 0) })}
                  </p>
                )}
                {g.closing && (
                  <p className="world-unmet">
                    {g.closing > v.at ? (
                      t('guild.closingIn', { time: left(g.closing) })
                    ) : (
                      t('account.guildWaits')
                    )}
                  </p>
                )}
                <p className="settings__label">
                  {t('guild.board')} · {words(numbered('notice', g.message))}
                </p>
                {!!g.takers?.length && (
                  <p>
                    {t('guild.takers')} ·{' '}
                    {g.members
                      .filter((m) => g.takers!.includes(m.id))
                      .map((m) => m.name)
                      .join(', ')}
                  </p>
                )}
                {!g.closing &&
                  (g.takers?.includes(self.id)
                    ? order(t('guild.dropJob'), 'drop')
                    : full
                      ? order(t('guild.takeJob'), 'take:' + g.message)
                      : null)}
                {!here && !g.closing && (gift || g.stage < projects.length || price !== undefined) && (
                  <ToDock what={'guild.workAtDock'} {...{ frame, track }} />
                )}
                {enabled(h, 'home') && (
                  <>
                    {exhibits(g).length > 0 && (
                      <p>
                        {t('guild.shelf')} ·{' '}
                        {exhibits(g)
                          .map((e) => t('guild.exhibit', { keepsake: keepsake(e.what), name: e.name }))
                          .join(' · ')}
                      </p>
                    )}
                    <div className="world-row">
                      {gift && order(t('guild.show', { keepsake: gift }), 'exhibit', here)}
                      {own?.display && order(t('guild.collect'), 'collect')}
                    </div>
                  </>
                )}
                {g.stage < projects.length ? (
                  <>
                    <p className="settings__label">
                      {words(numbered('project', g.stage))} · {t('guild.workDone', { points: String(g.points), goal: projectGoal(g.stage) })}
                    </p>
                    <p>
                      {t('guild.lampRule', { lamps: String(s.lamps), hunted: s.hunted })}
                    </p>
                    <p>
                      {t('guild.guideRule')}
                      {!!s.led && ' · ' + t('guild.guideHas', { n: s.led })}
                    </p>
                    <p>{t('guild.workRule', { n: own ? helped(g, own) : 0 })}</p>
                    <div className="world-row">
                      {order(t('guild.giveLight', { n: shares.light }), 'give:light', here)}
                      {ask(
                        t('guild.giveBlank', { n: shares.blank }),
                        'give:blank',
                        t('guild.blankCost', { held: String(blanks) }),
                        here,
                      )}
                      {!!s.led && order(t('guild.giveGuide', { n: shares.guide }), 'give:guide', here)}
                    </div>
                  </>
                ) : (
                  <p>{t('guild.allDone')}</p>
                )}
                {g.stage > 0 && !g.closing && (
                  <>
                    <p className="settings__label">{t('guild.moreLamps', { n: lights })}</p>
                    {price === undefined ? (
                      <p>{t('guild.lampsFull')}</p>
                    ) : h.ash < price ? (
                      <p className="world-unmet">
                        {t('guild.lampShort', { n: lights + 1, price, ash: h.ash })}
                      </p>
                    ) : (
                      ask(
                        t('guild.hangLamp', { n: lights + 1, price }),
                        'lamps:' + lights,
                        t('guild.lampCost', { price, left: String(h.ash - price) }),
                        here,
                      )
                    )}
                  </>
                )}
                {s.earned.length > 0 && <p>
                    {t('chronicle.keepsakes')} · {s.earned.map(work).join(' · ')}
                  </p>}
                {g.requests.map((r) => (
                  <div className="world-recipe" key={r.id}>
                    <p>{t('guild.request', { name: r.name })}</p>
                    <div className="world-row">
                      {order(t('guild.admit'), 'accept:' + r.id)}
                      {order(t('arena.decline'), 'deny:' + r.id)}
                    </div>
                  </div>
                ))}
                <p className="settings__label">{t('field.members')}</p>
                {g.members.map((m) => (
                  <div key={m.id}>
                    <Button onClick={() => detail(m.id === member ? '' : m.id)}>
                      {[
                        m.name,
                        rankName(standing(m, v.at)),
                        t('guild.points', { n: m.points }),
                        hours(m.hours),
                        enabled(h, 'home') && m.display && keepsake(m.display),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Button>
                    {member === m.id && (
                      <div className="world-row">
                        {rank >= 2 && rank > m.rank && (
                          <>
                            {ranks.map(
                              (i) =>
                                i !== standing(m, v.at) &&
                                i < rank && <span key={i}>{order(rankName(i), 'role:' + m.id + ':' + i)}</span>,
                            )}
                            {ask(t('guild.expel'), 'expel:' + m.id, t('guild.expelRule', { name: m.name }))}
                          </>
                        )}
                        {m.rank === 2 &&
                          rank === 3 &&
                          ask(t('guild.handOver'), 'offer:' + m.id, t('guild.handOverRule', { name: m.name }))}
                        {m.rank === 2 &&
                          rank === 2 &&
                          v.at - g.active >= 2592000000 &&
                          ask(
                            t('guild.propose'),
                            'elect:' + m.id,
                            t('guild.proposeRule', { name: m.name }),
                          )}
                        {(v.near.some((p) => p.id === m.id) || (full && v.mates?.includes(m.id))) && (
                          <Button onClick={() => send('team:invite-' + m.id)}>{t('guild.toParty')}</Button>
                        )}
                        {m.id !== self.id && (
                          <Button disabled={busy} onClick={() => safe('block:' + m.id)}>
                            {t('arena.block')}
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
                {g.successor && (
                  <>
                    <p>
                      {t('guild.proposed', { name: g.members.find((m) => m.id === g.successor?.id)?.name ?? '' })}
                    </p>
                    <div className="world-row">
                      {order(g.successor.voters ? t('guild.vote') : t('guild.takeOver'), 'agree')}
                      {order(t('guild.unpropose'), 'undo')}
                    </div>
                  </>
                )}
                {rank >= 2 && (
                  <>
                    <p className="settings__label">{t('guild.post')}</p>
                    <p className="world-unmet">
                      {t('guild.posted')} · {words(numbered('notice', g.message))}
                    </p>
                    <div className="world-row">
                      {notices.map((i) => (
                        <Button
                          key={i}
                          disabled={busy || i === g.message || !!g.closing}
                          onClick={() => guild('notice:' + i)}
                        >
                          {words(numbered('notice', i))}
                        </Button>
                      ))}
                    </div>
                  </>
                )}
                {!g.closing && (
                  <>
                    <Hours label={t('guild.yourHours')} value={own?.hours} busy={busy} save={(n) => guild('hours:me:' + n)} />
                    {rank === 3 && (
                      <Hours label={t('guild.itsHours')} value={g.hours} busy={busy} save={(n) => guild('hours:guild:' + n)} />
                    )}
                  </>
                )}
                {rank === 3 && !g.closing && g.stage > 1 && (
                  <>
                    <p className="settings__label">{t('guild.lampColour')}</p>
                    <Choice
                      label={t('guild.lampColour')}
                      className="choice--words"
                      options={dyes.map((i) => ({ name: words(numbered('dye', i)), value: String(i), content: words(numbered('dye', i)) }))}
                      value={String(g.dye ?? 0)}
                      onChange={(i) => !busy && i !== String(g.dye ?? 0) && guild('dye:' + i)}
                    />
                    <p className="settings__label">{t('guild.greeting')}</p>
                    <Choice
                      label={t('guild.greeting')}
                      className="choice--words"
                      options={greetings.map((name, i) => ({ name: t(name), value: String(i), content: t(name) }))}
                      value={String(g.greet ?? '')}
                      onChange={(i) => !busy && i !== String(g.greet ?? '') && guild('greet:' + i)}
                    />
                  </>
                )}
                <p className="settings__label">{t('guild.changes')}</p>
                {g.log.slice(0, whole ? undefined : recent).map((line, i) => {
                  const said = readSaid(v.told?.[i]);
                  return <p key={i}>{said ? dayOf(line) + words(said) : line}</p>;
                })}
                {!whole && g.log.length > recent && <Button onClick={() => unroll(true)}>{t('guild.wholeBook')}</Button>}
                {rank === 3
                  ? g.closing
                    ? order(t('guild.keep'), 'cancel')
                    : ask(t('guild.dissolve'), 'close:' + g.id, t('guild.dissolveRule'))
                  : ask(t('guild.leave'), 'leave', t('guild.leaveRule'))}
              </>
            ))}
          {page === 'near' && (
            <>
              {!v.near.length && <p>{t('guild.nobody')}</p>}
              {v.near.map((p) => (
                <div className="world-recipe" key={p.id}>
                  <p>
                    {p.name} · {p.id.slice(0, 4)}
                  </p>
                  {p.guild && enabled(h, 'guild') && (
                    <>
                      {about(p.guild)}
                      {!g && h.linked && door(p.guild)}
                    </>
                  )}
                  <div className="world-row">
                    {rank >= 2 &&
                      !g?.closing &&
                      !g?.members.some((m) => m.id === p.id) &&
                      order(t('guild.invite'), 'invite:' + p.id)}
                    <Button disabled={busy} onClick={() => safe((s.muted.includes(p.id) ? 'unmute:' : 'mute:') + p.id)}>
                      {s.muted.includes(p.id) ? t('guild.unmute') : t('guild.mute')}
                    </Button>
                    <Button disabled={busy} onClick={() => safe('block:' + p.id)}>
                      {t('arena.block')}
                    </Button>
                    <Button onClick={() => detail(member === p.id ? '' : p.id)}>{t('guild.report')}</Button>
                  </div>
                  {member === p.id && (
                    <>
                      <p>{t('guild.reportWhy')}</p>
                      {complaints.map((c, i) => (
                        <Button
                          key={c}
                          disabled={busy}
                          onClick={() => {
                            safe('report:' + p.id + ':' + i);
                            detail('');
                          }}
                        >
                          {t(c)}
                        </Button>
                      ))}
                    </>
                  )}
                </div>
              ))}
            </>
          )}
          {page === 'privacy' && (
            <>
              <p>{t('guild.privacyRule')}</p>
              <Button disabled={busy} onClick={() => safe('quiet')}>{s.quiet ? t('guild.openInvites') : t('guild.closeInvites')}</Button>
              <Lend hero={h} toggle={() => safe('shade')} busy={busy} />
              {s.blocks.map((p) => (
                <Button key={p.id} disabled={busy} onClick={() => safe('unblock:' + p.id)}>
                  {t('guild.unblock', { name: p.name })}
                </Button>
              ))}
              {s.muted.map((id) => (
                <Button key={id} disabled={busy} onClick={() => safe('unmute:' + id)}>
                  {t('guild.unmute')} · {id.slice(0, 4)}
                </Button>
              ))}
            </>
          )}
          {page === 'support' && v.market?.books && <BooksReport books={v.market.books} />}
          {page === 'support' &&
            v.cases?.map((r) => (
              <div key={r.id}>
                <p>
                  {r.id.slice(0, 8)} · {r.target.name} · {t(complaints[r.reason])}
                </p>
                {!r.review && !r.parcel && (
                  <p>
                    {dayAndHour(r.at)} · {t('guild.reporter', { id: r.from.slice(0, 6) })}
                    {r.ref && ' · ' + t('guild.match', { id: r.ref })}
                  </p>
                )}
                {r.parcel ? (
                  <ParcelCase ticket={r} me={self.id} now={v.at} ask={decide(r)} />
                ) : r.review ? (
                  <>
                    <p>
                      {t('trade.feeCase', { ref: r.review.charge.ref.slice(0, 8), coins: money(r.review.charge.amount) })} ·{' '}
                      {t(feeQuestions[r.review.question])}
                    </p>
                    {r.from === self.id ? (
                      <p className="world-unmet">{t('trade.otherHand')}</p>
                    ) : (
                      <>
                        {r.review.proposal && r.review.proposal.at + 86400000 >= v.at ? (
                          <>
                            <p>
                              {t('trade.refundAsked')} · {t(refundReasons[r.review.proposal.reason])}
                            </p>
                            {r.review.proposal.by === self.id ? (
                              <p>{t('trade.second')}</p>
                            ) : (
                              decide(r)(
                                t('trade.refund', { coins: money(r.review.charge.amount) }),
                                'review:accept:' + r.id + ':' + r.review.proposal.code,
                                t('trade.refundRule'),
                              )
                            )}
                          </>
                        ) : (
                          <>
                            <p>{t('trade.dealFirst')}</p>
                            {refundReasons.map((reason, i) => (
                              <div key={i}>
                                {decide(r)(
                                  t('trade.propose', { why: t(reason) }),
                                  'review:offer:' + r.id + ':' + i,
                                  t('trade.refundWhen', { coins: money(r.review!.charge.amount) }),
                                )}
                              </div>
                            ))}
                          </>
                        )}
                        {decide(r)(
                          t('trade.keepFee'),
                          'review:reject:' + r.id,
                          t('trade.keepFeeRule'),
                        )}
                      </>
                    )}
                  </>
                ) : r.from === self.id ? (
                  <p className="world-unmet">{t('trade.otherHand')}</p>
                ) : (r.held ?? 0) > v.at ? (
                  <>
                    <p>{t('guild.held', { time: left(r.held!) })}</p>
                    <div className="world-row">
                      <Button disabled={busy} onClick={() => safe('restore:' + r.id)}>{t('guild.free')}</Button>
                      {decide(r)(t('guild.close'), 'safe:resolve:' + r.id, t('guild.closeRule'))}
                    </div>
                  </>
                ) : (
                  <div className="world-row">
                    <Button disabled={busy} onClick={() => safe('resolve:' + r.id)}>{t('guild.close')}</Button>
                    <Button disabled={busy} onClick={() => safe('restrict:' + r.id)}>{t('guild.restrict')}</Button>
                  </div>
                )}
              </div>
            ))}
          {page === 'support' && v.later && (
            <p>{t('guild.later', { n: v.later })}</p>
          )}
        </>
      )}
      <Button onClick={() => act('read')}>{t('guild.refresh')}</Button>
    </>
  );
}
