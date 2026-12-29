import { huntLimit } from '../../src/world/hunts';
import { SignIn } from './identity';
import { WorldGame } from './game';
import { WorldStore } from './store';
import { forkRegion, runRegion } from './host';
import { answer } from './http';
import { operate } from './handover';
import { Reader } from '../receipt';

const order = process.argv.slice(2);
if (order[0] === '--region' && process.send) runRegion();
else if (order[0] === '--account' || order[0] === '--hand-over')
  await operate(order).then(
    (said) => console.log(said.join('\n')),
    (e) => {
      console.error('error: ' + (e instanceof Error ? e.message : e));
      process.exitCode = 1;
    },
  );
else await gateway();

async function gateway() {
  const {
    WORLD_DB,
    WORLD_ORIGIN,
    WORLD_HOST = '127.0.0.1',
    WORLD_PORT = '8092',
    WORLD_LIMIT = '20',
    WORLD_ARENA_LIMIT = '8',
    WORLD_HUNT_LIMIT = String(huntLimit),
    WORLD_INVITE,
  } = process.env;
  if (!WORLD_DB || !WORLD_ORIGIN) throw Error('Set WORLD_DB and WORLD_ORIGIN');
  if (!Number.isSafeInteger(Number(WORLD_LIMIT)) || Number(WORLD_LIMIT) < 1)
    throw Error('WORLD_LIMIT must be a positive integer');
  if (!Number.isSafeInteger(Number(WORLD_ARENA_LIMIT)) || Number(WORLD_ARENA_LIMIT) < 1)
    throw Error('WORLD_ARENA_LIMIT must be a positive integer');
  if (!Number.isSafeInteger(Number(WORLD_HUNT_LIMIT)) || Number(WORLD_HUNT_LIMIT) < 1)
    throw Error('WORLD_HUNT_LIMIT must be a positive integer');
  const origin = new URL(WORLD_ORIGIN).origin;
  if (!WORLD_INVITE && !['localhost', '127.0.0.1'].includes(new URL(origin).hostname))
    throw Error('An invitation is required outside localhost');
  let ending = false;
  const fail = (e: unknown) => {
    console.error('World unavailable', e instanceof Error ? e.message : 'database');
    if (!ending) process.exit(1);
    process.exitCode = 1;
  };
  // A wrong key is no reason to close the world.
  let receipts = new Reader();
  try {
    receipts = new Reader(process.env.WORLD_RECEIPT_KEYS);
  } catch (e) {
    console.error('World receipts closed', e instanceof Error ? e.message : '');
  }
  const store = new WorldStore(WORLD_DB, fail, process.env.WORLD_FEATURES, process.env.WORLD_PREVIEW_IDS);
  await store.open();
  const rooms = store.flags.includes('arena') ? { limit: Number(WORLD_ARENA_LIMIT), start: forkRegion } : undefined;
  const hunts = store.flags.includes('hunts') ? Number(WORLD_HUNT_LIMIT) : undefined;
  const game = new WorldGame(store, fail, Number(WORLD_LIMIT), forkRegion, process.env.WORLD_AREA_PREVIEW, rooms, hunts);
  await game.open();
  const signIn = new SignIn(origin);
  store.signIn = !!signIn.label;
  const { http, online } = answer({
    store,
    game,
    signIn,
    origin,
    invite: WORLD_INVITE,
    header: process.env.WORLD_ADDRESS_HEADER,
    receipts,
    ending: () => ending,
  });
  const clock = setInterval(() => game.tick(), 100);
  http.listen(Number(WORLD_PORT), WORLD_HOST, () => {
    const address = http.address();
    if (address && typeof address !== 'string') console.log('Hồn Kiếm · World ready on ' + WORLD_HOST + ':' + address.port);
    if (store.tower) console.log('World receipts', receipts.names.join(' ') || 'none');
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
