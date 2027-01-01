import { randomBytes } from 'node:crypto';
import { createServer, type IncomingMessage } from 'node:http';
import { WebSocketServer } from 'ws';
import { isBody } from '../../src/world/bodies';
import { callingOf } from '../../src/world/callings';
import { lookOf } from '../../src/world/boards';
import { enabled, spokenTo } from '../../src/world/journey';
import { doorsOf } from '../../src/world/runs';
import type { TaskView } from '../../src/world/tasks';
import { MODES } from '../../src/modes';
import { known } from '../../src/world/protocol';
import { boards, type BoardId } from '../../src/world/ranks';
import { accountName, carried, readCode, same, settling, summary, taken, type Holder } from './accounts';
import type { Purpose, SignIn } from './identity';
import { refusal, RuleError } from '../../src/world/rules';
import type { WorldGame } from './game';
import { browserDays } from './ranked';
import { guestDays, type Account, type WorldStore } from './store';
import { percentile } from './host';
import { address as addressOf, Budget, Slots } from './limits';
import { Reader } from '../receipt';
import { tidied } from './rename';
import { accountMark } from './tower';
import { answerTower, longestOrder } from './towerRoute';
import { type PlainCode, say, textOf } from '../../src/world/say';

const boardRoute = new RegExp(`^/world/ranks\\?board=(${boards.join('|')})&page=(mine|\\d{1,5})(?:&term=([1-9]\\d{0,5}))?(?:&of=(even))?$`);
/** The body of an order, or null if it is longer than `most` bytes. */
async function bodyOf(req: IncomingMessage, most: number) {
  const parts: Buffer[] = [];
  let length = 0;
  for await (const part of req) {
    parts.push(part);
    if ((length += part.length) > most) return null;
  }
  return Buffer.concat(parts).toString();
}

/** Everything the gateway answers over HTTP and the door for the sockets. It listens nowhere by itself. */
export function answer({
  store,
  game,
  signIn,
  origin,
  invite: invited,
  header,
  receipts = new Reader(),
  ending,
}: {
  store: WorldStore;
  game: WorldGame;
  signIn: SignIn;
  origin: string;
  invite?: string;
  header?: string;
  /** Knows whose runs of the Tower to believe. */
  receipts?: Reader;
  ending: () => boolean;
}) {
  const online = new WebSocketServer({ noServer: true, maxPayload: 1024, perMessageDeflate: false });
  const cookie = (r: IncomingMessage) => r.headers.cookie?.match(/(?:^|; *)hk_world=([a-f0-9]{64})(?:;|$)/)?.[1] ?? '';
  const browserOf = (r: IncomingMessage) => r.headers.cookie?.match(/(?:^|; *)hk_browser=([a-f0-9]{64})(?:;|$)/)?.[1];
  /** Two accounts that are played in one browser are not two people who fight for a place. So while there are places each browser
   * has a number that says nothing about anybody, and stays when somebody signs out. */
  const watched = (a: Account) => store.watchful && a.hero.linked && !a.leaving;
  // Changes, then everything that asks who a cookie belongs to. A journal left open asks again after every reward.
  const changes = new Budget(100),
    visits = new Budget(600),
    // Wrong invitations and codes count together, wherever they come from. Players who are already in are not held up.
    guesses = new Budget(100),
    // Without an invitation anybody with an account can make a fighter. Many phones share one address, so it is not one or two.
    newcomers = new Budget(20, Date.now, 20_000, 3_600_000);
  const reads = new Slots(16);
  const leaving = async (token: string) => (await reads.run(() => store.lookup(token)))?.leaving ?? undefined;
  /** The version of the protocol for whoever has just come in with this session. The page heard only of the one before. */
  const tongue = async (token: string) => {
    const a = await reads.run(() => store.lookup(token)).catch(() => undefined);
    return a && spokenTo(a.hero);
  };
  /** Whose account it is, once accounts of their own are open. */
  const holding = async (token: string) => (store.accounts && token ? await reads.run(() => store.account(token)) : undefined);
  /** What the page may know of it. Missing while the feature is off, null for somebody who is not signed in. */
  const own = (me?: Holder) => {
    if (!store.accounts) return;
    if (!me) return null;
    const { codes, made, waiting, until, fighter, leaving } = me;
    return {
      ...{ codes, made: made ?? undefined, waiting: waiting ?? undefined, until: until ?? undefined },
      ...{ former: (until && me.former) || undefined, due: me.due || undefined },
      leaving: (!fighter && leaving) || undefined,
    };
  };
  let lastCpu = process.cpuUsage(),
    lastTime = performance.now();
  const http = createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json');
    const reply = (value: unknown, status = 200) => {
      res.statusCode = status;
      res.end(JSON.stringify(value));
    };
    if (req.url === '/healthz') return reply({ ready: !ending(), books: store.books.health() }, ending() ? 503 : 200);
    const ready = !ending() && game.ready;
    if (req.url === '/readyz') return reply({ ready }, ready ? 200 : 503);
    if (req.url === '/metrics') {
      const regions = Object.fromEntries(Object.entries(game.regions).map(([area, r]) => [area, r.stats]));
      const ready = game.ports;
      const usage = process.cpuUsage(lastCpu),
        now = performance.now();
      const cpu = (usage.user + usage.system) / 1000 / Math.max(1, now - lastTime);
      lastCpu = process.cpuUsage();
      lastTime = now;
      return reply({
        cpu,
        limited: { shore: game.load.shore.limited, lake: game.load.lake.limited },
        tickP95: Math.max(0, ...ready.map((r) => r.stats?.tickP95 ?? 0)),
        tickP99: Math.max(0, ...ready.map((r) => r.stats?.tickP99 ?? 0)),
        commitP95: percentile(store.latencies, 0.95),
        frameP95: percentile(game.frameDelay, 0.95),
        receipts: game.receiptDelay.snapshot(),
        dispatch: game.dispatchDelay.snapshot(),
        committed: store.committed,
        regions,
        ...(game.rooms && { arena: { ...game.arena?.stats, limit: game.rooms.limit, limited: game.load.arena.limited } }),
        ...(game.hunts && { hunts: { on: game.regions.shore?.stats?.hunts ?? 0, limit: game.hunts } }),
        restarts: game.restarts,
        population: game.players.size,
        pending: store.pending,
        oldestMs: store.pending ? Math.max(0, Date.now() - store.oldest) : 0,
        accepting: game.ready,
        books: store.books.health(),
        rss: process.memoryUsage.rss() + ready.reduce((sum, r) => sum + (r.stats?.rss ?? 0), 0),
      });
    }
    // Who is there can be told while a region comes back. The title of the game asks, and it needs no region. Nor does
    // the Tower, nor the calendar.
    const tower = store.tower && req.url === '/world/tower',
      season = store.season && (req.url === '/world/season' || req.url === '/world/terms') && req.url;
    const asking = store.accounts && !ending() && (tower || season || (req.method === 'GET' && req.url === '/world/session'));
    if (!ready && !asking) return reply(refusal('gate.saving'), 503);
    const setCookie = (token: string) =>
      res.setHeader(
        'Set-Cookie',
        'hk_world=' +
          token +
          '; Max-Age=' +
          (token ? guestDays * 86400 : 0) +
          '; Path=/world; HttpOnly; SameSite=Strict' +
          (origin.startsWith('https:') ? '; Secure' : ''),
      );
    const setBrowser = (number: string) =>
      res.appendHeader(
        'Set-Cookie',
        `hk_browser=${number}; Max-Age=${browserDays * 86400}; Path=/world; HttpOnly; SameSite=Strict` +
          (origin.startsWith('https:') ? '; Secure' : ''),
      );
    const wrong = (why: PlainCode) => {
      guesses.take('');
      return reply(refusal(why), 403);
    };
    const loginKey = req.headers.cookie?.match(/(?:^|; *)hk_login=([a-f0-9]{64})(?:;|$)/)?.[1] ?? '';
    const setLogin = (key: string) =>
      res.appendHeader(
        'Set-Cookie',
        'hk_login=' +
          key +
          '; Max-Age=' +
          (key ? 600 : 0) +
          '; Path=/world; HttpOnly; SameSite=Lax' +
          (origin.startsWith('https:') ? '; Secure' : ''),
      );
    /** Sends them to the provider. They come back with a proof that belongs to this session and this purpose. */
    const send = async (session: string, purpose: Purpose, otherwise: PlainCode) => {
      if (!signIn.label) return reply(refusal(otherwise), 503);
      signIn.discard(loginKey);
      try {
        const start = await signIn.begin(session, addressOf(req, header), purpose);
        setLogin(start.key);
        return reply({ url: start.url });
      } catch {
        return reply(refusal(otherwise), 503);
      }
    };
    try {
      if (req.method === 'GET' && req.url?.startsWith('/world/identity/return?')) {
        res.setHeader('Referrer-Policy', 'no-referrer');
        let success = false;
        try {
          await signIn.complete(loginKey, new URL(req.url, origin));
          success = true;
        } catch {
          /* keep the guest and discard token errors */
        }
        res.writeHead(303, { Location: success ? '/?world' : '/?world&login=retry' });
        res.end();
        return;
      }
      const from = addressOf(req, header);
      if (req.method === 'GET' && !visits.take(from)) return reply({}, 429);
      // Nothing in it is about anybody, so it takes no session: the board server asks, too.
      if (store.evens && req.url === '/world/waiting') return req.method === 'GET' ? reply(game.waiting) : reply({}, 405);
      if (season === '/world/terms') return req.method === 'GET' ? reply(await store.calendar()) : reply({}, 405);
      const book = req.method === 'GET' && /^\/world\/journal(?:\?before=(\d{1,15}))?$/.exec(req.url ?? '');
      if (book) {
        const journal = cookie(req) && (await reads.run(() => store.journal(cookie(req), book[1] ? Number(book[1]) : undefined)));
        if (!journal) return reply({}, 401);
        return reply({ ...journal, provider: signIn.label, account: own(await holding(cookie(req))) });
      }
      // Whom one could ask for a match, for a page that is not in the world yet.
      if (req.method === 'GET' && req.url === '/world/friends') {
        const a = cookie(req) && (await reads.run(() => store.lookup(cookie(req))));
        if (!a || a.leaving) return reply({}, 401);
        return reply(game.known(a));
      }
      // The board of the arena, a page at a time, with the own line for whoever has one.
      const ranks = req.method === 'GET' && boardRoute.exec(req.url ?? '');
      if (ranks) {
        const a = cookie(req) && (await reads.run(() => store.lookup(cookie(req))));
        if (!a || a.leaving) return reply({}, 401);
        const of = ranks[4] ? 'even' : 'own';
        if (!store.ranked(a.id, of) || (ranks[3] && !store.season)) return reply({}, 404);
        const page = ranks[2] === 'mine' ? 'mine' : Number(ranks[2]);
        return reply(await reads.run(() => store.ranking(ranks[1] as BoardId, page, a.id, Number(ranks[3]) || undefined, of)));
      }
      const board = store.boards && req.method === 'GET' && lookOf(/^\/world\/boards\?of=([a-z0-9-]{1,20})$/.exec(req.url ?? '')?.[1] ?? '');
      if (board) {
        const a = cookie(req) && (await reads.run(() => store.lookup(cookie(req))));
        if (!a || a.leaving) return reply({}, 401);
        return enabled(a.hero, 'boards') ? reply(await reads.run(() => store.board(a, board))) : reply({}, 404);
      }
      // Whoever fetches what the tasks of the day have brought gets the same answer, only later.
      const tasks = req.url === '/world/tasks';
      const answerTasks = async (pay: boolean) => {
        const a = cookie(req) && (await reads.run(() => store.lookup(cookie(req))));
        if (!a || a.leaving) return reply({}, 401);
        if (!enabled(a.hero, 'daily_tasks')) return reply({}, 404);
        const { paid, day: _, ...view } = await reads.run(() => store.tasks(a.id, pay));
        for (const receipt of paid) game.apply(receipt);
        // A run belongs to an account, and the arena lets no guest in (`admitted`).
        const modes = MODES.filter((mode) => (mode === 'world' ? !a.arenaOnly : a.hero.linked && (mode === 'tower' ? store.tower : store.arena(a.id))));
        return reply({ ...view, modes, extras: store.extras } satisfies TaskView);
      };
      if (tasks && req.method === 'GET') return answerTasks(false);
      if (tower && req.method === 'GET') return reply(...(await reads.run(() => answerTower({ store, game, receipts }, cookie(req)))));
      if (!tower && !tasks && !season && req.url !== '/world/session') return reply({}, 404);
      if (season && req.method === 'GET') return reply({}, 404);
      if (req.method === 'GET') {
        const token = cookie(req);
        const a = token && (await reads.run(() => store.lookup(token)));
        const me = await holding(token);
        // The browser counts from the day it got the cookie, however often somebody comes back.
        if ((a && a.renewed) || me?.renewed) setCookie(token);
        if (a && watched(a)) {
          const number = browserOf(req) ?? randomBytes(32).toString('hex');
          setBrowser(number);
          await reads.run(() => store.seen(a.id, number));
        }
        const moved = store.accounts && token && !a ? await reads.run(() => store.moved(token)) : undefined;
        const proof = signIn.proof(loginKey, token);
        let pending, note: PlainCode | undefined;
        if (proof?.purpose === 'erase') {
          const target = await store.owner(proof.who);
          if (a && !a.leaving && target?.id === a.id) pending = { erase: true, current: summary(a.hero, a.place) };
          else if (!a && me && !me.leaving && same(me, proof.who)) pending = { erase: true };
          else {
            signIn.discard(loginKey);
            if (a ? !a.leaving : me && !me.leaving) note = 'gate.otherAccountErase';
          }
        } else if (proof?.purpose === 'codes') {
          if (me && same(me, proof.who)) pending = { codes: true };
          else {
            signIn.discard(loginKey);
            if (me) note = 'gate.otherAccountCodes';
          }
        } else if (proof?.purpose === 'recover') {
          const target = await store.opens(proof.who);
          if (!a && !target.id && !target.undo) pending = { recover: true };
          else {
            signIn.discard(loginKey);
            if (!a) note = target.undo ? 'gate.noCodeNeeded' : taken;
          }
        } else if (proof) {
          const target = await store.opens(proof.who);
          if (proof.expected !== undefined && (proof.expected !== target.id || proof.undo !== !!target.undo)) {
            signIn.discard(loginKey);
            return reply({
              name: a ? a.hero.name : null,
              invite: !!invited,
              v: a ? spokenTo(a.hero) : store.version,
              provider: signIn.label,
              account: own(me),
            });
          }
          proof.expected = target.id;
          proof.undo = !!target.undo;
          pending = { target: target.hero, current: a ? summary(a.hero, a.place) : undefined, undo: target.undo };
        }
        const places = a && !a.leaving && store.watchful ? await store.standings(a.id) : undefined;
        return reply({
          name: a ? a.hero.name : null,
          invite: !!invited,
          callings: store.callings,
          arena: store.arena(a ? a.id : undefined) || undefined,
          even: (store.even(a ? a.id : undefined) && !!store.callings.length) || undefined,
          arenaOnly: (a && a.arenaOnly) || undefined,
          ranked: places?.own,
          fair: places?.even,
          boards: store.accounts && a && enabled(a.hero, 'boards') ? (enabled(a.hero, 'runs') ? doorsOf(a.hero) : []) : undefined,
          tower: store.tower && me ? { account: accountMark(me.id), record: await reads.run(() => store.farthest(me)) } : undefined,
          season: store.season ? await reads.run(() => store.seasons(me)) : undefined,
          tasks: (store.accounts && a && !a.leaving && enabled(a.hero, 'daily_tasks')) || undefined,
          v: a ? spokenTo(a.hero) : store.version,
          calling: a && callingOf(a.hero) !== 'sword' ? callingOf(a.hero) : undefined,
          provider: signIn.label,
          pending,
          moved,
          ...(note && { note: textOf(say(note)), said: [say(note)] }),
          leaving: (a && a.leaving) || undefined,
          linked: a ? a.hero.linked : undefined,
          account: own(me),
          fighter: store.accounts && a ? { ...summary(a.hero, a.place), carried: store.tower ? carried(a.hero) : undefined } : undefined,
          closed: !ready || undefined,
        });
      }
      if (
        req.method !== 'POST' ||
        req.headers.origin !== origin ||
        !req.headers['content-type']?.startsWith('application/json')
      )
        return reply({}, 403);
      if (!changes.take(from)) return reply({}, 429);
      const raw = await bodyOf(req, tower ? longestOrder : 512);
      if (raw === null) return reply({}, 413);
      if (tower) return reply(...(await reads.run(() => answerTower({ store, game, receipts }, cookie(req), JSON.parse(raw)))));
      if (tasks) return answerTasks(true);
      if (season) {
        const { wear } = JSON.parse(raw) ?? {};
        if (wear !== null && (typeof wear !== 'string' || !/^(tower|arena|even)-[1-9]\d{0,5}$/.test(wear))) return reply({}, 400);
        return (await reads.run(() => store.wear(cookie(req), wear))) ? reply({ worn: wear }) : reply({}, 401);
      }
      const { name, invite, action, code, set, device, attempt, calling, body, arena } = JSON.parse(raw) ?? {},
        called = tidied(name);
      const again = typeof attempt === 'string' && /^[a-f0-9-]{36}$/.test(attempt) ? attempt : undefined;
      const current = cookie(req);
      if (action === 'signin' || action === 'link') {
        if (!signIn.label) return reply(refusal('gate.signInMissing'), 503);
        const active = current && (await reads.run(() => store.lookup(current)));
        if (action === 'link' ? !active || active.device || active.leaving : !!active || (await holding(current)))
          return reply(refusal('gate.sessionChanged'), 409);
        signIn.discard(loginKey);
        try {
          if (!active && current) setCookie('');
          const start = await signIn.begin(active ? current : '', from);
          setLogin(start.key);
          return reply({ url: start.url });
        } catch {
          return reply(refusal('gate.signInDown'), 503);
        }
      }
      if (action === 'discard') {
        signIn.discard(loginKey);
        setLogin('');
        return reply({ ok: true });
      }
      if (action === 'confirm') {
        const proof = signIn.proof(loginKey, current);
        if (!proof || proof.purpose !== 'play' || proof.expected === undefined)
          return reply(refusal('gate.confirmOver'), 409);
        const label = accountName(req.headers['user-agent']);
        const creating = !proof.expected && !current;
        // Only a fighter takes an invitation, and whoever gives no name wants none yet.
        if (creating && store.accounts && name === undefined) {
          signIn.discard(loginKey);
          const data = await store.signUp(proof.who, label, proof.undo);
          if (data.fighter) game.revoke(data.fighter, undefined, 'Account moved');
          setCookie(data.token);
          setLogin('');
          return reply({ ok: true, leaving: data.leaving, account: own(data.account) });
        }
        if (creating && guesses.spent('')) return reply({}, 429);
        if (creating && invited && invite !== invited) return wrong('gate.wrongInvite');
        if (creating && !called) return reply(refusal('gate.badName'), 400);
        if (creating && calling !== undefined && !store.callings.includes(calling)) return reply(refusal('refusals.classClosed'), 400);
        if (creating && body !== undefined && !isBody(body)) return reply({}, 400);
        signIn.discard(loginKey);
        const data = await store.login(
          { who: proof.who, current, expected: proof.expected, undo: proof.undo, label },
          creating ? called : undefined,
          calling,
          body,
        );
        if (data.prior) game.revoke(data.prior);
        if (data.undone) game.revoke(data.id, undefined, 'Account moved');
        setCookie(data.token);
        setLogin('');
        return reply({ ok: true, v: await tongue(data.token), leaving: data.leaving, account: own(data.account) });
      }
      if (action === 'codes' && store.accounts) {
        const me = await holding(current);
        if (!me) return reply(refusal('gate.sessionOver'), 401);
        if (me.until) return reply(refusal(settling), 409);
        const proof = signIn.proof(loginKey, current),
          proven = proof?.purpose === 'codes' && same(me, proof.who);
        // Whoever reads these can take the account over, so an open game alone does not show them.
        if (!me.recent && !proven) return await send(current, 'codes', 'gate.signInDownCodes');
        if (proven) {
          signIn.discard(loginKey);
          setLogin('');
        }
        const made = await store.codes(current);
        return made ? reply(made) : reply(refusal('gate.sessionOver'), 401);
      }
      if (action === 'saved' && store.accounts) {
        const known = current && typeof set === 'string' && /^[a-f0-9-]{36}$/.test(set) && (await store.saved(current, set));
        return known ? reply({ ok: true }) : reply(refusal('gate.sessionOver'), 401);
      }
      if (action === 'void' && store.accounts) {
        const known = current && (await store.void(current));
        return known ? reply({ ok: true }) : reply(refusal('gate.sessionOver'), 401);
      }
      if (action === 'recover' && store.accounts) {
        if (current && (await reads.run(() => store.lookup(current))))
          return reply(refusal('gate.hasFighterHere'), 409);
        if (code === undefined) return await send(current, 'recover', 'gate.signInDownRecover');
        const proof = signIn.proof(loginKey, current);
        if (proof?.purpose !== 'recover') return reply(refusal('gate.confirmOver'), 409);
        if (guesses.spent('')) return reply({}, 429);
        const value = readCode(code),
          label = accountName(req.headers['user-agent']);
        const data = value && (await store.recover({ who: proof.who, code: value, label, current }));
        // The same words for a used code, an old one and one that never was.
        if (!data) return wrong('gate.codeUsed');
        signIn.discard(loginKey);
        if (data.fighter) game.revoke(data.fighter, undefined, 'Account moved');
        setCookie(data.token);
        setLogin('');
        return reply({ ok: true, leaving: data.leaving, account: own(data.account) });
      }
      // Whoever came for the arena alone has got an invitation since. Also while nobody new is let in like that.
      if (action === 'invite') {
        const a = current && (await reads.run(() => store.lookup(current)));
        if (!a || a.leaving) return reply(refusal('gate.sessionOver'), 401);
        if (!a.arenaOnly) return reply({ ok: true });
        if (guesses.spent('')) return reply({}, 429);
        if (invited && invite !== invited) return wrong('gate.wrongInvite');
        await store.invited(a.id);
        game.invited(a.id);
        return reply({ ok: true });
      }
      if (action === 'erase' || action === 'keep') {
        const a = current && (await reads.run(() => store.lookup(current)));
        const me = a ? undefined : await holding(current);
        if (me?.leaving && action === 'keep') {
          await store.keepAccount(current);
          return reply({ ok: true, account: own({ ...me, leaving: null }) });
        }
        if (me && action === 'erase') {
          if (me.leaving) return reply({ leaving: me.leaving });
          if (me.until) return reply(refusal(settling), 409);
          const proof = signIn.proof(loginKey, current);
          if (proof?.purpose !== 'erase' || !same(me, proof.who))
            return await send(current, 'erase', 'gate.signInDownErase');
          // Without a fighter and without the Tower there is nothing to wait for. Signing in again brings it all back.
          const at = await store.closeAccount(current);
          signIn.discard(loginKey);
          setLogin('');
          if (at) return reply({ leaving: at });
          setCookie('');
          return reply({ out: true });
        }
        if (!a) return reply(refusal('gate.sessionOver'), 401);
        if (action === 'keep') {
          await store.keep(a.id);
          return reply({ name: a.hero.name });
        }
        if (a.device && !a.leaving) {
          // An open game is not enough to delete a fighter with an account. Its owner goes through the provider once more.
          // Google may only ask which account it is, not for the password, and the thirty days are there for that too.
          const proof = signIn.proof(loginKey, current),
            owner = proof?.purpose === 'erase' ? await store.owner(proof.who) : undefined;
          if (owner?.id !== a.id) {
            await store.erase(a.id, true);
            return await send(current, 'erase', 'gate.signInDownErase');
          }
        }
        const at = await store.erase(a.id);
        signIn.discard(loginKey);
        setLogin('');
        game.revoke(a.id);
        return reply({ leaving: at });
      }
      if (action === 'revoke' && current && typeof device === 'string' && device) {
        const removed = await store.endDevice(current, device);
        if (!removed) return reply(refusal('gate.deviceGone'), 409);
        game.revoke(removed.id, removed.device);
        if (removed.current) setCookie('');
        return reply({ ok: true, out: removed.current });
      }
      if (action === 'issue' || action === 'cancel') {
        const data = current && (await store.recovery(current, action === 'issue'));
        return data ? reply(data) : reply(refusal('gate.sessionEnded'), 401);
      }
      if (action === 'logout' || action === 'continue') {
        const logout = action === 'logout';
        if (!logout && current && (await leaving(current))) return reply(refusal('gate.leaving'), 409);
        const data = current && (await store.session(current, logout));
        if (!data)
          return reply(
            refusal(logout ? 'gate.keepCodeFirst' : 'gate.sessionOver'),
            401,
          );
        if (logout) game.revoke(data.id, data.device);
        setCookie(logout ? '' : current);
        return reply({ name: logout ? null : data.name });
      }
      const here = current && (await reads.run(() => store.lookup(current))),
        me = await holding(current);
      // The answer to the first try can be lost. An account keeps its session, so the second one finds the fighter made.
      if (here && me && action === undefined && typeof name === 'string' && here.hero.name === name.trim())
        return reply({ name: here.hero.name, v: spokenTo(here.hero), leaving: here.leaving ?? undefined });
      if (here) return reply(refusal('gate.hasFighterHere'), 409);
      if (guesses.spent('')) return reply({}, 429);
      if (action === 'restore') {
        if (me) return reply(refusal('gate.signOutFirst'), 409);
        const value = typeof code === 'string' ? code.replace(/[\s-]/g, '').toLowerCase() : '';
        const data = /^[a-f0-9]{32}$/.test(value) && (await store.redeem(value, again));
        if (!data) return wrong('gate.guestCodeUsed');
        game.revoke(data.id);
        setCookie(data.token);
        return reply({ name: data.name, v: await tongue(data.token), leaving: data.leaving });
      }
      if (action !== undefined) return reply({}, 400);
      // For the arena an account takes the place of the invitation.
      const alone = arena === true;
      if (alone && !store.even()) return reply(refusal('gate.arenaInvites'), 409);
      if (alone && !me) return reply(refusal('gate.sessionOver'), 401);
      if (!alone && invited && invite !== invited) return wrong('gate.wrongInvite');
      if (!called) return reply(refusal('gate.badName'), 400);
      if (calling !== undefined && !store.callings.includes(calling)) return reply(refusal('refusals.classClosed'), 400);
      if (body !== undefined && !isBody(body)) return reply({}, 400);
      if (me) {
        if (alone && !newcomers.take(from)) return reply(refusal('gate.arenaCrowd'), 429);
        await store.enlist(current, called, calling, body, alone && !!invited);
        return reply({ name: called, v: await tongue(current) });
      }
      const token = await store.create(called, again, calling, body);
      setCookie(token);
      reply({ name: called, v: await tongue(token) });
    } catch (e) {
      if (e instanceof RuleError) return reply(refusal(e.said), 409);
      reply({}, e instanceof SyntaxError ? 400 : 503);
    }
  });
  http.on('upgrade', async (req, socket, head) => {
    socket.on('error', () => socket.destroy());
    try {
      const url = new URL(req.url ?? '/', origin),
        version = Number(url.searchParams.get('v'));
      if (
        ending() ||
        !game.ready ||
        req.headers.origin !== origin ||
        url.pathname !== '/world/live' ||
        !known(version) ||
        !cookie(req)
      )
        return socket.destroy();
      if (!visits.take(addressOf(req, header))) return socket.destroy();
      const a = await reads.run(() => store.lookup(cookie(req)));
      const number = browserOf(req);
      if (a && number && watched(a)) await reads.run(() => store.seen(a.id, number));
      if (ending() || !a || a.leaving || socket.destroyed) return socket.destroy();
      online.handleUpgrade(req, socket, head, (ws) => {
        ws.on('error', () => ws.terminate());
        // A page that would understand only half of it is told so at once, instead of trying again and again.
        if (version !== spokenTo(a.hero)) return game.outdated(ws);
        const { searchParams: asked } = url;
        game.join(ws, a, asked.has('take'), asked.get('resume') ?? '', asked.has('arena'));
      });
    } catch {
      socket.destroy();
    }
  });
  return { http, online };
}
