/**
 * The Tower of this browser and the account it belongs to. The saves of the browser stay what the game plays with. Here
 * they are held against the account whenever there is time for it: what was reached goes there, what another device has
 * reached comes back, and the runs that the board has played again are handed in for their ash. Without a network, an
 * account or the feature nothing of that happens, and nobody notices.
 *
 * A browser that has something of its own is never joined to an account by itself. The player sees both sides first
 * (`offer`), and the screens call `confirm` or `decline`. Until then it goes on alone.
 */
import { RECEIPT_LASTS, PLAYER_HEADER, type Signed } from '../../server/protocol';
import type { TowerView } from '../../server/world/tower';
import { readChosen, writeChosen, type Chosen } from '../engine/settings';
import { adopt, gather } from '../storage/tower';
import { alone, catchUp, crowded, fitting, grow, isBlank, isEmpty, join, listsOf, over, readProfile, sameProfile, shared, withLists, type Lists, type Stay, type TowerProfile } from '../tower/profile';
import { choicesOf, newest, readChoices, sameChoices, SHARED, withChoices, type Shared } from '../tower/settings';
import { ownKey } from './ladder';
import type { Saying } from '../world/say';

const KEY = 'hon-kiem.tower';
const PATIENCE = 12_000;
/** After the last thing that happened, so that a burst of changes goes out as one. */
const SOON = 1500;
/** Milliseconds until it is tried again while the account is out of reach. */
const AGAIN = [30_000, 60_000, 120_000, 300_000, 600_000];
const TRIES = 5;
/** So many accounts that have been here are remembered with what they had not handed in. */
const PARKED = 3;
/** And so many that he has been shown an offer of. */
const ASKED = 8;
/** Runs of this visit of which it is remembered what they have brought. Only the one that ended last is ever asked for. */
const LATELY = 8;

export type Offer = {
  here: TowerProfile;
  there: TowerProfile;
  /** What it would come to. */
  both: TowerProfile;
  /** The builds of both, if they are more than a device has room for. */
  crowded: Lists | null;
  /** What is here belongs to another account that was signed in before. */
  other: boolean;
};
export type TowerState =
  /** The storage of this browser has no room for what the account holds. Everything in it is as it was. */
  | { state: 'full' }
  /** There is no feature, no account, or nobody is signed in. */
  | { state: 'off' }
  /** Out of reach. What was reached waits here. */
  | { state: 'away' }
  /** The account takes nothing at the moment, and says why. */
  | { state: 'held'; why: string; said?: Saying[] }
  | ({ state: 'offer' } & Offer)
  | {
      state: 'kept';
      profile: TowerProfile;
      /** All of the builds, until the player has chosen, if this device or the account has not room for every one. */
      crowded: Lists | null;
      /** Those of them that are only here, because the account has no room for them. Everything else has gone there. */
      waiting: Lists | null;
      imports: TowerView['imports'];
      today?: TowerView['today'];
      /** What the runs of this visit have brought to the open world, each as soon as it is there. */
      brought?: readonly Brought[];
    };
/** `run` is the ticket it was played with (`Entry` in ladder.ts). They are not counted in the order they were played in. */
type Brought = { run: string; wave: number; ash: number };

/** `version` is that of the account then. */
type Seen = { seen: TowerProfile; had: Lists; version?: number };
type Tie = Seen & { account: string };
/** The account that has taken in what a guest had. `by` is the import that did it, for as long as it stands. Without it he
 * has taken that back, or there was no room for all of it. */
type Into = { account: string; by?: { id: string; until: number } };
/** `idle`: the account has no fighter yet who could have the ash. */
type Run = { run: string; at: number; account: string | null; idle?: boolean };
interface Memory {
  /** Whose Tower is in this browser, and what both sides knew when they last heard of each other. */
  tie?: Tie;
  /** Accounts that were here before with something they had not handed in. */
  parked?: (Tie & { mine: TowerProfile })[];
  /** What was here before it first went into an account, or gave way to one. */
  guest?: TowerProfile;
  /** Where that has gone since. Nothing as long as it has been in no account. */
  into?: Into;
  /** An import whose answer has not come yet, the account it is for, and whether it is of what a guest had. */
  importing?: { id: string; account: string; guest: boolean };
  /** Runs that the board may have played again. */
  runs?: Run[];
  /** When a setting was last touched here, as long as the account has not heard of it. */
  touched?: Partial<Record<Shared, number>>;
  /** Accounts whose offer he has been shown. */
  asked?: string[];
}

/** Without storage it lasts for this visit. */
let visit: Memory = {};
function memory(): Memory {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Memory;
    const known = <S extends Seen>(it: S): S => ({ ...it, seen: readProfile(it.seen) });
    return { ...kept, tie: kept.tie && known(kept.tie), parked: kept.parked?.map(known) };
  } catch {
    return visit;
  }
}
/** Read anew every time, because another tab may have written meanwhile. */
function remember(change: (memory: Memory) => Memory): void {
  visit = change(memory());
  try {
    localStorage.setItem(KEY, JSON.stringify(visit));
  } catch {
    // It then lasts for this visit only.
  }
}

/** Whether what this browser has of the Tower is that of this account. */
export const belongsTo = (account: string): boolean => memory().tie?.account === account;

/** There is nothing to talk to: no feature, or nobody is signed in. */
class Off extends Error {}
class Away extends Error {}
/** The account has turned it down for a reason that a player understands. */
class Refused extends Error {
  constructor(
    why: string,
    readonly said?: Saying[],
  ) {
    super(why);
  }
}
class Full extends Error {}

/** `mute`: the server is from before there was a choice of a calling, and forgets what it is told of the others. */
type View = TowerView & { stale?: boolean; brought?: Omit<Brought, 'run'>; mute?: boolean };
async function call(url: string, options: RequestInit, signal: AbortSignal): Promise<[status: number, answer: any]> {
  try {
    const response = await fetch(url, { cache: 'no-store', ...options, signal: AbortSignal.any([signal, AbortSignal.timeout(PATIENCE)]) });
    return [response.status, await response.json()];
  } catch {
    throw new Away();
  }
}

export interface Here {
  /** Nothing is being played, so the saves may change. */
  idle(): boolean;
  /** The saves have changed. */
  adopted(): void;
  /** The account knows better what the player has set. */
  chose(chosen: Chosen): void;
  tell(state: TowerState): void;
}

export class TowerLink {
  private readonly abort = new AbortController();
  private timer?: ReturnType<typeof setTimeout>;
  private tail: Promise<unknown> = Promise.resolve();
  private missed = 0;
  private brought: Brought[] = [];
  private told: TowerState = { state: 'off' };
  /** Accounts whose offer he has been shown on this visit, should the storage have no room for that. */
  private readonly heard = new Set<string>();

  /** `whole`: a page on which nobody plays the Tower sees to the settings only. */
  constructor(
    private readonly here: Here,
    private readonly whole = true,
  ) {
    const { signal } = this.abort;
    globalThis.window?.addEventListener('online', () => this.soon(), { signal });
    globalThis.document?.addEventListener('visibilitychange', () => document.hidden || this.soon(), { signal });
  }

  dispose(): void {
    this.abort.abort();
    clearTimeout(this.timer);
  }

  /** Something has changed here, or may have changed elsewhere. */
  soon(pause = SOON): void {
    clearTimeout(this.timer);
    if (!this.abort.signal.aborted) this.timer = setTimeout(() => void this.sync(), pause);
  }

  /** The player has set something, or given it back to the device. */
  chose(before: Chosen, after: Chosen): void {
    const fields = SHARED.filter((field) => JSON.stringify(before[field]) !== JSON.stringify(after[field]));
    if (!fields.length) return;
    remember((m) => ({ ...m, touched: { ...m.touched, ...Object.fromEntries(fields.map((field) => [field, Date.now()])) } }));
    this.soon();
  }

  /** Whether there is somebody who can do something with a receipt. The board has to play the run again for each. */
  get wanted(): boolean {
    return !!this.shown || !!memory().tie;
  }
  /** The board has counted this run. */
  earned(run: string): void {
    // He has handed the same one in again, under another name, and it is paid for.
    if (this.brought.some((it) => it.run === run)) return;
    const account = memory().tie?.account ?? null;
    remember((m) => ({ ...m, runs: [...(m.runs ?? []).filter((it) => it.run !== run), { run, at: Date.now(), account }].slice(-50) }));
    this.soon(0);
  }

  /** Whether both sides wait for an answer of which he has not heard yet. They come up by themselves only that once. */
  get unasked(): boolean {
    const account = this.shown?.account;
    return this.told.state === 'offer' && !!account && !this.heard.has(account) && !memory().asked?.includes(account);
  }
  /** He has both sides before him. */
  asked(): void {
    const { shown } = this;
    if (!shown) return;
    this.heard.add(shown.account);
    remember((m) => ({ ...m, asked: [shown.account, ...(m.asked ?? []).filter((it) => it !== shown.account)].slice(0, ASKED) }));
  }

  /** Holds this browser against the account, there and back. */
  sync(): Promise<void> {
    return this.turn(async () => {
      if (!this.here.idle()) return;
      const view = await this.settings(await this.look());
      const mine = gather();
      if (!mine || !this.whole) return;
      const { tie } = memory();
      if (tie?.account === view.account) return this.exchange(view, mine, tie);
      // Two who share a browser take turns without a question: what is here belongs to the other one, who has it still.
      if (!nothingNew(mine, view) && !(tie && view.version)) return this.offer(mine, view, !!tie);
      await this.exchange(view, mine, untold(mine));
    });
  }

  /** Joins what is here into the account that is signed in. If the network goes in the middle of it, here everything is as
   * it was, and the next try is the same import. */
  confirm(): Promise<void> {
    return this.turn(async () => {
      const mine = gather();
      if (mine) await this.bring(mine, await this.look());
    });
  }
  /** The same for what had to give way, or was taken back. */
  confirmGuest(): Promise<void> {
    return this.turn(async () => {
      const view = await this.look();
      const guest = guestOf(view.account);
      if (guest) await this.bring(guest, view, true);
    });
  }
  /** What was here before anybody signed in, for the account that is shown: he has declined it, or taken it back. */
  get guest(): TowerProfile | null {
    return this.shown ? guestOf(this.shown.account) : null;
  }

  /** The account as it is, without what is here. That is put aside. */
  decline(): Promise<void> {
    return this.turn(async () => {
      const view = await this.look();
      const mine = gather();
      if (mine && memory().tie?.account !== view.account) await this.exchange(view, mine, untold(mine), { aside: true });
    });
  }

  /** Takes an import back. False if something else has been written meanwhile, or its days are over, and then nothing has
   * happened. */
  async undo(id: string): Promise<boolean> {
    let done = false;
    await this.turn(async () => {
      const mine = gather();
      const { tie } = memory();
      const { version } = this.shown ?? (await this.look());
      // What was reached here meanwhile goes to the account first, and then he can look at it again.
      if (!mine || (tie && untaken(tie, mine))) return this.keepUp(await this.look());
      const view = await this.ask({ action: 'undo', id, version }).catch((error) => {
        if (!(error instanceof Refused)) throw error;
        // It is not the last one any more. That is no fault of the account, which would say so when it is looked at.
      });
      if (!view) return this.keepUp(await this.look());
      done = !view.stale;
      if (done) this.take(view, mine, { had: tie?.account === view.account ? tie.had : undefined });
      else await this.keepUp(view);
    });
    return done;
  }

  /** Says which builds stay, after more of them have come together than there is room for. Only what he saw can go. */
  choose({ builds, presets }: Lists): Promise<void> {
    return this.turn(async () => {
      const view = await this.look();
      const had = this.listed ?? this.lists(view).all;
      const cut = (all: TowerProfile) => catchUp(all, { seen: all, had }, { ...all, builds, school: { ...all.school, presets } });
      await this.keepUp(view, cut);
    });
  }

  private tell(state: TowerState): void {
    this.told = state;
    this.here.tell(state);
  }

  // --- One thing after the other ----------------------------------------------------

  private turn(job: () => Promise<void>): Promise<void> {
    const next = this.tail.then(async () => {
      if (this.abort.signal.aborted) return;
      clearTimeout(this.timer);
      try {
        await job();
        this.missed = 0;
      } catch (error) {
        if (this.abort.signal.aborted) return;
        if (error instanceof Off) this.tell({ state: 'off' });
        else if (error instanceof Refused) this.tell({ state: 'held', why: error.message, ...(error.said && { said: error.said }) });
        else {
          this.tell({ state: error instanceof Full ? 'full' : 'away' });
          this.later();
        }
      }
    });
    this.tail = next;
    return next;
  }

  private later(): void {
    this.soon(AGAIN[Math.min(this.missed++, AGAIN.length - 1)]);
  }

  /** What the player sees at the moment. An order goes by that. */
  private shown?: View;
  private async ask(order?: object): Promise<View> {
    const [status, answer] = await call(
      '/world/tower',
      order ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(order) } : {},
      this.abort.signal,
    );
    if (status === 401 || status === 404) {
      this.shown = undefined;
      throw new Off();
    }
    if (status === 409 && !answer.stale) throw new Refused(answer.error, answer.said);
    if (status !== 200 && status !== 409) throw new Away();
    return { ...answer, profile: readProfile(answer.profile), mute: !answer.profile?.callings, choices: readChoices(answer.choices) };
  }
  private async look(): Promise<View> {
    const view = await this.ask();
    // Nothing can be written, so there is no use in going on.
    if (view.held) throw new Refused(view.held, view.said);
    return view;
  }
  /** `make` gives the order for what the account holds, or nothing once there is nothing to order. */
  private async insist(view: View, make: (view: View) => object | null): Promise<View> {
    for (let i = 0; i < TRIES; i++) {
      const order = make(view);
      if (!order) return view;
      view = await this.ask({ ...order, version: view.version });
      if (!view.stale) return view;
    }
    throw new Away();
  }

  // --- The profile ---------------------------------------------------------------------

  private offer(here: TowerProfile, view: View, other: boolean): void {
    const { profile: there } = view;
    const both = join(there, here);
    this.shown = view;
    this.tell({ state: 'offer', here, there, both: fitting(both, there), crowded: crowd(both), other });
  }
  /** Tells the account what has been done here `since`, and puts here what it holds then. `last` is done to it at the end. */
  private async exchange(view: View, mine: TowerProfile, since: Seen, { aside = false, last }: { aside?: boolean; last?: (all: TowerProfile) => TowerProfile } = {}): Promise<void> {
    const waiting = memory().parked?.find(({ account }) => account === view.account);
    let rest = NONE;
    const next = await this.insist(view, ({ profile: theirs, version }) => {
      // An account only goes on. This one has come back from a copy, so that nothing it lacks has been deleted by anybody.
      const heard = (all: TowerProfile, from: Seen, there: TowerProfile) =>
        version < (from.version ?? 0) ? join(all, there) : catchUp(all, from, there);
      let all = heard(theirs, since, mine);
      if (waiting) all = heard(all, waiting, readProfile(waiting.mine));
      all = last?.(all) ?? all;
      const taken = fitting(all, theirs);
      rest = alone(listsOf(all), listsOf(taken));
      return sameProfile(taken, theirs) ? null : { action: 'save', profile: taken };
    });
    const { tie } = memory();
    // Nothing of his own stays here after he has chosen, nor what belongs to somebody else.
    const stay = aside || last || (tie && tie.account !== view.account) ? {} : { had: tie?.had ?? NONE, copies: true };
    if (waiting) {
      // Of what was put aside for this account only that stays aside which it has no room for.
      const { account, profile: seen, version } = next,
        had = listsOf(seen),
        still = shared(rest, listsOf(readProfile(waiting.mine)));
      const left = isEmpty(still) ? [] : [{ account, seen, had, version, mine: withLists(seen, both(had, still)) }];
      remember((m) => ({ ...m, parked: m.parked?.flatMap((it) => (it.account === account ? left : [it])) }));
    }
    if (this.take(next, mine, stay, aside)) await this.redeem(next);
  }
  private async keepUp(view: View, last?: (all: TowerProfile) => TowerProfile): Promise<void> {
    const mine = gather();
    const { tie } = memory();
    if (mine && tie?.account === view.account && this.here.idle()) await this.exchange(view, mine, tie, { last });
  }
  private async bring(mine: TowerProfile, view: View, ofGuest = false): Promise<void> {
    if (!this.here.idle()) return;
    const bringAs = async (id: string) => {
      // What belongs to an account is safe there, and would take the place of what a guest has.
      remember((m) => {
        const guest = ofGuest || !m.tie;
        return { ...m, importing: { id, account: view.account, guest }, guest: guest ? mine : m.guest };
      });
      view = await this.insist(view, () => ({ action: 'import', id, profile: mine }));
    };
    const { importing } = memory();
    const again = importing?.account === view.account;
    await bringAs(again ? importing.id : uuid());
    // One whose answer was lost has been done already, and what came after it was not in it.
    if (again && !nothingNew(mine, view)) await bringAs(uuid());
    const now = gather();
    const { tie } = memory();
    if (now && tie?.account === view.account) await this.exchange(view, now, tie);
    else if (this.take(view, mine, { had: NONE, copies: true })) await this.redeem(view);
  }
  /** Remembers what is here before it gives way to something else. */
  private putAside(mine: TowerProfile): void {
    remember((m) => {
      if (!m.tie) return { ...m, guest: mine };
      const parked = [{ ...m.tie, mine }, ...(m.parked ?? []).filter(({ account }) => account !== m.tie?.account)];
      return { ...m, tie: undefined, parked: parked.slice(0, PARKED) };
    });
  }
  /** What was here after the account had last been put in its places. */
  private left: TowerProfile | null = null;
  /** Puts what the account holds in its places here, beside what may `stay`. Not if a run has begun or something has changed
   * since `mine`: then everything stays as it was, and it is all done again. */
  private take(view: View, mine: TowerProfile | null, stay: Stay = {}, aside = false): boolean {
    this.shown = view;
    const now = gather();
    if (!now || !mine || !this.here.idle() || !sameProfile(now, mine)) {
      this.soon();
      return false;
    }
    const { account, profile, version, mute } = view;
    const { tie } = memory();
    // The one from before may come back, and has not heard of everything yet.
    if (aside || (tie && tie.account !== account && unheard(tie, now))) this.putAside(now);
    const changed = fill(mute ? { ...profile, callings: now.callings } : profile, stay);
    const left = (this.left = gather() ?? profile);
    // What the account does not hold is not known to it, and goes on being offered.
    const next = { account, seen: profile, had: shared(listsOf(left), listsOf(profile)), version };
    remember(({ importing, ...m }) => ({ ...m, tie: next, into: whereTo({ ...m, importing }, view, listsOf(left)) }));
    if (changed) this.here.adopted();
    this.show(view);
    // He had two of a build that was changed or deleted elsewhere, and the one that is left is news to the account.
    if (!isEmpty(alone(listsOf(left), next.had)) && untaken(next, left)) this.soon();
    return true;
  }
  /** What he can choose from. */
  private listed?: Lists;
  private lists({ account, profile }: View) {
    const there = listsOf(profile),
      here = listsOf(this.left ?? gather() ?? profile),
      parked = memory().parked?.find((it) => it.account === account);
    const own = parked ? both(here, alone(listsOf(readProfile(parked.mine)), there)) : here,
      waiting = alone(own, there),
      all = crowded(there, own);
    return { all: all ?? there, crowded: all, waiting: isEmpty(waiting) ? null : waiting };
  }
  private show(view: View): void {
    this.shown = view;
    const { brought } = this;
    const { profile, imports, today } = view;
    const { all, ...lists } = this.lists(view);
    this.listed = all;
    this.tell({ state: 'kept', profile, ...lists, imports, ...(today && { today }), ...(brought.length > 0 && { brought }) });
  }

  // --- Runs ------------------------------------------------------------------------------

  /** Fetches the receipt of each run from the board and hands it in. The board or the network may be away meanwhile:
   * the Tower is in the account already, and the runs wait. */
  private async redeem(view: View): Promise<void> {
    const keep = (which: (it: Run) => boolean) => remember((m) => ({ ...m, runs: m.runs?.filter(which) }));
    keep(({ at }) => Date.now() - at < RECEIPT_LASTS);
    const mine = ({ account, idle }: Run) => (account === null || account === view.account) && !(idle && !view.today);
    try {
      for (const { run } of (memory().runs ?? []).filter(mine)) {
        const paid = await this.handIn(run, view.account);
        // It counts for the record of the account, and for the fighter as soon as there is one.
        if (paid && !paid.today) remember((m) => ({ ...m, runs: m.runs?.map((it) => (it.run === run ? { ...it, idle: true } : it)) }));
        else keep((it) => it.run !== run);
        if (paid?.brought) this.brought = [...this.brought, { run, ...paid.brought }].slice(-LATELY);
        if (paid && !this.take(paid, this.left, { had: memory().tie?.had, copies: true })) this.show(paid);
      }
    } catch (error) {
      if (!(error instanceof Away)) throw error;
      this.later();
    }
  }
  /** Nothing if there is no receipt for it, or if nobody takes it. */
  private async handIn(run: string, account: string): Promise<View | undefined> {
    const [status, answer] = await call(`/api/receipts/${run}?account=${account}`, { headers: { [PLAYER_HEADER]: ownKey() } }, this.abort.signal);
    if (status >= 500 || status === 429) throw new Away();
    // The board has not played it again: it signs nothing, or it had no time.
    if (status !== 200) return;
    try {
      return await this.ask({ action: 'receipt', receipt: (answer as Signed).receipt });
    } catch (error) {
      if (!(error instanceof Refused)) throw error;
      // It was handed in for somebody else, or too late. With an account that takes nothing for some days it can wait.
      await this.look();
    }
  }

  // --- The settings ---------------------------------------------------------------------

  /** The newest of each, on both sides. They need nobody's leave, and go by the clock of the account. */
  private async settings(view: View): Promise<View> {
    const { touched = {} } = memory();
    const chosen = readChosen(),
      mine = choicesOf(chosen, touched),
      now = Date.now();
    const both = newest(view.choices, readChoices(mine, view.now, now - view.now));
    if (!sameChoices(both, view.choices)) view = await this.ask({ action: 'settings', choices: mine, now });
    const next = withChoices(chosen, view.choices);
    remember((m) => ({ ...m, touched: Object.fromEntries(Object.entries(m.touched ?? {}).filter(([field, at]) => touched[field as Shared] !== at)) }));
    // He may have gone on setting things meanwhile.
    if (JSON.stringify(readChosen()) !== JSON.stringify(chosen)) this.soon();
    else if (SHARED.some((field) => JSON.stringify(next[field]) !== JSON.stringify(chosen[field]))) {
      writeChosen(next);
      this.here.chose(next);
    }
    return view;
  }
}

/** What this account may be offered of a guest: something that no account has had yet, or that has been in this one. */
function guestOf(account: string): TowerProfile | null {
  const { guest, into } = memory();
  return guest && (!into || (into.account === account && !into.by)) ? readProfile(guest) : null;
}
/** Where a guest's things are, now that the account is as `view` says and has `left` these builds here. */
function whereTo({ guest, importing, into }: Memory, { account, profile, imports, now }: View, left: Lists): Into | undefined {
  if (!guest) return;
  const all = readProfile(guest);
  const grown = sameProfile(grow(profile, all), profile);
  if (importing?.guest && importing.account === account) {
    const by = imports.find(({ id }) => id === importing.id);
    // What the account has no room for may wait here among the builds. If it is in neither place it has not gone in yet.
    if (grown && isEmpty(alone(listsOf(all), both(listsOf(profile), left)))) return { account, by: { id: importing.id, until: by?.until ?? 0 } };
    if (by) return { account };
  }
  // It may have been taken back on another device too. What only grows cannot be missing for any other reason, but a build
  // may have been deleted, and that is not put aside.
  const by = into?.account === account ? into.by : undefined;
  const stands = by && (imports.some(({ id }) => id === by.id) || (grown && now >= by.until));
  return by && !stands ? { account } : into;
}
/** A device that has nothing to tell. */
const untold = (mine: TowerProfile): Seen => ({ seen: mine, had: listsOf(mine) });
/** Whether there is something here that the account has not heard of, and whether there is something that it would take. */
const unheard = (since: Seen, mine: TowerProfile) => !sameProfile(catchUp(since.seen, since, mine), since.seen);
const untaken = (since: Seen, mine: TowerProfile) => !sameProfile(fitting(catchUp(since.seen, since, mine), since.seen), since.seen);
/** What an account knows of a browser that it has never heard of. */
const NONE: Lists = { builds: [], presets: [] };
const both = (a: Lists, b: Lists): Lists => ({ builds: [...a.builds, ...b.builds], presets: [...a.presets, ...b.presets] });
function fill(profile: TowerProfile, stay: Stay): boolean {
  try {
    return adopt(profile, stay);
  } catch {
    throw new Full();
  }
}
/** Whether an account can come in here without anybody losing or gaining what they did not ask for. */
const nothingNew = (mine: TowerProfile, { profile }: View) => isBlank(mine) || sameProfile(join(profile, mine), profile);
const crowd = (profile: TowerProfile): Lists | null => {
  const { builds, presets } = over(profile);
  return builds || presets ? listsOf(profile) : null;
};
/** crypto.randomUUID exists only on secure pages. */
function uuid(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}
