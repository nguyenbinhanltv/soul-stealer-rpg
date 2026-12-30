/** Local black-box fixtures. Do not use WORLD_DB, workspace accounts or the normal game ports. */
import { execFileSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';
import { strict as assert } from 'node:assert';
import pg from 'pg';
import { WebSocket } from 'ws';
import { decodeFrame } from '../../src/world/wire.ts';

/** Every switch there is but these, for a check of what one of them replaces. */
export const allBut = (...out) => {
  const [, list] = /export const features = \[([^\]]+)\]/.exec(readFileSync('src/world/journey.ts', 'utf8'));
  return [...list.matchAll(/'(\w+)'/g)].map(([, name]) => name).filter((name) => !out.includes(name)).join(',');
};
/** HK_FEATURES runs any check with the switches of the public server instead of its own. */
const chosen = (options) => process.env.HK_FEATURES ?? options.features ?? '';
export const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
/** The commit that players run, from the manifest on branch `deploy`. The message of its tip names it only after a
 * deployment, not after a rollback. */
export function running(git) {
  const manifest = git('show', 'origin/deploy:soul-stealer-rpg.yaml'),
    commit = /\/soul-stealer-rpg:([0-9a-f]{40})$/m.exec(manifest)?.[1];
  assert(commit, 'Branch deploy names no image');
  return commit;
}
export async function until(check, message = 'fixture timeout', ms = 12000, interval = 50) {
  const end = Date.now() + ms;
  do {
    const value = await check();
    if (value) return value;
    await wait(interval);
  } while (Date.now() < end);
  throw Error(message);
}
/** Who started this process, and with what words. */
const started = (pid) =>
  (process.platform === 'win32'
    ? execFileSync(
        'powershell',
        ['-NoProfile', '-Command', `Get-CimInstance Win32_Process -Filter "ProcessId=${pid}" | ForEach-Object { "$($_.ParentProcessId) $($_.CommandLine)" }`],
        { encoding: 'utf8' },
      )
    : execFileSync('ps', ['-o', 'ppid=,command=', '-p', String(pid)], { encoding: 'utf8' })
  ).trim();
/** A database of its own on the server that HK_POSTGRES names, for machines without Docker. Only that database is dropped.
 * `model` is one of ours to begin as a copy of. */
async function borrowedDatabase(server, model) {
  const name = 'hk_' + randomBytes(8).toString('hex'),
    owner = new pg.Client({ connectionString: server });
  await owner.connect();
  await owner.query('CREATE DATABASE ' + name + (model ? ' TEMPLATE ' + model : ''));
  const url = new URL(server);
  url.pathname = '/' + name;
  // The container has no other clock either.
  const connection = new pg.Client({ connectionString: url.href, options: '-c TimeZone=UTC' });
  let error;
  for (const client of [owner, connection]) client.on('error', (e) => (error = e));
  async function dispose() {
    await connection.end().catch(() => {});
    await owner.query('DROP DATABASE ' + name + ' WITH (FORCE)');
    await owner.end();
  }
  try {
    await connection.connect();
  } catch (e) {
    await dispose();
    throw e;
  }
  return {
    url: url.href,
    connection,
    dispose,
    /** Exactly what is in it now. Nobody may be connected meanwhile, so this one takes no more questions. */
    async copy() {
      await connection.end();
      return borrowedDatabase(server, name);
    },
    get error() {
      return error;
    },
  };
}
export async function temporaryDatabase({ withServer = false } = {}) {
  if (process.env.HK_POSTGRES) {
    assert(!withServer, 'A server in a container needs Docker. Leave HK_POSTGRES out');
    return borrowedDatabase(process.env.HK_POSTGRES);
  }
  const secret = randomBytes(24).toString('hex');
  const container = docker(
    'run',
    '--rm',
    '-d',
    '--label',
    'hk.world.fixture=pg',
    '-p',
    '127.0.0.1::5432',
    '--cpus',
    '1',
    '--memory',
    '1g',
    ...(withServer ? ['-p', '127.0.0.1::8092'] : []),
    '-e',
    'POSTGRES_PASSWORD=' + secret,
    'postgres:18-alpine',
    '-c',
    'max_wal_size=128MB',
    '-c',
    'min_wal_size=32MB',
  );
  const url =
    'postgresql://postgres:' + secret + '@127.0.0.1:' + docker('port', container, '5432/tcp').split(':').at(-1) + '/postgres';
  const connection = new pg.Client({ connectionString: url });
  let error;
  connection.on('error', (e) => {
    error = e;
  });
  async function dispose() {
    await connection.end().catch(() => {});
    docker('stop', '-t', '1', container);
  }
  try {
    await until(
      () => {
        try {
          docker('exec', container, 'pg_isready', '-h', '127.0.0.1', '-U', 'postgres');
          return true;
        } catch {
          return false;
        }
      },
      'Postgres not ready',
      30000,
      350,
    );
    await connection.connect();
    return {
      container,
      url,
      connection,
      dispose,
      get error() {
        return error;
      },
    };
  } catch (e) {
    await dispose();
    throw e;
  }
}

/** Windows knows no SIGTERM, and a process that is killed saves nothing. There the end of its input stands for the signal,
 * so that a server stops here as it does on the machines it is made for. */
const deaf = process.platform === 'win32';
const listen = "process.stdin.on('end',()=>process.emit('SIGTERM')).resume().unref()";
async function runLocal(db, options, origin) {
  const ears = deaf ? ['--import', 'data:text/javascript,' + encodeURIComponent(listen)] : [];
  const child = spawn(process.execPath, [...ears, options.path ?? 'artifacts/world/main.mjs'], {
    env: {
      WORLD_HOST: '127.0.0.1',
      WORLD_DB: db.url,
      WORLD_ORIGIN: origin,
      WORLD_PORT: String(options.port ?? 0),
      WORLD_LIMIT: '30',
      WORLD_FEATURES: chosen(options),
      WORLD_AREA_PREVIEW: process.env.WORLD_AREA_PREVIEW ?? '',
      ...options.provider,
      WORLD_INVITE: options.invite ?? '',
    },
    stdio: [deaf ? 'pipe' : 'ignore', 'pipe', 'inherit'],
  });
  // It may be gone already when its input ends.
  child.stdin?.on('error', () => {});
  let output = '';
  child.stdout.on('data', (buf) => (output += buf));
  const exit = once(child, 'exit');
  async function stop() {
    if (child.exitCode === null && child.signalCode === null) deaf ? child.stdin.end() : child.kill('SIGTERM');
    const [code] = await exit;
    assert.equal(code, 0, 'Unclean server exit');
  }
  try {
    const api = await until(
      () => {
        assert.equal(child.exitCode, null, 'World stopped on startup');
        const port = output.match(/World ready on 127[.]0[.]0[.]1:([0-9]+)/)?.[1];
        return port && 'http://127.0.0.1:' + port;
      },
      'No server',
      20000,
    );
    return { api, child, stop };
  } catch (e) {
    // It ends with an error of its own then, which must not take the place of this one.
    await stop().catch(() => {});
    throw e;
  }
}

// The two containers share a loopback interface, with independent cgroups. Both published ports are local only.
async function runImage(db, options, origin) {
  const database = new URL(db.url);
  database.port = '5432';
  const port = docker('port', db.container, '8092/tcp').split(':').at(-1);
  assert(Number(port) > 0, 'Use temporaryDatabase({withServer:true})');
  const api = 'http://127.0.0.1:' + port;
  const id = execFileSync(
    'docker',
    [
      'run',
      '--detach',
      '--label',
      'hk.world.fixture=world',
      '--read-only',
      '--cpus',
      '1',
      '--memory',
      '512m',
      '--cap-drop',
      'ALL',
      '--security-opt',
      'no-new-privileges',
      '--network',
      'container:' + db.container,
      '-e',
      'WORLD_DB',
      '-e',
      'WORLD_ORIGIN',
      '-e',
      'WORLD_LIMIT=30',
      '-e',
      'WORLD_INVITE',
      options.image,
    ],
    {
      encoding: 'utf8',
      env: { ...process.env, WORLD_DB: database.href, WORLD_ORIGIN: origin, WORLD_INVITE: options.invite ?? '' },
    },
  ).trim();
  async function stop() {
    try {
      docker('stop', '-t', '15', id);
      const status = docker('inspect', '-f', '{{.State.ExitCode}}', id);
      if (status !== '0') console.error(docker('logs', '--tail', '12', id));
      assert.equal(status, '0', 'Container failed to drain');
    } finally {
      docker('rm', '-f', id);
    }
  }
  try {
    await until(
      async () =>
        fetch(api + '/healthz', { signal: AbortSignal.timeout(1000) })
          .then((r) => r.ok)
          .catch(() => false),
      'Image not ready',
      25000,
      200,
    );
    const bundle = docker('exec', id, 'sha256sum', 'world.mjs').slice(0, 16);
    return { api, stop, bundle };
  } catch (e) {
    await stop();
    throw e;
  }
}

export async function serve(db, options = {}) {
  const origin = options.origin ?? 'http://127.0.0.1:5191';
  const { api, child, stop, bundle } = await (options.image ? runImage : runLocal)(db, options, origin);
  try {
    const metrics = () => fetch(api + '/metrics', { signal: AbortSignal.timeout(6000) }).then((r) => r.json());
    // A crowd comes from many addresses. The server believes the header only if WORLD_ADDRESS_HEADER names it.
    const session = async (data, cookie, from) => {
      const r = await fetch(api + '/world/session', {
        method: data ? 'POST' : 'GET',
        headers: { origin, 'Content-Type': 'application/json', ...(cookie ? { cookie } : {}), ...(from && { 'x-from': from }) },
        body: data ? JSON.stringify(data) : undefined,
      });
      return { status: r.status, body: await r.json(), cookie: r.headers.get('set-cookie')?.split(';')[0] };
    };
    const create = async (name, place = {}, quests = [], from) => {
      const r = await session({ name, invite: options.invite }, undefined, from);
      assert.equal(r.status, 200);
      const { rows } = await db.connection.query(
        `UPDATE world_character SET place=place || $1::jsonb,hero=hero || $2::jsonb WHERE hero->>'name'=$3 RETURNING id`,
        [place, { quests }, name],
      );
      assert.equal(rows.length, 1);
      return { cookie: r.cookie, id: rows[0].id, name, from };
    };
    const connect = async ({ cookie, from }, receive = () => {}, { arena = false } = {}) => {
      const {
        body: { v },
      } = await session(null, cookie, from);
      const ws = new WebSocket(api.replace(/^http/, 'ws') + '/world/live?v=' + v + (arena ? '&arena=1' : ''), {
        origin,
        headers: { cookie, ...(from && { 'x-from': from }) },
      });
      let seq = 0;
      const bot = { ws, epochs: 0, frames: 0, up: 0, down: 0, receipts: 0 };
      ws.on('error', (e) => {
        bot.error = e;
      });
      /** Its number, up to which the server says in every frame that it has read. */
      bot.send = (data) => {
        if (!bot.epoch || ws.readyState !== WebSocket.OPEN) return;
        const s = JSON.stringify({ epoch: bot.epoch, seq: ++seq, ...data });
        bot.up += Buffer.byteLength(s) + (Buffer.byteLength(s) < 126 ? 6 : 8);
        ws.send(s);
        return seq;
      };
      bot.act = (arg, id = 'a-' + (seq + 1)) => bot.send({ op: 'action', arg, id, version: bot.hero.version });
      ws.on('message', (raw, binary) => {
        const m = binary ? decodeFrame(raw) : JSON.parse(raw);
        bot.down += raw.length + (raw.length < 126 ? 2 : 4);
        if (m.op === 'welcome') {
          bot.me = m.me;
          bot.epoch = m.epoch;
          bot.epochs++;
          bot.hero = m.hero;
          seq = 0;
          delete bot.frame;
        }
        if (m.op === 'frame') {
          bot.frame = m;
          bot.frames++;
        }
        if (m.op === 'hero') {
          bot.hero = m.hero;
          bot.receipts++;
        }
        if (m.op === 'notice') bot.message = m.message;
        if (m.op === 'team') bot.team = m;
        if (m.op === 'ping') bot.send({ op: 'pong', nonce: m.nonce });
        receive(bot, m);
      });
      await once(ws, 'open');
      await until(() => bot.frame, 'No frame for user');
      return bot;
    };
    async function crash(area) {
      assert(child, 'Only test host process interruption with local regions');
      const { regions } = await metrics();
      const pid = regions[area]?.pid;
      assert(Number.isSafeInteger(pid));
      // Only interrupt the exact simulation we spawned for this test.
      const details = started(pid);
      assert.equal(Number(details.split(/\s+/)[0]), child.pid);
      assert(details.endsWith('--region ' + area));
      process.kill(pid, 'SIGKILL');
      return pid;
    }
    return { api, origin, child, metrics, session, create, connect, crash, stop, bundle };
  } catch (e) {
    await stop();
    throw e;
  }
}
