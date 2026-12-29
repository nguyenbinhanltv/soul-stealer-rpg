/** A client that never acknowledges closure cannot block the final save or the replacement server. */
import { strict as assert } from 'node:assert';
import { randomBytes } from 'node:crypto';
import { serve, temporaryDatabase, until } from './world-fixture.mjs';
import { unpack } from '../../src/world/protocol.ts';
import { distance, origin } from '../../src/world/shore.ts';

const image = process.env.HK_WORLD_IMAGE;
// Windows ends the server at once, without the last save that is asked for here.
assert(image || process.platform !== 'win32', 'Needs the stop signal of Linux or macOS');
const options = { image, invite: randomBytes(16).toString('hex') };
const db = await temporaryDatabase({ withServer: !!image });
const sockets = [];
let server;
function read(b, m) {
  if (m.op !== 'frame') return;
  const i = m.actors.findIndex((a) => a[0] === b.me);
  if (i !== -1) {
    b.slot = m.slots[i];
    b.pos = unpack(m.actors[i]);
  }
  for (const [slot, x, z] of m.motion) if (b.slot === slot) b.pos = { x: x / 100, z: z / 100 };
}
async function drain() {
  const previous = server;
  server = undefined;
  await previous?.stop();
}
try {
  server = await serve(db, options);
  assert.equal((await server.session({ name: 'Chưa mời' })).status, 403);
  const account = await server.create('Hải Đăng');
  const hero = await server.connect(account, read);
  sockets.push(hero);
  for (let i = 1; i < 20; i++) sockets.push(await server.connect(await server.create('Khách ' + i)));
  await until(() => {
    hero.send({ op: 'input', data: { x: 1, z: 0, keys: 0 } });
    return distance(hero.pos, origin) > 3;
  });
  // One answer more could be the answer to a step before it.
  const stop = hero.send({ op: 'input', data: { x: 0, z: 0, keys: 0 } });
  await until(() => hero.frame.ack >= stop, 'No final stop input');
  const pos = { ...hero.pos };
  const before = performance.now();
  for (const b of sockets) b.ws.pause();
  await drain();
  const elapsed = performance.now() - before;
  for (const b of sockets) b.ws.terminate();
  assert(elapsed < 10000, 'Stalled close handshake exceeded the grace period');
  const {
    rows: [saved],
  } = await db.connection.query('SELECT place FROM world_character WHERE id=$1', [account.id]);
  assert(distance(pos, saved.place) < 0.02);
  server = await serve(db, options);
  const restored = await server.connect(account, read);
  sockets.push(restored);
  assert(distance(restored.pos, pos) < 0.02);
  assert.deepEqual(restored.hero, hero.hero);
  console.log(
    'Drained 20 paused clients in',
    Math.round(elapsed),
    'ms. Restored',
    restored.pos.x,
    restored.pos.z,
    'and same character.',
  );
} finally {
  for (const b of sockets) b.ws.terminate();
  try {
    await drain();
  } finally {
    await db.dispose();
  }
}
