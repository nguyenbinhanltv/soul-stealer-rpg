import { useState } from 'react';
import { languageOf, type PlainKey } from '../i18n';
import { serverNow } from '../net/world';
import {
  allowed,
  duties,
  expeditions,
  isNext,
  medalSaid,
  omens,
  perils,
  roles,
  stageOf,
  spoils,
  ticketFor,
  ticketHours,
  type Dungeon,
  type Role,
} from '../world/runs';
import { listed, numbered, thing } from '../world/say';
import { origin, distance } from '../world/shore';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';
import { Confirm, useAsk } from './parts/Confirm';
import { Mark } from './parts/Mark';
import type { AdventureProps } from './WorldAdventure';
import { Elsewhere } from './WorldHunts';
import { DEPARTED, useLines, useWords } from './words';

const jobs = {
  lead: 'depths.lead',
  blade: 'depths.blade',
  cover: 'depths.cover',
} as const satisfies Record<Role, PlainKey>;
const signals = { vi: 'choices.vi', sign: 'depths.signs' } as const satisfies Record<string, PlainKey>;
/** What the floor does in this fight. Three of the five guardians leave it alone. */
const omenOf = (kind: Dungeon, step: number) => omens[stageOf(kind, step)];
export function WorldRuns({ hero: h, frame: f, self, track, send, open, busy }: AdventureProps) {
  const v = useWords(h),
    t = useLines(h);
  const mode = (hard: boolean) => t(hard ? 'plan.hard' : 'depths.story');
  const clock = (s: number) =>
    s < 60 ? t('chronicle.seconds', { seconds: s }) : t('depths.waited', { minutes: Math.floor(s / 60), seconds: s % 60 });
  const prize = (kind: Dungeon, step: number, hard: boolean) => t('depths.pay', spoils(kind, step, hard));
  const Omen = ({ kind, step }: { kind: Dungeon; step: number }) => {
    const omen = omenOf(kind, step);
    return omen ? <p>{t(omen)}</p> : null;
  };
  const wish = (value: Role, pick: (role: Role) => void) => (
    <Choice<Role>
      label={t('depths.role')}
      className="choice--words"
      value={value}
      onChange={pick}
      options={roles.map((value) => ({ value, name: t(jobs[value]), content: t(jobs[value]) }))}
    />
  );
  const b = h.journey!.runs!,
    run = f.run?.kind === 'hunt' ? undefined : f.run,
    q = f.lobby?.kind === 'hunt' ? undefined : f.lobby;
  const [kind, select] = useState<Dungeon>(
    q?.kind ?? (h.quests.includes('kiln') && !h.quests.includes('palace') ? 'palace' : 'kiln'),
  );
  const [difficulty, choose] = useState('0'),
    [role, prefer] = useState<Role>('blade'),
    [lang, speak] = useState<keyof typeof signals>(languageOf('world') === 'vi' ? 'vi' : 'sign');
  const now = serverNow(),
    saved = ticketFor(h, kind, now),
    step = saved?.step ?? 0,
    hard = saved ? Number(saved.hard) : Number(difficulty);
  const spec = expeditions[kind],
    lordAt = (i: number) => v(numbered('lord', stageOf(kind, i)));
  // The checkpoint, or the fight that would be left. Whatever changes takes the question back.
  const [asked, ask, sent] = useAsk(f, (what) => (what === 'leave' ? run?.boss : [what, step]), busy);
  const enter = (how: string) => send(['run', kind, hard, how, role, lang].join(':'));
  if ((f.run ?? f.lobby)?.kind === 'hunt') return <Elsewhere say={t('hunts.elsewhere')} t={t} open={() => open('hunts')} />;
  if (run) {
    const lord = v(numbered('lord', stageOf(run.kind, run.step)));
    return (
      <>
        <p className="settings__label">
          {lord} · {t('depths.standing', { n: run.alive })}
        </p>
        <p>{run.hint}</p>
        <Omen kind={run.kind} step={run.step} />
        {run.role && (
          <p>
            {t(jobs[run.role])} · {t(duties[stageOf(run.kind, run.step)][run.role])}
          </p>
        )}
        {asked === 'leave' ? (
          <Confirm
            label={t('depths.confirmLeave')}
            cancel={t('hunts.goOn')}
            busy={busy}
            onConfirm={() => {
              sent();
              send('run:leave');
            }}
            onCancel={() => ask('')}
          >
            <p>{t('depths.leaveRule', { lord })}</p>
          </Confirm>
        ) : (
          <Button disabled={busy} onClick={() => ask('leave')}>
            {t('depths.leave')}
          </Button>
        )}
        {run.role && h.journey!.friends && <Button onClick={() => open('community')}>{t('hunts.report')}</Button>}
      </>
    );
  }
  if (q)
    return (
      <>
        <p className="settings__label">
          {v(thing(q.kind))} · {mode(q.hard)} · {t('depths.stage', { n: q.step + 1 })}
        </p>
        <p>
          {q.waited !== undefined
            ? t('depths.seeking', { time: clock(q.waited) })
            : t(q.search ? 'tidings.seekMore' : 'depths.waitReady') + ' · ' + t('chronicle.seconds', { seconds: q.left })}{' '}
          · {t(signals[q.language as keyof typeof signals])}
        </p>
        {q.waited !== undefined && <p>{t('depths.waitHere')}</p>}
        {q.apart && (
          <p>
            {t('depths.apart', { language: t(signals[q.language === 'vi' ? 'sign' : 'vi']) })}
          </p>
        )}
        {q.names.map((name, i) => (
          <p key={i}>
            <Mark of={q.ready[i] ? 'full' : 'hollow'} says={t(q.ready[i] ? 'hunts.ready' : 'hunts.notReady')} /> {name === DEPARTED ? t('depths.left') : name} ·{' '}
            {t(jobs[q.roles[i]])}
            {i === 0 && ' · ' + t('depths.leader')}
            {q.mine === i && ' · ' + t('depths.you')}
          </p>
        ))}
        {wish(q.roles[q.mine], (k) => send('run:role:' + k))}
        <p>{t(duties[stageOf(q.kind, q.step)][q.roles[q.mine]])}</p>
        <Omen kind={q.kind} step={q.step} />
        {q.hard && (
          <p>
            {t('plan.hard')} · {t(perils[stageOf(q.kind, q.step)])}
          </p>
        )}
        {!isNext(h, q, now) && <p>{t('depths.helper')}</p>}
        <p>{t('depths.payRule', { pay: prize(q.kind, q.step, q.hard) })}</p>
        {q.search
          ? q.mine === 0 && (
              <Button primary disabled={busy} onClick={() => send('run:seal')}>
                {t('depths.seal')}
              </Button>
            )
          : !q.ready[q.mine] && (
              <Button primary disabled={busy} onClick={() => send('run:ready')}>
                {t('hunts.ready')}
              </Button>
            )}
        <Button disabled={busy} onClick={() => send('run:leave')}>
          {t('depths.leaveQueue')}
        </Button>
      </>
    );
  const need = allowed(h, kind),
    locked = busy || f.combat;
  return (
    <>
      <Choice<Dungeon>
        label={t('field.dungeon')}
        className="choice--words"
        options={(['kiln', 'palace'] as Dungeon[]).map((value) => ({ value, name: v(thing(value)), content: v(thing(value)) }))}
        value={kind}
        onChange={select}
      />
      <p className="settings__label">
        {lordAt(step)} · {t('depths.stageOf', { n: step + 1, all: spec.bosses.length })}
      </p>
      <p>{spec.bosses.map((_, i) => lordAt(i)).join(' · ')}</p>
      <p>{t('depths.about', { minutes: spec.minutes, n: b.clears[kind] })}</p>
      {saved ? (
        <p>
          {t('depths.savedAt', { mode: mode(!!hard), n: Math.ceil((saved.expires - now) / 3600000) })}
        </p>
      ) : (
        <Choice
          label={t('depths.difficulty')}
          className="choice--words"
          options={['0', '1'].map((value) => ({ value, name: mode(value === '1'), content: mode(value === '1') }))}
          value={difficulty}
          onChange={choose}
        />
      )}
      <Omen kind={kind} step={step} />
      {!!hard && (
        <p>
          {t('plan.hard')} · {t(perils[stageOf(kind, step)])}
        </p>
      )}
      <p>
        {t('depths.rule', { hours: ticketHours, core: t('craft.core'), pay: prize(kind, step, !!hard) })}
      </p>
      {need ? (
        <p className="world-unmet">{t('depths.shut', { need: v(need) })}</p>
      ) : f.area !== 'shore' || distance(self, origin) >= 18 ? (
        <>
          <p className="world-unmet">{t('hunts.gather')}</p>
          <Button onClick={() => track(f.area === 'shore' ? 'dock' : 'ferry')}>{t('hunts.pin')}</Button>
        </>
      ) : (
        <>
          {f.combat && <p className="world-unmet">{t('field.isFighting')}</p>}
          <Button primary disabled={locked} onClick={() => enter('solo')}>
            {saved ? t('depths.goOnAlone') : t('hunts.solo')}
          </Button>
          <p className="settings__label">
            {t('hub.company')} · {t('depths.wish')}
          </p>
          {wish(role, prefer)}
          <Choice
            label={t('common.language')}
            className="choice--words"
            value={lang as string}
            onChange={(id) => speak(id as keyof typeof signals)}
            options={Object.entries(signals).map(([value, name]) => ({ value, name: t(name), content: t(name) }))}
          />
          <div className="world-row">
            <Button disabled={locked} onClick={() => enter('party')}>
              {t('depths.inviteParty')}
            </Button>
            <Button disabled={locked} onClick={() => enter('seek')}>
              {t('depths.seek')}
            </Button>
          </div>
          {saved && <p>{t('depths.helpers')}</p>}
          {!saved ? null : asked === kind ? (
            <Confirm
              label={t('depths.drop')}
              cancel={t('depths.keep')}
              busy={busy}
              onConfirm={() => {
                sent();
                send('run:drop:' + kind);
              }}
              onCancel={() => ask('')}
            >
              <p>
                {t('depths.dropRule', { n: step, lord: lordAt(0) })}
              </p>
            </Confirm>
          ) : (
            <Button disabled={locked} onClick={() => ask(kind)}>
              {t('depths.drop')}
            </Button>
          )}
        </>
      )}
      {b.medals.length > 0 && <p>{v(b.medals.flatMap((medal) => listed(medalSaid(medal))))}</p>}
    </>
  );
}
