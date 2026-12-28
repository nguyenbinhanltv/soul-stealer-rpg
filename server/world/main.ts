import { createServer, type IncomingMessage } from 'node:http';
import { WebSocketServer } from 'ws';
import { VERSION } from '../../src/world/protocol';
import { accountName, summary } from './accounts';
import { SignIn } from './identity';
import { RuleError } from '../../src/world/rules';
import { WorldGame } from './game';
import { guestDays, WorldStore } from './store';
import { forkRegion, percentile, runRegion } from './host';
import { address as addressOf, Budget, Slots } from './limits';

if (process.argv[2] === '--region' && process.send) runRegion();
else await gateway();

async function gateway() {
  const {
    WORLD_DB,
    WORLD_ORIGIN,
    WORLD_HOST = '127.0.0.1',
    WORLD_PORT = '8092',
    WORLD_LIMIT = '20',
    WORLD_ARENA_LIMIT = '8',
    WORLD_INVITE,
  } = process.env;
  if (!WORLD_DB || !WORLD_ORIGIN) throw Error('Set WORLD_DB and WORLD_ORIGIN');
  if (!Number.isSafeInteger(Number(WORLD_LIMIT)) || Number(WORLD_LIMIT) < 1)
    throw Error('WORLD_LIMIT must be a positive integer');
  if (!Number.isSafeInteger(Number(WORLD_ARENA_LIMIT)) || Number(WORLD_ARENA_LIMIT) < 1)
    throw Error('WORLD_ARENA_LIMIT must be a positive integer');
  const origin = new URL(WORLD_ORIGIN).origin;
  if (!WORLD_INVITE && !['localhost', '127.0.0.1'].includes(new URL(origin).hostname))
    throw Error('An invitation is required outside localhost');
  let ending = false;
  const fail = (e: unknown) => {
    console.error('World unavailable', e instanceof Error ? e.message : 'database');
    if (!ending) process.exit(1);
    process.exitCode = 1;
  };
  const store = new WorldStore(WORLD_DB, fail, process.env.WORLD_FEATURES, process.env.WORLD_PREVIEW_IDS);
  await store.open();
  const rooms = store.flags.includes('arena') ? { limit: Number(WORLD_ARENA_LIMIT), start: forkRegion } : undefined;
  const game = new WorldGame(store, fail, Number(WORLD_LIMIT), forkRegion, process.env.WORLD_AREA_PREVIEW, rooms);
  await game.open();
  const signIn = new SignIn(origin);
  store.signIn = !!signIn.label;
  const online = new WebSocketServer({ noServer: true, maxPayload: 1024, perMessageDeflate: false });
  const cookie = (r: IncomingMessage) => r.headers.cookie?.match(/(?:^|; *)hk_world=([a-f0-9]{64})(?:;|$)/)?.[1] ?? '';
  const header = process.env.WORLD_ADDRESS_HEADER;
  // Changes, then everything that asks who a cookie belongs to. A journal left open asks again after every reward.
  const changes = new Budget(100),
    visits = new Budget(600),
    // Wrong invitations and codes count together, wherever they come from. Players who are already in are not held up.
    guesses = new Budget(100);
  const reads = new Slots(16);
  const leaving = async (token: string) => (await reads.run(() => store.lookup(token)))?.leaving ?? undefined;
  let lastCpu = process.cpuUsage(),
    lastTime = performance.now();
  const http = createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json');
    const reply = (value: unknown, status = 200) => {
      res.statusCode = status;
      res.end(JSON.stringify(value));
    };
    if (req.url === '/healthz') return reply({ ready: !ending, books: store.books.health() }, ending ? 503 : 200);
    const ready = !ending && game.ready;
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
        ...(rooms && { arena: { ...game.arena?.stats, limit: rooms.limit, limited: game.load.arena.limited } }),
        restarts: game.restarts,
        population: game.players.size,
        pending: store.pending,
        oldestMs: store.pending ? Math.max(0, Date.now() - store.oldest) : 0,
        accepting: game.ready,
        books: store.books.health(),
        rss: process.memoryUsage.rss() + ready.reduce((sum, r) => sum + (r.stats?.rss ?? 0), 0),
      });
    }
    if (!ready) return reply({ error: 'Đang lưu thế giới, xin chờ.' }, 503);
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
    const wrong = (error: string) => {
      guesses.take('');
      return reply({ error }, 403);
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
      const book = req.method === 'GET' && /^\/world\/journal(?:\?before=(\d{1,15}))?$/.exec(req.url ?? '');
      if (book) {
        const journal = cookie(req) && (await reads.run(() => store.journal(cookie(req), book[1] ? Number(book[1]) : undefined)));
        return journal ? reply({ ...journal, provider: signIn.label }) : reply({}, 401);
      }
      if (req.url !== '/world/session') return reply({}, 404);
      if (req.method === 'GET') {
        const a = cookie(req) && (await reads.run(() => store.lookup(cookie(req))));
        const proof = signIn.proof(loginKey, cookie(req));
        let pending, note;
        if (proof?.erase) {
          const target = await store.owner(proof.who);
          if (a && !a.leaving && target?.id === a.id) pending = { erase: true, current: summary(a.hero, a.place) };
          else {
            signIn.discard(loginKey);
            if (a && !a.leaving) note = 'Bạn vừa chọn tài khoản khác. Chưa xóa gì.';
          }
        } else if (proof) {
          const target = await store.owner(proof.who);
          if (proof.expected !== undefined && proof.expected !== (target?.id ?? null)) {
            signIn.discard(loginKey);
            return reply({ name: a ? a.hero.name : null, invite: !!WORLD_INVITE, v: VERSION, provider: signIn.label });
          }
          proof.expected = target?.id ?? null;
          pending = { target: target?.hero, current: a ? summary(a.hero, a.place) : undefined };
        }
        return reply({
          name: a ? a.hero.name : null,
          invite: !!WORLD_INVITE,
          callings: store.callings,
          arena: store.arena(a ? a.id : undefined) || undefined,
          v: VERSION,
          provider: signIn.label,
          pending,
          note,
          leaving: (a && a.leaving) || undefined,
          linked: a ? a.hero.linked : undefined,
        });
      }
      if (
        req.method !== 'POST' ||
        req.headers.origin !== origin ||
        !req.headers['content-type']?.startsWith('application/json')
      )
        return reply({}, 403);
      if (!changes.take(from)) return reply({}, 429);
      let raw = '';
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 512) return reply({}, 413);
      }
      const { name, invite, action, code, device, attempt, calling } = JSON.parse(raw) ?? {};
      const same = typeof attempt === 'string' && /^[a-f0-9-]{36}$/.test(attempt) ? attempt : undefined;
      const current = cookie(req);
      if (action === 'signin' || action === 'link') {
        if (!signIn.label) return reply({ error: 'Chưa cấu hình đăng nhập.' }, 503);
        const active = current && (await reads.run(() => store.lookup(current)));
        if (action === 'link' ? !active || active.device || active.leaving : !!active)
          return reply({ error: 'Phiên vừa thay đổi. Hãy tải lại.' }, 409);
        signIn.discard(loginKey);
        try {
          if (!active && current) setCookie('');
          const start = await signIn.begin(active ? current : '', from);
          setLogin(start.key);
          return reply({ url: start.url });
        } catch {
          return reply({ error: 'Tạm thời không đăng nhập được. Kiếm sĩ khách vẫn dùng được.' }, 503);
        }
      }
      if (action === 'discard') {
        signIn.discard(loginKey);
        setLogin('');
        return reply({ ok: true });
      }
      if (action === 'confirm') {
        const proof = signIn.proof(loginKey, current);
        if (!proof || proof.erase || proof.expected === undefined)
          return reply({ error: 'Xác nhận đã hết hạn. Đăng nhập lại.' }, 409);
        const creating = !proof.expected && !current;
        if (creating && guesses.spent('')) return reply({}, 429);
        if (creating && WORLD_INVITE && invite !== WORLD_INVITE) return wrong('Mã mời không đúng');
        if (creating && (typeof name !== 'string' || !/^([\p{L}\p{M}0-9 _-]){2,18}$/u.test(name.trim())))
          return reply({ error: 'Tên cần 2–18 chữ hoặc số' }, 400);
        if (creating && calling !== undefined && !store.callings.includes(calling)) return reply({ error: 'Lớp này chưa mở' }, 400);
        signIn.discard(loginKey);
        const data = await store.login(
          { who: proof.who, current, expected: proof.expected, label: accountName(req.headers['user-agent']) },
          creating ? name.trim() : undefined,
          calling,
        );
        if (data.prior) game.revoke(data.prior);
        setCookie(data.token);
        setLogin('');
        return reply({ ok: true, leaving: await leaving(data.token) });
      }
      if (action === 'erase' || action === 'keep') {
        const a = current && (await reads.run(() => store.lookup(current)));
        if (!a) return reply({ error: 'Phiên đã hết hạn. Hãy tải lại trang.' }, 401);
        if (action === 'keep') {
          await store.keep(a.id);
          return reply({ name: a.hero.name });
        }
        if (a.device && !a.leaving) {
          // An open game is not enough to delete a fighter with an account. Its owner goes through the provider once more.
          // Google may only ask which account it is, not for the password, and the thirty days are there for that too.
          const proof = signIn.proof(loginKey, current),
            owner = proof?.erase ? await store.owner(proof.who) : undefined;
          if (owner?.id !== a.id) {
            await store.erase(a.id, true);
            if (!signIn.label) return reply({ error: 'Tạm thời không đăng nhập được nên chưa xóa được.' }, 503);
            signIn.discard(loginKey);
            try {
              const start = await signIn.begin(current, from, true);
              setLogin(start.key);
              return reply({ url: start.url });
            } catch {
              return reply({ error: 'Tạm thời không đăng nhập được nên chưa xóa được.' }, 503);
            }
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
        if (!removed) return reply({ error: 'Thiết bị không còn phiên.' }, 409);
        game.revoke(removed.id, removed.device);
        if (removed.current) setCookie('');
        return reply({ ok: true, out: removed.current });
      }
      if (action === 'issue' || action === 'cancel') {
        const data = current && (await store.recovery(current, action === 'issue'));
        return data ? reply(data) : reply({ error: 'Phiên đã hết hạn' }, 401);
      }
      if (action === 'logout' || action === 'continue') {
        const logout = action === 'logout';
        if (!logout && current && (await leaving(current))) return reply({ error: 'Kiếm sĩ đang chờ xóa.' }, 409);
        const data = current && (await store.session(current, logout));
        if (!data)
          return reply(
            { error: logout ? 'Hãy lưu mã khôi phục trước khi đăng xuất.' : 'Phiên đã hết hạn. Hãy tải lại trang.' },
            401,
          );
        if (logout) game.revoke(data.id, data.device);
        setCookie(logout ? '' : current);
        return reply({ name: logout ? null : data.name });
      }
      if (current && (await reads.run(() => store.lookup(current)))) return reply({ error: 'Đã có nhân vật trên thiết bị này.' }, 409);
      if (guesses.spent('')) return reply({}, 429);
      if (action === 'restore') {
        const value = typeof code === 'string' ? code.replace(/[\s-]/g, '').toLowerCase() : '';
        const data = /^[a-f0-9]{32}$/.test(value) && (await store.redeem(value, same));
        if (!data) return wrong('Mã đã dùng, hết hạn hoặc không đúng.');
        game.revoke(data.id);
        setCookie(data.token);
        return reply({ name: data.name, leaving: await leaving(data.token) });
      }
      if (action !== undefined) return reply({}, 400);
      if (WORLD_INVITE && invite !== WORLD_INVITE) return wrong('Mã mời không đúng');
      if (typeof name !== 'string' || !/^([\p{L}\p{M}0-9 _-]){2,18}$/u.test(name.trim()))
        return reply({ error: 'Tên cần 2–18 chữ hoặc số' }, 400);
      if (calling !== undefined && !store.callings.includes(calling)) return reply({ error: 'Lớp này chưa mở' }, 400);
      const token = await store.create(name.trim(), same, calling);
      setCookie(token);
      reply({ name: name.trim() });
    } catch (e) {
      if (e instanceof RuleError) return reply({ error: e.message }, 409);
      reply({}, e instanceof SyntaxError ? 400 : 503);
    }
  });
  http.on('upgrade', async (req, socket, head) => {
    socket.on('error', () => socket.destroy());
    try {
      const url = new URL(req.url ?? '/', origin);
      if (
        ending ||
        !game.ready ||
        req.headers.origin !== origin ||
        url.pathname !== '/world/live' ||
        url.searchParams.get('v') !== String(VERSION) ||
        !cookie(req)
      )
        return socket.destroy();
      if (!visits.take(addressOf(req, header))) return socket.destroy();
      const a = await reads.run(() => store.lookup(cookie(req)));
      if (ending || !a || a.leaving || socket.destroyed) return socket.destroy();
      online.handleUpgrade(req, socket, head, (ws) => {
        ws.on('error', () => ws.terminate());
        const { searchParams: asked } = url;
        game.join(ws, a, asked.has('take'), asked.get('resume') ?? '', asked.has('arena'));
      });
    } catch {
      socket.destroy();
    }
  });
  const clock = setInterval(() => game.tick(), 100);
  http.listen(Number(WORLD_PORT), WORLD_HOST, () => {
    const address = http.address();
    if (address && typeof address !== 'string') console.log('Hồn Kiếm · World ready on ' + WORLD_HOST + ':' + address.port);
  });
  async function drain() {
    if (ending) return;
    ending = true;
    clearInterval(clock);
    http.close();
    // Half-open peers may never finish the close handshake. Bound only the network drain,
    // leaving the region checkpoints and database queue free to finish.
    setTimeout(() => {
      for (const ws of online.clients) ws.terminate();
      http.closeAllConnections();
    }, 2000).unref();
    try {
      await game.stop();
      online.close();
    } catch (e) {
      console.error(e);
      process.exitCode = 1;
    }
  }
  process.on('SIGTERM', drain);
  process.on('SIGINT', drain);
}
