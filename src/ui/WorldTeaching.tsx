import { useState } from 'react';
import type { PlainKey } from '../i18n';
import { roads, tier, walked } from '../world/arts';
import { numbered, thing } from '../world/say';
import { canTeach, cues, formSaid, orderOf, school, tasks, unjoined, validLesson } from '../world/teaching';
import { distance, places } from '../world/shore';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';
import { Confirm, useAsk } from './parts/Confirm';
import { Mark } from './parts/Mark';
import { useHall } from './WorldCommunity';
import type { AdventureProps } from './WorldAdventure';
import { useLines, useWords } from './words';

/** The three forms, and the lesson that joins them. */
const lessons = [0, 1, 2, 3];
const tabs = {
  alone: 'study.alone',
  received: 'study.received',
  sent: 'study.sent',
} as const satisfies Record<string, PlainKey>;
type Tab = keyof typeof tabs;
const seconds = (ticks: number) => (ticks / 60).toFixed(1);

/** The three forms in an order of one's own, once the old road has been walked in its three circumstances. */
export function Joining({ hero, here, send }: Pick<AdventureProps, 'hero' | 'send'> & { here: boolean }) {
  const [order, arrange] = useState([0, 1, 2]);
  const v = useWords(hero),
    t = useLines(hero),
    form = (i: number) => v(numbered('form', i));
  const why = unjoined(hero),
    key = order.join(''),
    own = school(hero)!.own?.[key],
    arts = hero.journey!.arts;
  const place = (at: 0 | 1, label: string, from: number[]) => (
    <Choice
      label={label}
      className="choice--words"
      options={from.map((i) => ({ value: String(i), name: form(i), content: form(i) }))}
      value={String(order[at])}
      onChange={(id) => {
        const next = at ? [order[0], +id] : [+id, order[1] === +id ? order[0] : order[1]];
        arrange([...next, 3 - next[0] - next[1]]);
      }}
    />
  );
  return (
    <>
      <h3 className="display">{t('study.join')}</h3>
      {why ? (
        <>
          {/* The English line ends with a stop of its own. */}
          <p className="world-unmet">{v(why).replace(/\.?$/, '.')}</p>
          {arts &&
            roads.map(([name, text], i) => (
              <div className="world-recipe" key={name}>
                <p>
                  {walked(arts, i) && <Mark of="done" says={t('pages.behind')} />} {t(name)} · {t(text)}
                </p>
                {here && !walked(arts, i) && (
                  <Button onClick={() => send(i === 1 ? 'study:lantern:none' : 'study:way:' + i)}>{t('study.setOut')}</Button>
                )}
              </div>
            ))}
        </>
      ) : (
        <>
          <p className="settings__label">{t('study.first')}</p>
          {place(0, t('study.first'), [0, 1, 2])}
          <p className="settings__label">{t('study.next')}</p>
          {place(
            1,
            t('study.next'),
            [0, 1, 2].filter((i) => i !== order[0]),
          )}
          <p>{t('study.last', { form: form(order[2]) })}</p>
          <p>{own ? t('study.yours', { seconds: seconds(own.ticks) }) : t('study.noVersion')}</p>
          {own?.answer && (
            <p>
              {t('study.answered', { name: own.answer.peer.name, seconds: seconds(own.answer.ticks) })}
            </p>
          )}
          {here && (
            <>
              <Button primary onClick={() => send('study:own:' + key)}>
                {t('craft.borrowJoin')}
              </Button>
              <Button onClick={() => send('study:show:own:' + key)}>
                {own?.beat ? t('study.seeYours') : t('study.seeOrder')}
              </Button>
              {own?.answer?.beat && (
                <Button onClick={() => send('study:show:answer:' + key)}>{t('study.see', { name: own.answer.peer.name })}</Button>
              )}
            </>
          )}
        </>
      )}
    </>
  );
}

export function WorldTeaching({ hero, frame: f, self, send, track, hall, busy }: AdventureProps) {
  const s = school(hero),
    a = s?.received,
    b = s?.sent;
  const [tab, set] = useState<Tab>(a ? 'received' : 'alone'),
    [pick, select] = useState('0'),
    [tip, setTip] = useState('0'),
    [version, choosing] = useState('');
  const [asked, ask, sent] = useAsk(f, () => [a, b], busy);
  const chat = useHall(send, !!s && !f.practice && !!hero.linked);
  const v = useWords(hero),
    t = useLines(hero);
  if (!s) return <p className="world-unmet">{t('study.closed')}</p>;
  const here = f.area === 'shore' && distance(self, places.dummy) <= 3;
  const tell = (cmd: string) => {
    sent();
    chat(cmd);
  };
  const act = (cmd: string) => tell('teach:' + cmd);
  /** What takes a lesson away, or a person out of reach, is asked twice. */
  const losing = (cmd: string, label: string, cost: string) =>
    asked === cmd ? (
      <Confirm label={label} busy={busy} onConfirm={() => tell(cmd)} onCancel={() => ask('')}>
        <p>{cost}</p>
      </Confirm>
    ) : (
      <Button disabled={busy} onClick={() => ask(cmd)}>
        {label}
      </Button>
    );
  const k = Number(pick);
  const onward = <Button onClick={() => track(f.area === 'shore' ? 'dummy' : 'ferry')}>{t('study.toDummy')}</Button>;
  const action = (choice: string, by?: string) =>
    here ? (
      <>
        <Button primary onClick={() => send('study:' + choice)}>
          {t('craft.borrowPractise')}
        </Button>
        <Button onClick={() => send('study:show:' + (choice === 'letter' ? choice : choice + ':' + tip))}>
          {by ? t('study.see', { name: by }) : t('study.seeGiang')}
        </Button>
      </>
    ) : (
      onward
    );
  const tips = (i: number, which: number, order = [0, 1, 2]) => (
    <>
      {(i === 3 ? order : [i]).map((step) => (
        <div key={step}>
          <p className="settings__label">{t(tasks[step])}</p>
          <p>{t(cues[step][which])}</p>
        </div>
      ))}
    </>
  );
  const choose = (
    <Choice
      label={t('study.chooseLesson')}
      className="choice--words"
      options={lessons.map((i) => ({ value: String(i), name: v(numbered('form', i)), content: v(numbered('form', i)) }))}
      value={pick}
      onChange={select}
    />
  );
  const which = (
    <Choice
      label={t('study.tip')}
      className="choice--words"
      options={[t('study.tip0'), t('study.tip1')].map((name, i) => ({ value: String(i), name, content: name }))}
      value={tip}
      onChange={setTip}
    />
  );
  const mine = Object.keys(s.own ?? {}),
    sending = pick === '3' && mine.includes(version) ? version : '';
  return (
    <>
      <Choice
        label={t('field.teaching')}
        className="choice--words"
        options={Object.entries(tabs).map(([value, name]) => ({ value, name: t(name), content: t(name) }))}
        value={tab as string}
        onChange={(id) => set(id as Tab)}
      />
      <p>
        {t('study.lent', { pair: v([thing('slash'), thing('crush')]), n: s.inscriptions.length })}
      </p>
      {tab === 'alone' && (
        <>
          {choose}
          {s.best[k] && <p>{t('study.best', { seconds: seconds(s.best[k]!) })}</p>}
          {which}
          {tips(k, +tip)}
          <p>
            {t('study.rule', { back: t('craft.giveBack'), seconds: k === 3 ? 150 : 60 })}
          </p>
          {action(pick)}
          {k === 3 && tier(hero) >= 10 && <Joining hero={hero} here={here} send={send} />}
        </>
      )}
      {tab === 'received' &&
        (a ? (
          <>
            <p className="settings__label">
              {a.peer.name} · {v(formSaid(a.lesson))} · {t('study.version', { n: a.lesson.v })}
            </p>
            {a.accepted && !validLesson(hero, a.lesson) ? (
              <p className="world-unmet">{t('study.otherVersion')}</p>
            ) : a.accepted ? (
              <>
                {tips(a.lesson.form, a.lesson.tip, a.lesson.order)}
                {action('letter', a.lesson.beat && a.peer.name)}
                {!!a.solved && (
                  <>
                    <p>
                      {a.beat ? t('study.solvedBeat', { seconds: seconds(a.solved) }) : t('study.solved', { seconds: seconds(a.solved) })}
                    </p>
                    {a.shared ? (
                      <p>{t('study.replied')}</p>
                    ) : (
                      <Button disabled={busy} onClick={() => act('reply:' + a.peer.id)}>
                        {t('study.reply')}
                      </Button>
                    )}
                  </>
                )}
              </>
            ) : (
              <Button primary disabled={busy} onClick={() => act('accept:' + a.peer.id)}>
                {t('study.accept', { name: a.peer.name })}
              </Button>
            )}
            {losing(
              'teach:remove:' + a.peer.id,
              a.accepted ? t('study.giveBack') : t('arena.decline'),
              a.solved && !a.shared
                ? t('study.givesUp')
                : t('study.askedAgain', { name: a.peer.name }),
            )}
            {losing(
              'safe:block:' + a.peer.id,
              t('study.block'),
              t('study.blockRule'),
            )}
          </>
        ) : (
          <p className={hero.linked ? undefined : 'world-unmet'}>
            {hero.linked
              ? t('study.noLetter')
              : t('study.linkToReceive')}
          </p>
        ))}
      {tab === 'sent' && (
        <>
          <p>
            {t('craft.teachHeights')} {t('study.replies', { n: s.replies.length })}
          </p>
          {b ? (
            <>
              <p>
                {b.peer.name} · {v(formSaid(b.lesson))} ·{' '}
                {b.solved
                  ? t('study.solvedIn', { seconds: seconds(b.solved) })
                  : b.accepted
                    ? t('study.taken')
                    : t('study.waits')}
              </p>
              {b.shared &&
                b.beat &&
                (here ? <Button onClick={() => send('study:show:reply')}>{t('study.see', { name: b.peer.name })}</Button> : onward)}
              {losing(
                'teach:remove:' + b.peer.id,
                t('study.recall'),
                t('study.recallRule', { name: b.peer.name }),
              )}
            </>
          ) : (
            <>
              {choose}
              {k === 3 && !!mine.length && (
                <Choice
                  label={t('study.which')}
                  className="choice--words"
                  options={['', ...mine].map((value) => {
                    const name = value ? v(formSaid({ form: 3, order: orderOf(value) })) : t('study.giangs', { form: v(numbered('form', 3)) });
                    return { value, name, content: name };
                  })}
                  value={sending}
                  onChange={choosing}
                />
              )}
              {!canTeach(hero, k, sending) ? (
                <p className="world-unmet">{t('study.notYet', { realm: v(numbered('realm', k === 3 ? 10 : 9)) })}</p>
              ) : !hero.linked ? (
                <p className="world-unmet">{t('study.linkToSend')}</p>
              ) : (
                <>
                  {which}
                  {tips(k, +tip, orderOf(sending))}
                  <p>
                    {(sending ? s.own![sending]!.beat : s.beats?.[k])
                      ? t('study.sendBeat')
                      : t('study.send')}
                  </p>
                  {hall?.near.map((p) => (
                    <Button
                      key={p.id}
                      disabled={busy}
                      onClick={() => act('invite:' + p.id + ':' + (sending || pick) + ':' + tip)}
                    >
                      {t('study.teach', { name: p.name })}
                    </Button>
                  ))}
                  <Button onClick={() => chat('read')}>{t('study.lookAround')}</Button>
                </>
              )}
            </>
          )}
        </>
      )}
    </>
  );
}
