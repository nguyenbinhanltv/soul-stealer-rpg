import { createServer, type IncomingMessage } from 'node:http';
import { WebSocketServer } from 'ws';
import { VERSION } from '../../src/world/protocol';
import { WorldGame } from './game';
import { WorldStore } from './store';
import { forkRegion, percentile, runRegion } from './host';

if (process.argv[2] === '--region' && process.send) runRegion();
else await gateway();

async function gateway() {
  const {
    WORLD_DB,
    WORLD_ORIGIN,
    WORLD_HOST = '127.0.0.1',
    WORLD_PORT = '8092',
    WORLD_LIMIT = '20',
    WORLD_INVITE,
  } = process.env;
  if (!WORLD_DB || !WORLD_ORIGIN) throw Error('Set WORLD_DB and WORLD_ORIGIN');
  if (!Number.isSafeInteger(Number(WORLD_LIMIT)) || Number(WORLD_LIMIT) < 1)
    throw Error('WORLD_LIMIT must be a positive integer');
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
  const game = new WorldGame(store, fail, Number(WORLD_LIMIT), forkRegion);
  await game.open();
  const online = new WebSocketServer({ noServer: true, maxPayload: 1024, perMessageDeflate: false });
  const cookie = (r: IncomingMessage) => r.headers.cookie?.match(/(?:^|; *)hk_world=([a-f0-9]{64})(?:;|$)/)?.[1] ?? '';
  let remaining = 100;
  let lastCpu = process.cpuUsage(),
    lastTime = performance.now();
  const http = createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json');
    const reply = (value: unknown, status = 200) => {
      res.statusCode = status;
      res.end(JSON.stringify(value));
    };
    if (req.url === '/healthz') return reply({ ready: !ending }, ending ? 503 : 200);
    const ready = !ending && game.ready;
    if (req.url === '/readyz') return reply({ ready }, ready ? 200 : 503);
    if (req.url === '/metrics') {
      const regions = Object.fromEntries(Object.entries(game.regions).map(([area, r]) => [area, r.stats]));
      const ready = Object.values(game.regions);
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
        restarts: game.restarts,
        population: game.players.size,
        pending: store.pending,
        oldestMs: store.pending ? Math.max(0, Date.now() - store.oldest) : 0,
        accepting: game.ready,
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
          (token ? 2592000 : 0) +
          '; Path=/world; HttpOnly; SameSite=Strict' +
          (origin.startsWith('https:') ? '; Secure' : ''),
      );
    try {
      if (req.method === 'GET' && req.url === '/world/journal') {
        const journal = cookie(req) && (await store.journal(cookie(req)));
        return journal ? reply(journal) : reply({}, 401);
      }
      if (req.url !== '/world/session') return reply({}, 404);
      if (req.method === 'GET') {
        const a = cookie(req) && (await store.lookup(cookie(req)));
        return reply({ name: a ? a.hero.name : null, invite: !!WORLD_INVITE, v: VERSION });
      }
      if (
        req.method !== 'POST' ||
        req.headers.origin !== origin ||
        !req.headers['content-type']?.startsWith('application/json')
      )
        return reply({}, 403);
      if (--remaining < 0) return reply({}, 429);
      let raw = '';
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 512) return reply({}, 413);
      }
      const { name, invite, action, code } = JSON.parse(raw) ?? {};
      const current = cookie(req);
      if (action === 'issue' || action === 'cancel') {
        const data = current && (await store.recovery(current, action === 'issue'));
        return data ? reply(data) : reply({ error: 'Phiên đã hết hạn' }, 401);
      }
      if (action === 'logout' || action === 'continue') {
        const logout = action === 'logout';
        const data = current && (await store.session(current, logout));
        if (!data)
          return reply(
            { error: logout ? 'Hãy lưu mã khôi phục trước khi đăng xuất.' : 'Phiên đã hết hạn. Hãy tải lại trang.' },
            401,
          );
        if (logout) game.revoke(data.id);
        setCookie(logout ? '' : current);
        return reply({ name: logout ? null : data.name });
      }
      if (current && (await store.lookup(current))) return reply({ error: 'Đã có nhân vật trên thiết bị này.' }, 409);
      if (action === 'restore') {
        const value = typeof code === 'string' ? code.replace(/[\s-]/g, '').toLowerCase() : '';
        const data = /^[a-f0-9]{32}$/.test(value) && (await store.redeem(value));
        if (!data) return reply({ error: 'Mã đã dùng, hết hạn hoặc không đúng.' }, 403);
        game.revoke(data.id);
        setCookie(data.token);
        return reply({ name: data.name });
      }
      if (action !== undefined) return reply({}, 400);
      if (WORLD_INVITE && invite !== WORLD_INVITE) return reply({ error: 'Mã mời không đúng' }, 403);
      if (typeof name !== 'string' || !/^([\p{L}\p{M}0-9 _-]){2,18}$/u.test(name.trim()))
        return reply({ error: 'Tên cần 2–18 chữ hoặc số' }, 400);
      const token = await store.create(name.trim());
      setCookie(token);
      reply({ name: name.trim() });
    } catch (e) {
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
      const a = await store.lookup(cookie(req));
      if (ending || !a || socket.destroyed) return socket.destroy();
      online.handleUpgrade(req, socket, head, (ws) => {
        ws.on('error', () => ws.terminate());
        game.join(ws, a, url.searchParams.has('take'), url.searchParams.get('resume') ?? '');
      });
    } catch {
      socket.destroy();
    }
  });
  const clock = setInterval(() => game.tick(), 100);
  const reset = setInterval(() => {
    remaining = 100;
  }, 60000);
  http.listen(Number(WORLD_PORT), WORLD_HOST, () => {
    const address = http.address();
    if (address && typeof address !== 'string') console.log('Hồn Kiếm · World ready on ' + WORLD_HOST + ':' + address.port);
  });
  async function drain() {
    if (ending) return;
    ending = true;
    clearInterval(clock);
    clearInterval(reset);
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
