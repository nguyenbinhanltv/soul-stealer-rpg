import { useState } from 'react';
import { languageOf } from '../i18n';
import { written } from '../i18n/phrase';
import { useT } from '../i18n/useT';
import { serverNow } from '../net/world';
import type { Family, Source } from '../world/build';
import { enabled } from '../world/journey';
import { HZ } from '../world/protocol';
import { readyToFight, rival, type ArenaView, type Corner, type Pairing, type Rival } from '../world/versus';
import { useMediaQuery } from './hooks';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';
import { Confirm, useAsk } from './parts/Confirm';
import type { AdventureProps } from './WorldAdventure';
import { useHall } from './WorldCommunity';
import { BladeChoice, Results, StrengthChoice } from './WorldVersus';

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
const count = (n: number) => written(languageOf('world'), n);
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

/** Own side first. */
const facing = ({ sides: [a, b] }: Pairing, me: string) => (b.id === me ? [b, a] : [a, b]);

/** Stands over the scene while both still wait for the first blow. */
export function Facing({ match, me }: { match: Pairing; me: string }) {
  const [mine, theirs] = facing(match, me);
  return (
    <section className="hub-facing">
      <Sides mine={mine} theirs={theirs} even={match.even} />
    </section>
  );
}

const tabs = ['search', 'record'] as const;
type Tab = (typeof tabs)[number];
type Props = Pick<AdventureProps, 'hero' | 'frame' | 'self' | 'send' | 'busy'> & { view?: ArenaView };
export function WorldArena({ hero, frame, self, send, busy, view }: Props) {
  const t = useT('world');
  const [tab, turn] = useState<Tab>('search');
  const chat = useHall(send, !frame.duel);
  if (frame.duel) return <Fighting {...{ frame, self, send, view }} />;
  return (
    <>
      <Choice<Tab>
        label={t('glossary.arena')}
        className="choice--words"
        options={tabs.map((value) => ({ value, name: t(`arena.${value}`), content: t(`arena.${value}`) }))}
        value={tab}
        onChange={turn}
      />
      {tab === 'record' ? <Results {...{ hero, frame, chat, busy }} /> : view && <Search {...{ hero, self, send, view }} />}
      <Button onClick={() => send('arena:leave')}>{t('arena.leave')}</Button>
    </>
  );
}

function Fighting({ frame, self, send, view }: Pick<Props, 'frame' | 'self' | 'send' | 'view'>) {
  const t = useT('world');
  const duel = frame.duel!,
    waiting = duel.count > 0;
  const [asked, ask] = useAsk(frame, () => [duel.id, waiting]);
  const [mine, theirs] = view?.match ? facing(view.match, self.id) : [];
  return (
    <>
      <p>{waiting ? t('arena.begins', { seconds: duel.count }) : t('arena.tally', tally(duel))}</p>
      {mine && <Sides mine={mine} theirs={theirs!} even={view!.match!.even} />}
      <p>{t('arena.over')}</p>
      {asked ? (
        <Confirm label={t('arena.concedeSure')} cancel={t('arena.goOn')} onConfirm={() => send('vs:leave')} onCancel={() => ask('')}>
          <p>{t('arena.concedeAsk')}</p>
        </Confirm>
      ) : waiting ? (
        <Button onClick={() => send('vs:leave')}>{t('arena.call')}</Button>
      ) : (
        <Button onClick={() => ask('leave')}>{t('arena.concede')}</Button>
      )}
    </>
  );
}
/** The share of health that each has taken from the other. */
export const tally = ({ score, side }: { score: [number, number]; side: 0 | 1 }) => ({ mine: score[side], theirs: score[1 - side] });

function Search({ hero, self, send, view }: Pick<Props, 'hero' | 'self' | 'send'> & { view: ArenaView }) {
  const t = useT('world');
  const [family, choose] = useState<Family>('slash'),
    [even, equal] = useState(false);
  // Kept with the result only, to see later whether one way of playing has it harder.
  const device = useMediaQuery('(pointer: coarse)') ? ':touch' : ':desk';
  const arms = (equally: boolean) => (equally ? ':even' : '') + device;
  const now = serverNow(),
    rest = (hero.journey?.record?.protection ?? 0) - now,
    { peers, from, out, flag, rooms } = view;
  if (rest > 0) return <p className="world-unmet">{t('arena.resting', { seconds: Math.ceil(rest / 1000) })}</p>;
  if (!readyToFight(hero, now, 'arena')) return <p className="world-unmet">{t('arena.barred')}</p>;
  const blade = <BladeChoice hero={hero} value={family} onChange={choose} />;
  return (
    <>
      {from ? (
        <>
          <p>{t(from.even ? 'arena.asksEven' : 'arena.asks', { name: from.name })}</p>
          <div className="world-row">
            <Button primary onClick={() => send('vs:accept:' + family + ':' + from.id + device)}>
              {t('arena.accept')}
            </Button>
            <Button onClick={() => send('vs:leave')}>{t('arena.decline')}</Button>
          </div>
          <Sides mine={rival(self.id, hero)} theirs={from} even={from.even} />
          {from.even && <p>{t('arena.evenText')}</p>}
          {blade}
        </>
      ) : out ? (
        <>
          <p>{t('arena.waits', { name: out.name })}</p>
          <Button onClick={() => send('vs:leave')}>{t('arena.withdraw')}</Button>
        </>
      ) : (
        <>
          {flag ? (
            <>
              <p>{t('arena.flagged', { kind: t(`arena.${flag}`) })}</p>
              <Button onClick={() => send('vs:leave')}>{t('arena.lower')}</Button>
            </>
          ) : (
            <>
              {blade}
              <StrengthChoice value={even} onChange={equal} />
              <p>
                {t(even ? 'arena.evenText' : 'arena.ownText')} {enabled(hero, 'relics') && t('arena.relicsText')}
              </p>
              <Button primary onClick={() => send('vs:open:' + family + arms(even))}>
                {t('arena.raise')}
              </Button>
            </>
          )}
          {!flag && !peers.length && <p>{t('arena.nobody')}</p>}
          {peers.map((p) => (
            <div key={p.id} className="hub-rival">
              <span>
                {p.name} · {t(`glossary.${p.calling}`)}
              </span>
              <span>
                {t('glossary.power')} {count(p.might)}
              </span>
              <small>
                {sources
                  .filter((source) => worth(p, source))
                  .map((source) => t(named[source]) + ' ' + signed(worth(p, source)))
                  .join(' · ')}
              </small>
              {p.flag && <small>{t('arena.flying', { kind: t(`arena.${p.flag}`) })}</small>}
              <Button onClick={() => send('vs:invite:' + family + ':' + p.id + arms(flag ? flag === 'even' : even))}>
                {t('arena.challenge')} {p.name}
              </Button>
            </div>
          ))}
        </>
      )}
      <p className="settings__label">{t('arena.rooms', { on: rooms.on, limit: rooms.limit })}</p>
    </>
  );
}
