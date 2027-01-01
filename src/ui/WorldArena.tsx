import { useState } from 'react';
import { useT } from '../i18n/useT';
import { serverNow } from '../net/world';
import { strength, type Source } from '../world/build';
import { HZ } from '../world/protocol';
import { enabled } from '../world/journey';
import { ladderOf, locks, type Ladder } from '../world/ranks';
import {
  mayFight,
  rival,
  searching,
  type ArenaView,
  type Corner,
  type FriendsView,
  type Rival,
} from '../world/versus';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';
import { Confirm, useAsk } from './parts/Confirm';
import type { AdventureProps } from './WorldAdventure';
import { count, facing, Figures, nameIn, Rounds, Sets, sideOf, standing, tally } from './WorldBout';
import { useHall } from './WorldCommunity';
import { answerTo, ArmsChoice, Blade, ClassChoice, classIn, Counts, OwnShade, Rivals, Searching, Shade, termsOf, useDevice, type Arms } from './WorldRivals';
import { ArenaBoard } from './arena/Board';
import { Matches } from './arena/Matches';
import { KindChoice, placesFor, RankedSeek } from './arena/Ranked';
import { keepStream, standingOn, StreamChoice } from './arena/streams';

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
  const about = ({ calling, title }: Rival | Corner) => [t(`glossary.${calling}`), title && t(`ranked.${title}`)].filter(Boolean).join(', ');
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
            <small>{about(mine)}</small>
          </th>
          <td>{even && t('arena.even')}</td>
          <th scope="col">
            <b>{theirs.name}</b>
            <small>{about(theirs)}</small>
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

const tabs = ['search', 'invite', 'shades', 'record', 'board'] as const;
type Tab = (typeof tabs)[number];
type Props = Pick<AdventureProps, 'hero' | 'frame' | 'self' | 'send' | 'busy'> & {
  view?: ArenaView;
  friends?: FriendsView;
  arms: Arms;
  bring: (arms: Arms) => void;
  /** Where it opens. */
  tab?: Tab;
};
/** The page of the arena in there, and out in the world where one can ask a friend from. */
export function WorldArena(props: Props) {
  const { hero, frame, self, send, busy, view, friends, arms, bring } = props;
  const t = useT('world');
  const [tab, turn] = useState<Tab>(props.tab ?? 'search');
  const chat = useHall(send, !frame.duel);
  if (frame.duel) return <Fighting {...props} />;
  const now = serverNow(),
    called = !!(view?.from || friends?.from),
    choosing = { hero, arms, bring };
  const barred = !mayFight(hero, now, 'arena') && <p className="world-unmet">{t(hero.linked ? 'arena.barred' : 'arena.unlinked')}</p>;
  const calls = !barred && <Calls {...{ hero, self, send, view, friends, arms, bring }} rest={(hero.journey?.record?.protection ?? 0) - now} />;
  const invite = !called && (
    <>
      <ArmsChoice {...choosing} />
      <Rivals {...{ hero, view, friends, arms, send }} />
      <Counts {...choosing} />
    </>
  );
  if (!frame.arena)
    return (
      <>
        {calls}
        {barred || invite}
        <Button onClick={() => send('arena:enter')}>{t('arena.enter')}</Button>
      </>
    );
  const inside = {
    search: view && <Seek {...{ hero, frame, send, view, arms, bring, called }} />,
    invite,
    shades: (
      <>
        <Shade {...{ ...choosing, send }} offered={view?.search?.shade} />
        <OwnShade hero={hero} lend={() => chat('safe:shade')} />
      </>
    ),
  };
  return (
    <>
      <Choice<Tab>
        label={t('glossary.arena')}
        className="choice--words"
        options={tabs.filter((value) => value !== 'board' || placesFor(hero).length).map((value) => ({ value, name: t(`arena.${value}`), content: t(`arena.${value}`) }))}
        value={tab}
        onChange={turn}
      />
      {calls}
      {tab === 'board' ? (
        <ArenaBoard mode="world" of={placesFor(hero)} first={ladderOf(arms)} />
      ) : tab === 'record' ? (
        <Matches {...{ hero, frame, chat, busy }} />
      ) : (
        barred || inside[tab]
      )}
      <Button onClick={() => send('arena:leave')}>{t('arena.leave')}</Button>
    </>
  );
}

function Fighting({ hero, frame, self, send, view }: Props) {
  const t = useT('world');
  const duel = frame.duel!,
    waiting = duel.count > 0,
    // Before the first round nothing is at stake. In the pause before another one it is.
    begun = !waiting || (duel.round ?? 1) > 1,
    // Whoever leaves a match for a place waits for the next one, also before it has begun.
    ranked = view?.match?.ranked;
  const [asked, ask] = useAsk(frame, () => [duel.id, begun]);
  const match = view?.match,
    [mine, theirs] = match ? facing(match, self.id) : [];
  return (
    <>
      <p>{waiting ? t('arena.next', { n: duel.round ?? 1, seconds: duel.count }) : t('arena.standing', standing(duel))}</p>
      {!waiting && <p>{t('arena.tally', tally(duel))}</p>}
      {match && waiting && begun && <Sets {...{ hero, send }} even={match.even} chosen={match.rounds[0]?.blades[sideOf(match, self.id)]} set={match.set} round={duel.round!} />}
      {match && theirs && match.rounds.length > 0 && (
        <Rounds rounds={match.rounds} side={sideOf(match, self.id)} name={nameIn(t, match, theirs)} />
      )}
      {asked ? (
        <Confirm
          label={t(begun ? 'arena.concedeSure' : 'arena.call')}
          cancel={t(begun ? 'arena.goOn' : 'ranked.stay')}
          onConfirm={() => send('vs:leave')}
          onCancel={() => ask('')}
        >
          {begun && <p>{t('arena.concedeAsk')}</p>}
          {ranked && <p>{t('ranked.leaving', { n: standingOn(view, ladderOf(match!))?.costs ?? locks[0] })}</p>}
        </Confirm>
      ) : begun || ranked ? (
        <Button onClick={() => ask('leave')}>{t(begun ? 'arena.concede' : 'arena.call')}</Button>
      ) : (
        <Button onClick={() => send('vs:leave')}>{t('arena.call')}</Button>
      )}
      {mine && <Sides mine={mine} theirs={{ ...theirs!, name: nameIn(t, match!, theirs!) }} even={match!.even} />}
      <p>{t('arena.over')}</p>
    </>
  );
}

/** Whoever asks for a match, whoever has been asked, and for how long nobody can be. */
function Calls({ hero, self, send, view, friends, arms, bring, rest }: Omit<Props, 'frame' | 'busy' | 'tab'> & { rest: number }) {
  const t = useT('world'),
    device = useDevice();
  // Two ways to be asked: by somebody in here, or by a friend from anywhere.
  const calls = [
    { from: view?.from, yes: 'vs:accept:', no: 'vs:decline' },
    { from: friends?.from, yes: 'arena:yes:', no: 'arena:no' },
  ];
  const [out, back] = view?.out ? [view.out, 'vs:decline'] : [friends?.out, 'arena:no'];
  return (
    <>
      {calls.map(({ from, yes, no }) => {
        if (!from) return null;
        const terms = { even: !!from.even, calling: arms.calling };
        return (
          <section key={yes} className="hub-offer">
            <h3 className="display">{t(from.even ? 'arena.asksEven' : 'arena.asks', { name: from.name })}</h3>
            <div className="world-row">
              <Button primary onClick={() => send(yes + arms.blade + ':' + from.id + answerTo(hero, terms) + device)}>
                {t('arena.accept')}
              </Button>
              <Button onClick={() => send(no)}>{t('arena.decline')}</Button>
            </div>
            <ClassChoice {...{ hero, arms, bring }} even={terms.even} />
            <Blade {...{ hero, arms, bring }} even={terms.even} />
            <Sides mine={{ ...rival(self.id, hero), calling: classIn(hero, terms) }} theirs={from} even={from.even} />
            {from.even && <p>{t('arena.evenText')}</p>}
          </section>
        );
      })}
      {out && (
        <section className="hub-offer">
          <h3 className="display">{t('arena.waits', { name: out.name })}</h3>
          <Button onClick={() => send(back)}>{t('arena.withdraw')}</Button>
        </section>
      )}
      {rest > 0 && <p className="hub-soft">{t('arena.resting', { seconds: Math.ceil(rest / 1000) })}</p>}
    </>
  );
}

/** How strong he is and what he has done here, and the search for somebody like him. */
function Seek({ hero, frame, send, view, arms, bring, called }: Pick<Props, 'hero' | 'frame' | 'send' | 'arms' | 'bring'> & { view: ArenaView; called: boolean }) {
  const t = useT('world'),
    device = useDevice(),
    { search, others, waiting, rooms } = view,
    { count: fought = 0, medals = 0 } = hero.journey?.record ?? {},
    // Before an account was enough there was one ladder, and equal numbers were a choice among the others.
    apart = enabled(hero, 'arena_even'),
    of = apart ? ladderOf(arms) : 'own';
  const practise = (even: boolean) => send('vs:machine:' + arms.blade + termsOf(hero, { ...arms, even }) + device);
  if (search)
    return (
      <>
        <Searching {...{ search, hero, send, others, waiting }} tick={frame.tick} />
        {apart && search.ranked && !search.wide && (
          <section className="hub-shade">
            <p className="hub-soft">{t('ranked.practiseText')}</p>
            <Button onClick={() => practise(!!search.even)}>{t('ranked.practise')}</Button>
          </section>
        )}
        {search.shade && <Shade {...{ hero, send, arms, bring }} offered={search.shade} />}
      </>
    );
  if (called) return null;
  /** How many look for a match that he could have there. */
  const beside = (on: Ladder) => {
    const n = on === 'even' ? (waiting?.even ?? 0) + (waiting?.fair ?? 0) : (waiting?.open ?? 0) + (waiting?.ranked ?? 0);
    return n ? t('ranked.looking', { n }) : undefined;
  };
  const turn = (on: Ladder) => {
    keepStream(on);
    bring({ ...arms, even: on === 'even' });
  };
  const kind = (
    <>
      {apart && <StreamChoice mode="world" value={of} onChange={turn} beside={beside} />}
      <KindChoice hero={hero} of={of} ranked={arms.ranked} choose={(ranked) => bring({ ...arms, ranked })} />
    </>
  );
  if (arms.ranked && placesFor(hero).includes(of))
    return (
      <>
        {kind}
        <RankedSeek {...{ hero, of, view, device, arms, bring, send }} />
      </>
    );
  return (
    <>
      {kind}
      <Figures
        of={[
          ...(apart && arms.even ? [] : [[t('glossary.power'), count(strength(hero).total)] satisfies [string, string]]),
          [t('arena.fought'), count(fought)],
          [t('arena.medals'), count(medals)],
        ]}
      />
      <p>
        {t(arms.even ? 'arena.ruleEven' : 'arena.rule', { n: searching.near })} {t('arena.machineRule', { n: searching.machine })}
      </p>
      <Button primary onClick={() => send('vs:open:' + arms.blade + termsOf(hero, arms) + device)}>
        {t('arena.seek')}
      </Button>
      {apart && <Button onClick={() => practise(arms.even)}>{t('ranked.practise')}</Button>}
      <ArmsChoice {...{ hero, arms, bring }} settled={apart} />
      <Counts {...{ hero, arms }} />
      <p className="hub-soft">{t('arena.rooms', { on: rooms.on, limit: rooms.limit })}</p>
    </>
  );
}
