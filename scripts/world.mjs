/** Local only. Never opens a database port on a public interface. */
import { randomBytes } from 'node:crypto';
import { execFileSync, spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';
import { createServer } from 'vite';
import './world-build.mjs';

const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const preview = process.argv.includes('--realms');
if (preview) {
  // Keep the preview's cookies, store and board separate from the existing local game.
  for (const key of Object.keys(process.env)) if (key.startsWith('WORLD_')) delete process.env[key];
  Object.assign(process.env, {
    WORLD_HOST: '127.0.0.1',
    WORLD_PORT: '8093',
    WORLD_LIMIT: '4',
    WORLD_FEATURES: 'all',
    BOARD_FILE: ':memory:',
  });
}
const local = preview ? '.data/world-realms.json' : '.data/world-local.json';
let db = process.env.WORLD_DB;
if (!db) {
  mkdirSync('.data', { recursive: true });
  if (!existsSync(local)) {
    const secret = randomBytes(24).toString('hex');
    const container = docker(
      'run',
      '--detach',
      '--name',
      'hk-world-' + randomBytes(5).toString('hex'),
      '-p',
      '127.0.0.1::5432',
      '-e',
      'POSTGRES_PASSWORD=' + secret,
      '-e',
      'POSTGRES_DB=honkiem',
      'postgres:18-alpine',
    );
    writeFileSync(local, JSON.stringify({ container, secret }), { mode: 0o600 });
  }
  const { container, secret } = JSON.parse(readFileSync(local));
  if (docker('inspect', '-f', '{{.State.Running}}', container) !== 'true') docker('start', container);
  const port = docker('port', container, '5432/tcp').split(':').at(-1);
  db = 'postgresql://postgres:' + secret + '@127.0.0.1:' + port + '/honkiem';
  for (let i = 0; i < 60; i++) {
    try {
      docker('exec', container, 'pg_isready', '-h', '127.0.0.1', '-U', 'postgres');
      break;
    } catch {
      await wait(300);
    }
  }
}
const port = preview ? 5189 : Number(process.env.WORLD_WEB_PORT || 5188);
const host = preview ? 'localhost' : '127.0.0.1';
const origin = 'http://' + host + ':' + port;
process.env.VITE_WORLD = '1';
process.env.WORLD_URL = 'http://127.0.0.1:' + (process.env.WORLD_PORT || 8092);
const backend = spawn(process.execPath, ['artifacts/world/main.mjs'], {
  env: {
    ...process.env,
    WORLD_DB: db,
    WORLD_ORIGIN: origin,
    WORLD_FEATURES: process.env.WORLD_FEATURES ?? (process.env.WORLD_DB ? '' : 'all'),
  },
  stdio: 'inherit',
});
const vite = await createServer({
  server: {
    host,
    port,
    strictPort: true,
    ...(preview || process.env.WORLD_TEST_DB ? { hmr: false, watch: null } : {}),
  },
});
let closing = false;
const stop = async () => {
  if (closing) return;
  closing = true;
  backend.kill();
  await vite.close();
};
backend.on('exit', (code) => {
  process.exitCode = code ?? 0;
  void stop();
});
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
// Vite exits on SIGTERM even while the gateway is still saving. A verifier can close its
// IPC channel instead and wait for this process to finish naturally with the gateway's status.
if (process.connected) {
  process.once('disconnect', stop);
  process.channel.unref();
}
try {
  await vite.listen();
  console.log(origin + '/?world');
} catch (error) {
  await stop();
  throw error;
}
