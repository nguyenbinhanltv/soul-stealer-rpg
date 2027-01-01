import { useState } from 'react';
import type { PlainKey } from '../i18n';
import { useT } from '../i18n/useT';
import { families, type Family, type Hero } from '../world/build';
import type { Calling } from '../world/callings';
import { standing, trialTime } from '../world/community';
import { remaining } from '../world/market';
import { thing } from '../world/say';
import { ringCenter, ringRadius, signed } from '../world/versus';
import { enabled } from '../world/journey';
import { distance } from '../world/shore';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';
import { Confirm, useAsk } from './parts/Confirm';
import { atDock, ToDock } from './parts/Dock';
import { serverNow } from '../net/world';
import { useMediaQuery } from './hooks';
import { Pager, useDirectory, useHall } from './WorldCommunity';
import type { AdventureProps } from './WorldAdventure';
import { dayAndHour, kept, number, useLines, useWords } from './words';

const tabs = { duel: 'field.duel', war: 'ring.war', results: 'arena.record' } as const satisfies Record<string, PlainKey>;
type Tab = keyof typeof tabs;
type Chosen<T> = { value: T; onChange: (value: T) => void };
/** `as` is the class he fights as, where that need not be his own. */
export function BladeChoice({ hero, as, label, value, onChange }: Chosen<Family> & { hero: Hero; as?: Calling; label?: string }) {
  const t = useLines(hero, as),
    v = useWords(hero, as);
  return (
    <Choice<Family>
      label={label ?? t('craft.family')}
      className="choice--words"
      options={families.map((family) => ({ value: family, name: v(thing(family)), content: v(thing(family)) }))}
      value={value}
      onChange={onChange}
    />
  );
}
/** Everybody's own strength, or the same numbers for both. */
export function StrengthChoice({ value, onChange }: Chosen<boolean>) {
  const t = useT('world');
  return (
    <Choice
      label={t('arena.strength')}
      className="choice--words"
      options={(['own', 'even'] as const).map((kind) => ({ value: kind, name: t(`arena.${kind}`), content: t(`arena.${kind}`) }))}
      value={value ? 'even' : 'own'}
      onChange={(kind) => onChange(kind === 'even')}
    />
  );
}
/** What counts in a match and what does not, of the things there are by now. */
export function Counted({ hero, even }: { hero: Hero; even: boolean }) {
  const t = useT('world');
  return (
    <>
      {t(even ? 'arena.evenText' : 'arena.ownText')} {!even && enabled(hero, 'pets') && t('arena.petsText')}{' '}
      {enabled(hero, 'relics') && t('arena.relicsText')}
    </>
  );
}
export function WorldVersus({ hero: h, self, frame: f, send, track, hall: v, busy, tab: first = '' }: AdventureProps) {
  const d = f.duel,
    q = f.challenge,
    book = h.journey!.record!,
    chat = useHall(send, !d),
    directory = useDirectory(chat, v?.look.find);
  const [tab, set] = useState<Tab>(first in tabs ? (first as Tab) : 'duel'),
    [family, choose] = useState<Family>('slash'),
    [even, equal] = useState(false),
    [delay, select] = useState('5');
  const t = useLines(h),
    words = useWords(h);
  const here = atDock(f, self) && !f.combat && !f.dead;
  const [asked, ask, sent] = useAsk(f, (id) => [d?.id, d?.rest, v?.war?.id, id === 'cancel' && here], busy);
  // Kept with the result only, to see later whether one way of playing has it harder.
  const device = useMediaQuery('(pointer: coarse)') ? ':touch' : ':desk';
  const now = serverNow();
  const at = f.area === 'lake' && distance(self, ringCenter) <= ringRadius;
  const g = v?.guild,
    w = v?.war,
    own = g?.members.find((m) => m.id === self.id),
    side = g && w?.guilds[1] === g.id ? 1 : 0,
    // Three days in the guild, and no recruit any more. Somebody put back to recruit begins another three days.
    settled = own ? own.since + trialTime : 0,
    trial = own && !own.rank ? (own.trial ?? 0) : 0,
    left = Math.max(settled, trial) - now,
    staff = (h.journey!.friends?.guild?.rank ?? 0) >= 2;
  const war = (arg: string) => chat('war:' + arg);
  const late = q?.waiting?.filter((name) => name !== h.name) ?? [];
  const absent = [
    late.length && t('ring.waitFor', { name: late.join(', ') }),
    q?.away && t('ring.away', { n: q.away }),
  ].filter(Boolean);
  const blade = <BladeChoice hero={h} value={family} onChange={choose} />;
  // The ring is a door into the arena where that is open, and there both can agree on equal strength.
  const arms = (q?.arena && even ? ':even' : '') + device;
  const might = (p: { might?: number }) => p.might !== undefined && t('glossary.power') + ' ' + number(p.might);
  const order = (label: string, cmd: string) => (
    <Button disabled={busy || !here} onClick={() => war(cmd)}>
      {label}
    </Button>
  );
  const quit = () => {
    send('vs:leave');
    track(f.area === 'lake' ? 'contest' : 'dock');
  };
  if (d)
    return (
      <>
        <p>
          {t(d.war ? 'things.notice5' : 'field.duel')} · {t('arena.seconds', { n: d.left })} · {d.score.join(' – ')}
        </p>
        {d.rest && (
          <>
            <p className="settings__label">{t('ring.pause', { n: d.count })}</p>
            {d.rest.gone && (
              <p className="world-unmet">
                {t('ring.gone', { name: d.rest.gone })}
              </p>
            )}
            {d.rest.bench &&
              (asked === 'yield' ? (
                <Confirm
                  label={t('ring.yieldSure')}
                  onConfirm={() => {
                    ask('');
                    send('vs:yield');
                  }}
                  onCancel={() => ask('')}
                >
                  <p>{t('ring.yieldRule', { name: d.rest.bench })}</p>
                </Confirm>
              ) : (
                <Button onClick={() => ask('yield')}>{t('ring.yield', { name: d.rest.bench })}</Button>
              ))}
          </>
        )}
        <p>
          {d.war
            ? t('ring.warRule')
            : t('ring.duelRule')}{' '}
          {t('ring.noLoss')}
        </p>
        {asked === 'leave' ? (
          <Confirm label={t('ring.quitSure')} cancel={t('arena.goOn')} onConfirm={quit} onCancel={() => ask('')}>
            <p>{d.war ? t('ring.teamLoses') : t('ring.youLose')}</p>
          </Confirm>
        ) : d.count && !d.rest ? (
          <Button onClick={quit}>{t('ring.callOff')}</Button>
        ) : (
          <Button onClick={() => ask('leave')}>{t('arena.concede')}</Button>
        )}
      </>
    );
  return (
    <>
      <Choice
        label={t('ring.title')}
        className="choice--words"
        options={Object.entries(tabs).map(([value, name]) => ({ value, name: t(name), content: t(name) }))}
        value={tab as string}
        onChange={(id) => set(id as Tab)}
      />
      <p className="settings__label">
        {t('ring.matches', { n: book.count })} · {t('ring.medals', { n: book.medals })}
      </p>
      {tab === 'duel' && (
        <>
          <p>
            {t('ring.rule')}
          </p>
          {q?.arena ? (
            <p>
              {t('arena.ring')} <Counted hero={h} even={even} />
            </p>
          ) : (
            <p>
              {t('ring.even')} {t('craft.contestHint')} {t('ring.evenRule')}
            </p>
          )}
          {!h.linked ? (
            <p className="world-unmet">{t('ring.needsAccount')}</p>
          ) : !at ? (
            <Button onClick={() => track(f.area === 'lake' ? 'contest' : 'ferry')}>{t('ring.way')}</Button>
          ) : book.protection > now ? (
            <p className="world-unmet">{t('ring.waits', { n: Math.ceil((book.protection - now) / 1000) })}</p>
          ) : (
            <>
              {blade}
              {q?.from && (
                <>
                  {q.arena ? (
                    <p>
                      {t(q.from.even ? 'arena.asksEven' : 'arena.asks', { name: q.from.name })}
                      {!q.from.even && <> · {might(q.from)}</>}
                    </p>
                  ) : (
                    <p>{t('arena.asks', { name: q.from.name })}</p>
                  )}
                  <Button primary onClick={() => send('vs:accept:' + family + ':' + q.from!.id + device)}>
                    {t('ring.accept')}
                  </Button>
                </>
              )}
              {q?.out && <p>{t('ring.waitFor', { name: q.out })}</p>}
              {(q?.flag || q?.out || q?.from) && (
                <Button onClick={() => send('vs:leave')}>{q.flag ? t('ring.flagDown') : t('ring.uninvite')}</Button>
              )}
              {!(q?.out || q?.from || (q?.flag && !q.arena)) && (
                <>
                  {q?.arena && <StrengthChoice value={even} onChange={equal} />}
                  {!q?.flag && <Button onClick={() => send('vs:open:' + family + arms)}>{t('ring.flagUp')}</Button>}
                  {q?.peers.map((p) => (
                    <div key={p.id} className="world-row">
                      <Button onClick={() => send('vs:invite:' + family + ':' + p.id + arms)}>{t('ring.challenge', { name: p.name })}</Button>
                      {q.arena && <span>{might(p)}</span>}
                      {p.flag && <span>{t('arena.flying', { kind: t(`arena.${p.flag}`) })}</span>}
                    </div>
                  ))}
                </>
              )}
            </>
          )}
        </>
      )}
      {tab === 'war' && (
        <>
          <p>
            {t('ring.warHow')}
          </p>
          {!g ? (
            <p className="world-unmet">{t('ring.needsGuild')}</p>
          ) : (
            <>
              <p className="settings__label">
                {g.name} · {t('ring.flags', { n: g.flags })}
              </p>
              {!here && (w ? now <= w.at + 90000 || q?.sub?.ready === false : staff && !g.closing) && (
                <ToDock what={'ring.warAtDock'} {...{ frame: f, track }} />
              )}
              {w ? (
                <>
                  <p>
                    {w.names.join(' – ')} · {dayAndHour(w.at)}
                  </p>
                  <p>
                    {t('ring.signed', { first: w.squads[0].length, second: w.squads[1].length, subs: w.subs?.filter(Boolean).length ?? 0 })}
                    {q?.ready !== undefined && ' · ' + t('ring.ready', { n: q.ready })}
                  </p>
                  {w.at > now ? (
                    <>
                      {staff && side === 1 && !w.confirmed && order(t('ring.takeDate'), 'accept:' + w.id)}
                      {w.confirmed &&
                        (signed(w).includes(self.id) ? (
                          <>
                            {w.subs?.[side] === self.id && <p>{t('ring.youSub')}</p>}
                            {order(t('ring.withdraw'), 'withdraw:' + w.id)}
                          </>
                        ) : left > 0 || !own || !standing(own, now) ? (
                          <p className="world-unmet">
                            {trial > settled
                              ? t('ring.recruit', { time: words(remaining(left)) })
                              : t('ring.newMember', { time: words(remaining(left)) })}
                          </p>
                        ) : (
                          <div className="world-row">
                            {w.squads[side].length < 2 && order(t('ring.sign'), 'sign:' + w.id)}
                            {!w.subs?.[side] && order(t('ring.signSub'), 'sub:' + w.id)}
                          </div>
                        ))}
                      {staff &&
                        (asked === 'cancel' ? (
                          <Confirm
                            label={t('ring.cancelSure')}
                            busy={busy}
                            onConfirm={() => {
                              sent();
                              war('cancel:' + w.id);
                            }}
                            onCancel={() => ask('')}
                          >
                            <p>{t('ring.cancelRule')}</p>
                          </Confirm>
                        ) : (
                          <Button disabled={busy || !here} onClick={() => ask('cancel')}>
                            {t('ring.cancel')}
                          </Button>
                        ))}
                    </>
                  ) : q?.sub ? (
                    <>
                      <p>
                        {q.sub.left ? t('ring.pauseIn', { n: q.sub.left }) : t('ring.pauseNow')} ·{' '}
                        {t('ring.subRule')}
                      </p>
                      {q.sub.ready ? (
                        <>
                          <p>{t('ring.subWaits')}</p>
                          <Button onClick={() => send('vs:leave')}>{t('ring.subStop')}</Button>
                        </>
                      ) : (
                        <>
                          {blade}
                          <Button disabled={!here} onClick={() => send('vs:sub:' + family + device)}>
                            {t('ring.subWait')}
                          </Button>
                        </>
                      )}
                    </>
                  ) : now > w.at + 90000 ? (
                    <p>{t('ring.tooLate')}</p>
                  ) : w.subs?.[side] === self.id ? (
                    <p>{t('ring.subLater')}</p>
                  ) : (
                    <>
                      {blade}
                      <p>{t('ring.gather')}</p>
                      {!!absent.length && <p>{absent.join(' · ')}</p>}
                      {q?.flag ? (
                        <Button onClick={() => send('vs:leave')}>{t('ring.notReady')}</Button>
                      ) : (
                        <Button disabled={!here} onClick={() => send('vs:war:' + family + device)}>
                          {t('ring.readyWar')}
                        </Button>
                      )}
                    </>
                  )}
                </>
              ) : g.closing ? (
                <p className="world-unmet">{t('ring.closing')}</p>
              ) : staff ? (
                <>
                  <p>{t('ring.dateIn')}</p>
                  <Choice
                    label={t('ring.date')}
                    className="choice--words"
                    options={['5', '15', '60'].map((value) => ({
                      value,
                      name: t('plan.minutes', { n: +value }),
                      content: t('plan.minutes', { n: +value }),
                    }))}
                    value={delay}
                    onChange={select}
                  />
                  {directory.field}
                  {v.directory
                    .filter((a) => a.id !== g.id && !a.closed)
                    .map((a) => (
                      <Button key={a.id} disabled={busy || !here} onClick={() => war('invite:' + a.id + ':' + delay)}>
                        {t('ring.invite', { name: a.name })}
                      </Button>
                    ))}
                  <Pager at={v.guildPage} go={directory.turn} />
                </>
              ) : (
                <p>{t('ring.waitDeputy')}</p>
              )}
            </>
          )}
          <Button onClick={() => chat('read')}>{t('ring.refresh')}</Button>
        </>
      )}
      {tab === 'results' && <Results {...{ hero: h, frame: f, chat, busy }} />}
    </>
  );
}

/** The last matches, and whom to block or report over one of them. */
export function Results({
  hero,
  frame,
  chat,
  busy,
}: Pick<AdventureProps, 'hero' | 'frame' | 'busy'> & { chat: (order: string) => void }) {
  const { last } = hero.journey!.record!,
    blocks = hero.journey!.friends?.blocks ?? [];
  const [asked, ask, sent] = useAsk(frame, undefined, busy);
  const t = useT('world'),
    words = useWords(hero);
  return (
    <>
      {!last.length && <p>{t('arena.noMatches')}</p>}
      {last.map((m) => (
        <div key={m.id}>
          <p>
            {words(kept(m.summary, m.said && [m.said]))} · {m.id.slice(0, 8)}
          </p>
          {[m.opponent, ...(m.others ?? [])].map((p) => (
            <div key={p.id}>
              <div className="world-row">
                <span>{p.name}</span>
                {blocks.some((b) => b.id === p.id) ? (
                  <span className="settings__label">{t('arena.blocked')}</span>
                ) : (
                  <Button disabled={busy} onClick={() => chat('safe:block:' + p.id)}>
                    {t('arena.block')}
                  </Button>
                )}
                {asked !== m.id + p.id && <Button onClick={() => ask(m.id + p.id)}>{t('arena.report')}</Button>}
              </div>
              {asked === m.id + p.id && (
                <Confirm
                  label={t('arena.reportSure')}
                  busy={busy}
                  onConfirm={() => {
                    sent();
                    chat('safe:report:' + p.id + ':1:' + m.id.slice(0, 22));
                  }}
                  onCancel={() => ask('')}
                >
                  <p>{t('arena.reportAsk', { name: p.name })}</p>
                </Confirm>
              )}
            </div>
          ))}
        </div>
      ))}
    </>
  );
}
