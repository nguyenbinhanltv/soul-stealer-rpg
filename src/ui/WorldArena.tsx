import { useState } from 'react';
import { useT } from '../i18n/useT';
import { serverNow } from '../net/world';
import type { Source } from '../world/build';
import { HZ } from '../world/protocol';
import {
  mayFight,
  rival,
  searching,
  type ArenaView,
  type Corner,
  type FriendsView,
  type Outcome,
  type Pairing,
  type Rival,
} from '../world/versus';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';
import { Confirm, useAsk } from './parts/Confirm';
import type { AdventureProps } from './WorldAdventure';
import { count, Ended, facing, nameIn, Rounds, Sets, sideOf, standing, tally } from './WorldBout';
import { useHall } from './WorldCommunity';
import { ArmsChoice, Rivals, Searching, Shade, useArms, useDevice } from './WorldRivals';
import { BladeChoice, Results } from './WorldVersus';

const sources = ['realm', 'weapon', 'charm', 'forge', 'skills', 'line', 'soul'] as const satisfies readonly Source[];
const named = {
  realm: 'glossary.realm',
  weapon: 'arena.weapon',
  charm: 'arena.charm',
  forge: 'arena.forge',
  skills: 'arena.skills',
  line: 'arena.line',
  soul: 'relics.souls',
} as const satisfies Record<Source, string>;
const base = 1000;
const worth = (who: Rival, source: Source) => who.parts.find(([name]) => name === source)?.[1] ?? 0;
const signed = (n: number) => (n ? (n > 0 ? '+' : '−') + count(Math.abs(n)) : '0');

/** Both fighters beside each other: how strong they are and what makes it up, and once it is settled what they fight with. */
export function Sides({ mine, theirs, even }: { mine: Rival | Corner; theirs: Rival | Corner; even?: boolean }) {
  const t = useT('world');
  const rows: [string, string, string][] = even
    ? []
    : [
        [t('arena.base'), count(base), count(base)],
        ...sources
          .filter((source) => worth(mine, source) || worth(theirs, source))
          .map((source): [string, string, string] => [t(named[source]), signed(worth(mine, source)), signed(worth(theirs, source))]),
      ];
  const second = [...new Set([mine, theirs].map((who) => t(`arena.${who.calling}Second`)))].join(' · ');
  const settled: [string, string, string][] = [];
  if ('numbers' in mine && 'numbers' in theirs) {
    const a = mine.numbers,
      b = theirs.numbers,
      seconds = (ticks: number) => t('arena.seconds', { n: Math.round((100 * ticks) / HZ) / 100 });
    settled.push(
      [t('glossary.health'), count(a.health), count(b.health)],
      [t('arena.blow'), count(a.blow), count(b.blow)],
      [second, count(a.heavy), count(b.heavy)],
      [t('arena.recovery'), seconds(a.recovery), seconds(b.recovery)],
    );
  }
  const line = ([name, left, right]: [string, string, string]) => (
    <tr key={name}>
      <td>{left}</td>
      <th scope="row">{name}</th>
      <td>{right}</td>
    </tr>
  );
  return (
    <table className="hub-sides">
      <thead>
        <tr>
          <th scope="col">
            <b>{t('arena.you')}</b>
            <small>{t(`glossary.${mine.calling}`)}</small>
          </th>
          <td>{even && t('arena.even')}</td>
          <th scope="col">
            <b>{theirs.name}</b>
            <small>{t(`glossary.${theirs.calling}`)}</small>
          </th>
        </tr>
      </thead>
      {!even && (
        <tbody className="hub-sides__might">
          {line([t('glossary.power'), count(mine.might), count(theirs.might)])}
          {rows.map(line)}
        </tbody>
      )}
      {settled.length > 0 && <tbody>{settled.map(line)}</tbody>}
    </table>
  );
}

/** Stands over the scene while both still wait for the first blow. */
export function Facing({ match, me }: { match: Pairing; me: string }) {
  const t = useT('world'),
    [mine, theirs] = facing(match, me);
  return (
    <section className="hub-facing">
      <p className="hub-facing__found" role="status">
        <b className="display">{t('arena.found')}</b> <span>{t('arena.byItself')}</span>
      </p>
      <Sides mine={mine} theirs={{ ...theirs, name: nameIn(t, match, theirs) }} even={match.even} />
    </section>
  );
}

const tabs = ['search', 'record'] as const;
type Tab = (typeof tabs)[number];
type Props = Pick<AdventureProps, 'hero' | 'frame' | 'self' | 'send' | 'busy'> & {
  view?: ArenaView;
  friends?: FriendsView;
  last?: Outcome;
};
/** The page of the arena in there, and out in the world where one can ask a friend from. */
export function WorldArena(props: Props) {
  const { hero, frame, send, busy } = props;
  const t = useT('world');
  const [tab, turn] = useState<Tab>('search');
  const chat = useHall(send, !frame.duel);
  if (frame.duel) return <Fighting {...props} />;
  if (!frame.arena)
    return (
      <>
        <Meet {...props} chat={chat} />
        <Button onClick={() => send('arena:enter')}>{t('arena.enter')}</Button>
      </>
    );
  return (
    <>
      <Choice<Tab>
        label={t('glossary.arena')}
        className="choice--words"
        options={tabs.map((value) => ({ value, name: t(`arena.${value}`), content: t(`arena.${value}`) }))}
        value={tab}
        onChange={turn}
      />
      {tab === 'record' ? <Results {...{ hero, frame, chat, busy }} /> : props.view && <Meet {...props} chat={chat} />}
      <Button onClick={() => send('arena:leave')}>{t('arena.leave')}</Button>
    </>
  );
}

function Fighting({ hero, frame, self, send, view }: Props) {
  const t = useT('world');
  const duel = frame.duel!,
    waiting = duel.count > 0,
    // Before the first round nothing is at stake. In the pause before another one it is.
    begun = !waiting || (duel.round ?? 1) > 1;
  const [asked, ask] = useAsk(frame, () => [duel.id, begun]);
  const match = view?.match,
    [mine, theirs] = match ? facing(match, self.id) : [];
  return (
    <>
      <p>{waiting ? t('arena.next', { n: duel.round ?? 1, seconds: duel.count }) : t('arena.standing', standing(duel))}</p>
      {!waiting && <p>{t('arena.tally', tally(duel))}</p>}
      {match && waiting && begun && <Sets {...{ hero, send }} even={match.even} set={match.set} round={duel.round!} />}
      {match && theirs && match.rounds.length > 0 && (
        <Rounds rounds={match.rounds} side={sideOf(match, self.id)} name={nameIn(t, match, theirs)} />
      )}
      {mine && <Sides mine={mine} theirs={{ ...theirs!, name: nameIn(t, match!, theirs!) }} even={match!.even} />}
      <p>{t('arena.over')}</p>
      {asked ? (
        <Confirm label={t('arena.concedeSure')} cancel={t('arena.goOn')} onConfirm={() => send('vs:leave')} onCancel={() => ask('')}>
          <p>{t('arena.concedeAsk')}</p>
        </Confirm>
      ) : begun ? (
        <Button onClick={() => ask('leave')}>{t('arena.concede')}</Button>
      ) : (
        <Button onClick={() => send('vs:leave')}>{t('arena.call')}</Button>
      )}
    </>
  );
}

function Meet({ hero, frame, self, send, view, friends, last, chat }: Props & { chat: (cmd: string) => void }) {
  const t = useT('world'),
    device = useDevice(),
    [arms, bring] = useArms();
  const now = serverNow(),
    rest = (hero.journey?.record?.protection ?? 0) - now,
    search = view?.search;
  if (!mayFight(hero, now, 'arena')) return <p className="world-unmet">{t(hero.linked ? 'arena.barred' : 'arena.unlinked')}</p>;
  // Two ways to be asked: by somebody in here, or by a friend from anywhere.
  const calls = [
    { from: view?.from, yes: 'vs:accept:', no: 'vs:decline' },
    { from: friends?.from, yes: 'arena:yes:', no: 'arena:no' },
  ];
  const called = calls.some((c) => c.from);
  const shade = view && <Shade {...{ hero, send }} offered={search?.shade} blade={arms.blade} lend={() => chat('safe:shade')} />;
  const [out, back] = view?.out ? [view.out, 'vs:decline'] : [friends?.out, 'arena:no'];
  return (
    <>
      {/* Whoever looks for the next one is done with it, unless it was only to pass the time. */}
      {last && (!search || last.shade) && <Ended last={last} me={self.id} />}
      {calls.map(
        ({ from, yes, no }) =>
          from && (
            <section key={yes} className="hub-offer">
              <h3 className="display">{t(from.even ? 'arena.asksEven' : 'arena.asks', { name: from.name })}</h3>
              <Sides mine={rival(self.id, hero)} theirs={from} even={from.even} />
              {from.even && <p>{t('arena.evenText')}</p>}
              <BladeChoice hero={hero} value={arms.blade} onChange={(blade) => bring({ ...arms, blade })} />
              <div className="world-row">
                <Button primary onClick={() => send(yes + arms.blade + ':' + from.id + device)}>
                  {t('arena.accept')}
                </Button>
                <Button onClick={() => send(no)}>{t('arena.decline')}</Button>
              </div>
            </section>
          ),
      )}
      {rest > 0 && <p className="world-unmet">{t('arena.resting', { seconds: Math.ceil(rest / 1000) })}</p>}
      {search ? (
        <>
          <Searching {...{ search, hero, send }} others={view.others} tick={frame.tick} />
          {search.shade && shade}
        </>
      ) : (
        !called && (
          <>
            <ArmsChoice {...{ hero, arms, bring }} />
            {view && (
              <>
                <Button primary onClick={() => send('vs:open:' + arms.blade + (arms.even ? ':even' : '') + device)}>
                  {t('arena.seek')}
                </Button>
                {!arms.even && <p>{t('arena.rule', { n: searching.near })}</p>}
              </>
            )}
          </>
        )
      )}
      {out ? (
        <section>
          <p>{t('arena.waits', { name: out.name })}</p>
          <Button onClick={() => send(back)}>{t('arena.withdraw')}</Button>
        </section>
      ) : (
        rest <= 0 && !called && <Rivals {...{ hero, view, friends, arms, send }} />
      )}
      {!search?.shade && shade}
      {view && <p className="settings__label">{t('arena.rooms', { on: view.rooms.on, limit: view.rooms.limit })}</p>}
    </>
  );
}
