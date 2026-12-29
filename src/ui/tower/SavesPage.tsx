/** The tower on this device and on the account: both sides before they become one, what stands in the way of that, and
 * afterwards what was added and how to take it back. The rules are in `tower/profile.ts`, and `net/tower.ts` does it. */
import { useEffect, useMemo, useState } from 'react';
import type { PlainKey, Say } from '../../i18n';
import { useT } from '../../i18n/useT';
import type { TowerState } from '../../net/tower';
import { fitting, isBlank, join, sameProfile, type Lists } from '../../tower/profile';
import { moment } from '../accountText';
import { dayIn } from '../format';
import { Button } from '../parts/Button';
import { Confirm } from '../parts/Confirm';
import { hud, useHud, type GameCommands } from '../store';
import type { Place } from './place';
import { Answers } from './saves/Answers';
import { Choose } from './saves/Choose';
import { Comparison } from './saves/Comparison';
import { renamed, toChoose, unproven } from './saves/sides';

/** How long the server lets an import be taken back (`importDays` in server/world/tower.ts). */
const DAYS = 30;

type At<S extends TowerState['state']> = TowerState & { state: S };
/** Carries something out, and then says what has come of it. */
type Run = (act: () => Promise<PlainKey | null>) => void;
type Link = NonNullable<GameCommands['tower']>;
interface Shown {
  t: Say;
  link: Link;
  /** An answer is on its way. */
  busy: boolean;
  run: Run;
}

/** What is said depends on what has come of it: the network may have gone in the middle, and then the page says that. */
const whenKept = (key: PlainKey) => (hud.get().tower.state === 'kept' ? key : null);

function Offer({ t, link, busy, run, tower, free, leave }: Shown & { tower: At<'offer'>; free: boolean; leave(): void }) {
  const { here, there, both, crowded, other } = tower;
  const numbered = renamed(both, here, there);
  const first = isBlank(there);
  useEffect(() => link.asked(), [link]);
  const join = () => run(() => link.confirm().then(() => whenKept('saves.joined')));
  const only = () => run(() => link.decline().then(() => whenKept(other ? 'saves.aloneHere' : 'saves.alone')));
  return (
    <>
      <section className="settings__part">
        <p>{t(other ? 'saves.other' : first ? 'saves.first' : 'saves.both')}</p>
        <Comparison t={t} one={[t('saves.here'), here]} two={[t('saves.there'), there]} both={both} />
      </section>
      <section className="settings__part saves-notes">
        {unproven(both) && <p>{t('saves.unproven')}</p>}
        {numbered.length > 0 && <p>{t('saves.numbered', { names: numbered.join(', ') })}</p>}
        {crowded && <p>{t('saves.roomy')}</p>}
        <p>{t('saves.apart')}</p>
        <p>{t('saves.settings')}</p>
        <p>{t('saves.undoable', { days: DAYS })}</p>
        {!other && <p>{t('saves.onlyText')}</p>}
        <p>{t(free ? 'saves.laterText' : 'saves.duringRun')}</p>
      </section>
      {free && (
        <Answers>
          {/* What belongs to somebody else is not brought along with the first press. */}
          <Button primary sending={busy} onClick={other ? only : join}>
            {t(other ? 'saves.only' : first ? 'saves.put' : 'saves.join')}
          </Button>
          <Button sending={busy} onClick={other ? join : only}>
            {t(other ? 'saves.copy' : 'saves.only')}
          </Button>
          <Button onClick={leave}>{t('saves.later')}</Button>
        </Answers>
      )}
    </>
  );
}

const IN_THE_WAY = { away: 'saves.away', held: 'saves.held', full: 'saves.full', off: 'saves.off' } as const;

function InTheWay({ t, link, busy, run, state, free }: Shown & { state: keyof typeof IN_THE_WAY; free: boolean }) {
  return (
    <section className="settings__part">
      <p>{t(IN_THE_WAY[state])}</p>
      {state !== 'off' && free && (
        <Button sending={busy} onClick={() => run(() => link.sync().then(() => null))}>
          {t('lobby.retry')}
        </Button>
      )}
    </section>
  );
}

/** What was added, the newest first. Only that one can be taken back, and then the one before it. */
function Imports({ t, link, busy, run, imports, free, asked, ask }: Shown & { imports: At<'kept'>['imports']; free: boolean; asked: string; ask(id: string): void }) {
  if (!imports.length) return null;
  const undo = (id: string) => {
    ask('');
    run(() => link.undo(id).then((done) => whenKept(done ? 'saves.undone' : 'saves.changed')));
  };
  return (
    <section className="settings__part">
      <h3 className="menu__label">{t('saves.imports')}</h3>
      <ul className="saves-imports">
        {imports.map(({ id, at, until, later }, i) => (
          <li key={id}>
            <div>
              <p>{t('saves.addedAt', { at: moment(t, at) })}</p>
              <p className="page-soft">{i ? t('saves.lastFirst') : t('saves.until', { day: dayIn(t, until) })}</p>
            </div>
            {i === 0 && free && asked !== id && (
              <Button sending={busy} onClick={() => ask(id)}>
                {t('saves.undo')}
              </Button>
            )}
            {i === 0 && free && asked === id && (
              <Confirm label={t('saves.undo')} cancel={t('saves.goBack')} onConfirm={() => undo(id)} onCancel={() => ask('')}>
                <p>
                  {t('saves.undoAsk')} {later && t('saves.undoLater')}
                </p>
              </Confirm>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** What was put aside, as long as the account lacks something of it. */
function Guest({ t, link, busy, run, tower, free }: Shown & { tower: At<'kept'>; free: boolean }) {
  const { profile } = tower;
  // It is read from the storage, which has changed whenever the account has been heard of.
  const guest = useMemo(() => link.guest, [link, tower]);
  const both = guest && join(profile, guest);
  if (!guest || !both || sameProfile(both, profile)) return null;
  return (
    <section className="settings__part">
      <h3 className="menu__label">{t('saves.aside')}</h3>
      <p>{t('saves.guestText')}</p>
      <Comparison t={t} one={[t('saves.aside'), guest]} two={[t('saves.there'), profile]} both={fitting(both, profile)} />
      {free && (
        <Button sending={busy} onClick={() => run(() => link.confirmGuest().then(() => whenKept('saves.joined')))}>
          {t('saves.add')}
        </Button>
      )}
    </section>
  );
}

const CHOICE = 'choice';

function Kept({ tower, free, ...shown }: Shown & { tower: At<'kept'>; free: boolean }) {
  const { t, link, run } = shown;
  // There is one place for a question, under the list: what it is about, an import or the choice of builds.
  const [asked, ask] = useState('');
  const { imports, today } = tower;
  const choice = toChoose(tower);
  const waits = !free && (choice || imports.length > 0);
  const keep = (lists: Lists) => {
    ask('');
    run(() => link.choose(lists).then(() => whenKept('saves.chose')));
  };
  return (
    <>
      <section className="settings__part">
        <p>{t('saves.kept')}</p>
        <p>{today ? t('saves.ash', today) : t('saves.ashNobody')}</p>
        {choice && !free && <p>{t('saves.roomy')}</p>}
        {waits && <p>{t('saves.duringRun')}</p>}
      </section>
      {choice && free && <Choose t={t} {...choice} asked={asked && (asked === CHOICE ? 'this' : 'other')} ask={(open) => ask(open ? CHOICE : '')} keep={keep} />}
      <Guest {...shown} tower={tower} free={free} />
      <Imports {...shown} imports={imports} free={free} asked={asked} ask={ask} />
    </>
  );
}

export function SavesPage({ game, place }: { game: GameCommands; place: Place }) {
  const t = useT('tower');
  const tower = useHud((s) => s.tower);
  const [busy, hold] = useState(false);
  const [said, say] = useState<PlainKey | null>(null);
  const { tower: link } = game;
  // The saves do not change while a run waits under the page.
  const free = place !== 'run';
  // Another device may have been at it since.
  useEffect(() => {
    if (free) link?.soon(0);
  }, [link, free]);
  if (!link) return null;
  const run: Run = async (act) => {
    if (busy) return;
    say(null);
    hold(true);
    say(await act());
    hold(false);
  };
  const shown = { t, link, busy, run };
  return (
    <>
      <p className="saves-said" role="status">
        {said && t(said)}
      </p>
      {tower.state === 'offer' ? (
        <Offer {...shown} tower={tower} free={free} leave={() => game.closeSettings()} />
      ) : tower.state === 'kept' ? (
        <Kept {...shown} tower={tower} free={free} />
      ) : (
        <InTheWay {...shown} state={tower.state} free={free} />
      )}
    </>
  );
}
