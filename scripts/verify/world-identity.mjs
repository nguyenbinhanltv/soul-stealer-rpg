/** Local-only OIDC fixture. Generated signing keys live for this process. No external identities. */
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { SignJWT, generateKeyPair, exportJWK } from 'jose';
import { calculatePKCECodeChallenge } from 'openid-client';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { places } from '../../src/world/shore.ts';
const { publicKey, privateKey } = await generateKeyPair('RS256');
const jwk = { ...(await exportJWK(publicKey)), alg: 'RS256', kid: 'fixture', use: 'sig' };
const codes = new Map();
let sub = 'river',
  replayNonce = false,
  // 'all' closes every connection at once. 'token' fails only after the browser has come back with a code.
  down = '';
const provider = createServer(async (req, res) => {
  const url = new URL(req.url, issuer),
    query = url.searchParams;
  if (down === 'all') return req.socket.destroy();
  if (down === 'token' && url.pathname === '/token') {
    res.statusCode = 500;
    return res.end();
  }
  res.setHeader('Content-Type', 'application/json');
  const send = (data) => res.end(JSON.stringify(data));
  if (url.pathname === '/.well-known/openid-configuration')
    return send({
      issuer,
      authorization_endpoint: issuer + '/authorize',
      token_endpoint: issuer + '/token',
      jwks_uri: issuer + '/keys',
      code_challenge_methods_supported: ['S256'],
      id_token_signing_alg_values_supported: ['RS256'],
      response_types_supported: ['code'],
      subject_types_supported: ['public'],
    });
  if (url.pathname === '/keys') return send({ keys: [jwk] });
  if (url.pathname === '/authorize') {
    assert.equal(query.get('code_challenge_method'), 'S256');
    assert(query.get('nonce'));
    assert(query.get('state'));
    const code = randomUUID(),
      dest = new URL(query.get('redirect_uri'));
    codes.set(code, { params: query, sub });
    dest.searchParams.set('state', query.get('state'));
    dest.searchParams.set('code', code);
    res.writeHead(303, { Location: dest.href });
    res.end();
    return;
  }
  if (url.pathname === '/token') {
    let body = '';
    for await (const piece of req) body += piece;
    const form = new URLSearchParams(body),
      key = form.get('code'),
      entry = codes.get(key);
    if (!entry) {
      res.statusCode = 400;
      return send({ error: 'invalid_grant' });
    }
    codes.delete(key);
    assert.equal(await calculatePKCECodeChallenge(form.get('code_verifier')), entry.params.get('code_challenge'));
    const id = await new SignJWT({ nonce: replayNonce ? 'expired' : entry.params.get('nonce') })
      .setProtectedHeader({ alg: 'RS256', kid: 'fixture' })
      .setSubject(entry.sub)
      .setIssuer(issuer)
      .setAudience('world-test')
      .setIssuedAt()
      .setExpirationTime('3m')
      .sign(privateKey);
    return send({ token_type: 'Bearer', access_token: randomUUID(), id_token: id, expires_in: 180 });
  }
  res.writeHead(404);
  res.end();
});
provider.listen(0, '127.0.0.1');
await once(provider, 'listening');
const issuer = 'http://127.0.0.1:' + provider.address().port;
let f, p;
try {
  const invite = randomUUID();
  f = await launch({
    features: 'all',
    invite,
    provider: {
      WORLD_OIDC_ISSUER: issuer,
      WORLD_OIDC_CLIENT_ID: 'world-test',
      WORLD_OIDC_SECRET: randomUUID(),
      WORLD_OIDC_LABEL: 'Làng Trúc',
      WORLD_OIDC_LOOPBACK_TEST: '1',
    },
  });
  const { server: s, db } = f;
  const get = async (cookie, endpoint = '/world/session') =>
    fetch(s.api + endpoint, { headers: { cookie } }).then((r) => r.json());
  async function login(guest = '', replay = false) {
    const start = await s.session({ action: guest ? 'link' : 'signin' }, guest);
    assert.equal(start.status, 200);
    const { headers } = await fetch(start.body.url, { redirect: 'manual' });
    const next = new URL(headers.get('location'));
    const callback = () =>
      fetch(s.api + next.pathname + next.search, { redirect: 'manual', headers: { cookie: start.cookie } });
    const a = await callback();
    assert.equal(a.headers.get('location'), replayNonce || down ? '/?world&login=retry' : '/?world');
    if (replay) assert.equal((await callback()).headers.get('location'), '/?world&login=retry');
    const cookie = [guest, start.cookie].filter(Boolean).join('; ');
    const state = await get(cookie);
    return {
      key: start.cookie,
      pending: state.pending,
      confirm: (data = {}) => s.session({ action: 'confirm', ...data }, cookie),
      cancel: () => s.session({ action: 'discard' }, cookie),
    };
  }
  const left = await s.create('Thiều', places.forge),
    right = await s.create('Vân');
  const read = async ({ id }) => {
    const { rows } = await db.connection.query('SELECT hero,place FROM world_character WHERE id=$1', [id]);
    const { rows: receipts } = await db.connection.query(
      'SELECT * FROM world_receipt WHERE character_id=$1 ORDER BY source',
      [id],
    );
    return { ...rows[0], receipts };
  };
  // A guest with something of everything, and with receipts the game itself has written.
  const { hero: rich } = await read(left);
  Object.assign(rich, { xp: 20315, ash: 645, fragments: 2, seals: 3, misses: 5, remainder: 7, rootKnown: true });
  rich.mastery = { slash: 310, pierce: 45, crush: 120 };
  rich.owned = ['sun', 'mist', 'coal', 'pearl', 'link'];
  Object.assign(rich.presets[0], { weapon: 'sun', charm: 'coal' });
  Object.assign(rich.presets[1], { weapon: 'mist', charm: 'pearl', pair: ['pierce', 'slash'], root: 'pursuit' });
  Object.assign(rich.presets[2], { weapon: 'sun', charm: 'pearl', pair: ['crush', 'pierce'] });
  Object.assign(rich.bag, { pouch: [{ source: 'a', pattern: 3 }], waiting: [{ source: 'b', pattern: 8 }], petals: 4 });
  await db.connection.query('UPDATE world_character SET hero=$2 WHERE id=$1', [left.id, rich]);
  const guest = await s.connect(left);
  for (const [i, arg] of ['path:shop:buy:blank:5', 'path:shop:raise:sun:0', 'preset-1'].entries()) {
    guest.act(arg);
    await until(() => guest.receipts === i + 1, 'no receipt for ' + arg);
  }
  // Once the fighter is out of the world and the last checkpoint is written, only the link may touch these rows.
  const leave = async (bot) => {
    bot.send({ op: 'leave' });
    await until(async () => (await s.metrics()).population === 0, 'guest still in the world');
    await wait(500);
    return read(left);
  };
  const played = await leave(guest);
  assert.equal(played.receipts.length, 3);

  // The provider cannot be reached, then it fails between the return of the browser and the token.
  down = 'all';
  const refused = await s.session({ action: 'link' }, left.cookie);
  assert.equal(refused.status, 503);
  assert.match(refused.body.error, /Kiếm sĩ khách vẫn dùng được/);
  assert.equal(refused.cookie, undefined);
  assert.equal((await s.session({ action: 'signin' })).status, 503);
  down = 'token';
  assert.equal((await login(left.cookie)).pending, undefined);
  down = '';
  assert.equal((await get(left.cookie)).name, 'Thiều');
  const still = await s.connect(left);
  assert.deepEqual(still.hero, guest.hero);
  const before = await leave(still);
  assert.deepEqual([before.hero, before.receipts], [played.hero, played.receipts]);

  // Started in one browser and confirmed in another. Both are guests the account is still free for.
  const both = async () => [await read(left), await read(right)];
  const linked = async () => (await db.connection.query('SELECT count(*)::int AS n FROM world_identity')).rows[0].n;
  const guests = await both();
  const [here, there] = [await login(left.cookie), await login(right.cookie)];
  assert.deepEqual([here.pending.current.name, there.pending.current.name], ['Thiều', 'Vân']);
  for (const cookie of [left.cookie + '; ' + there.key, right.cookie + '; ' + here.key]) {
    assert.equal((await get(cookie)).pending, undefined);
    assert.equal((await s.session({ action: 'confirm' }, cookie)).status, 409);
  }
  assert.equal(await linked(), 0);
  assert.deepEqual(await both(), guests);
  // Cancelled before anything was linked. The old login cookie proves nothing any more.
  for (const start of [here, there]) {
    assert.equal((await start.cancel()).status, 200);
    assert.equal((await start.confirm()).status, 409);
  }
  assert.equal(await linked(), 0);
  assert.deepEqual(await both(), guests);
  assert.deepEqual([(await get(left.cookie)).name, (await get(right.cookie)).name], ['Thiều', 'Vân']);

  const old = await s.session({ action: 'issue' }, left.cookie);
  const [first, second] = await Promise.all([login(left.cookie, true), login(right.cookie)]);
  assert.equal(first.pending.current.xp, 20315);
  const one = await first.confirm();
  assert.equal(one.status, 200);
  assert.deepEqual(await read(left), { ...before, hero: { ...before.hero, linked: true } });
  assert.equal((await first.confirm()).status, 409);
  assert.equal((await second.confirm()).status, 409);
  assert.equal((await get(right.cookie)).name, 'Vân');
  assert.equal((await get(left.cookie)).name, null);
  assert.equal((await s.session({ action: 'restore', code: old.body.code })).status, 403);
  assert.equal((await get(one.cookie)).linked, true);
  assert.equal((await s.session({ action: 'issue' }, one.cookie)).status, 401);
  const linkConflict = await login(right.cookie);
  assert.equal(linkConflict.pending.target.xp, 20315);
  assert.equal((await linkConflict.confirm()).status, 409);
  // With a way back for the guest nothing but the cancellation stands between the two fighters.
  assert.equal((await s.session({ action: 'issue' }, right.cookie)).status, 200);
  const pair = await both(),
    dropped = await login(right.cookie);
  assert.deepEqual([dropped.pending.current.name, dropped.pending.target.name], ['Vân', 'Thiều']);
  assert.equal((await dropped.cancel()).status, 200);
  assert.match((await dropped.confirm()).body.error, /^Xác nhận đã hết hạn/);
  assert.deepEqual(await both(), pair);
  assert.deepEqual([(await get(right.cookie)).name, (await get(one.cookie)).name], ['Vân', 'Thiều']);
  const active = await s.connect(one);
  assert.deepEqual(active.hero, { ...guest.hero, linked: true });
  const back = await login();
  assert.equal(back.pending.target.name, 'Thiều');
  const two = await back.confirm();
  assert.equal(two.status, 200);
  const list = await get(two.cookie, '/world/journal');
  assert.equal(list.devices.length, 2);
  const oldId = list.devices.find((d) => !d.current).id;
  assert.equal((await s.session({ action: 'revoke', device: oldId }, right.cookie)).status, 409);
  assert.equal((await s.session({ action: 'revoke', device: oldId }, two.cookie)).status, 200);
  await until(() => active.ws.readyState === 3, 'old device still playing');
  assert.equal((await get(one.cookie)).name, null);
  assert.equal((await get(two.cookie)).name, 'Thiều');
  sub = 'brook';
  replayNonce = true;
  assert.equal((await login()).pending, undefined);
  replayNonce = false;
  const fresh = await login();
  assert.equal((await fresh.confirm({ name: 'Diệp' })).status, 403);
  assert.equal((await fresh.confirm({ name: 'Diệp', invite })).status, 200);
  const result = await db.connection.query('SELECT count(*)::int as n FROM world_character');
  assert.equal(result.rows[0].n, 3);
  // The reply with the cookie is lost. The same try is answered again, another one is not.
  const [mine, theirs] = [randomUUID(), randomUUID()];
  const { body: issued } = await s.session({ action: 'issue' }, right.cookie);
  const restore = (attempt) => s.session({ action: 'restore', code: issued.code, attempt });
  const lost = await restore(mine);
  assert.equal(lost.status, 200);
  assert.equal((await restore(theirs)).status, 403);
  assert.equal((await restore()).status, 403);
  const found = await restore(mine);
  assert.equal(found.status, 200);
  assert.equal((await get(lost.cookie)).name, null);
  assert.equal((await get(found.cookie)).name, 'Vân');
  const twice = [];
  for (const attempt of [mine, mine]) twice.push(await s.session({ name: 'Sen', invite, attempt }));
  assert.deepEqual(
    twice.map((r) => r.status),
    [200, 200],
  );
  assert.equal((await get(twice[0].cookie)).name, null);
  assert.equal((await get(twice[1].cookie)).name, 'Sen');
  const made = await db.connection.query(`SELECT count(*)::int AS n FROM world_character WHERE hero->>'name'='Sen'`);
  assert.equal(made.rows[0].n, 1);
  // A guest deletes the fighter with the session alone, is out of the world at once and can still come back.
  const guestHere = await s.connect({ cookie: found.cookie });
  const asked = await s.session({ action: 'erase' }, found.cookie);
  assert.equal(asked.status, 200);
  assert(Math.abs(asked.body.leaving - Date.now() - 30 * 86400000) < 60000);
  await until(() => guestHere.ws.readyState === 3, 'still in the world after asking to be erased');
  assert.equal((await get(found.cookie)).leaving, asked.body.leaving);
  assert.equal((await s.session({ action: 'continue' }, found.cookie)).status, 409);
  assert.equal((await s.session({ action: 'link' }, found.cookie)).status, 409);
  assert.equal((await s.session({ action: 'keep' }, found.cookie)).body.name, 'Vân');
  assert.equal((await get(found.cookie)).leaving, undefined);
  assert.equal((await s.connect({ cookie: found.cookie })).hero.name, 'Vân');
  assert.equal((await s.session({ action: 'erase' })).status, 401);
  // A linked fighter needs its owner to sign in again. Another account, or a sign-in made for playing, proves nothing.
  const erase = async (who, cookie = two.cookie) => {
    const start = await s.session({ action: 'erase' }, cookie);
    assert.equal(start.status, 200);
    assert.equal(start.body.leaving, undefined);
    sub = who;
    const { headers } = await fetch(start.body.url, { redirect: 'manual' });
    const next = new URL(headers.get('location'));
    await fetch(s.api + next.pathname + next.search, { redirect: 'manual', headers: { cookie: start.cookie } });
    return cookie + '; ' + start.cookie;
  };
  const stranger = await erase('brook');
  const refusal = await get(stranger);
  assert.equal(refusal.pending, undefined);
  assert.match(refusal.note, /tài khoản khác/);
  assert((await s.session({ action: 'erase' }, stranger)).body.url);
  sub = 'river';
  const playing = await login();
  assert((await s.session({ action: 'erase' }, two.cookie + '; ' + playing.key)).body.url);
  assert.equal((await get(two.cookie)).leaving, undefined);
  const owner = await erase('river');
  assert.deepEqual([(await get(owner)).pending.erase, (await get(owner)).pending.current.name], [true, 'Thiều']);
  assert.equal((await s.session({ action: 'confirm' }, owner)).status, 409);
  const parting = await s.session({ action: 'erase' }, owner);
  assert.equal(parting.body.leaving, (await get(two.cookie)).leaving);
  // From another device the account leads to the same waiting fighter, and keeping it needs nothing more.
  const third = await (await login()).confirm();
  assert.equal(third.body.leaving, parting.body.leaving);
  assert.equal((await s.session({ action: 'keep' }, third.cookie)).status, 200);
  assert.equal((await get(two.cookie)).leaving, undefined);
  sub = 'brook';

  // On the way in: the button is pressed twice at once, the reply is lost, and it is pressed twice again.
  const again = async (fields, code = false) => {
    p = await f.play(null, { touch: true, width: 844, height: 390 });
    const { page } = p,
      tries = [];
    await page.route('**/world/session', async (route) => {
      if (route.request().method() !== 'POST') return route.continue();
      const sent = route.request().postDataJSON();
      tries.push(sent.attempt);
      if (tries.length > 1) return route.continue();
      // The server has done it, but nothing of its answer reaches the browser, not even the cookie.
      assert.equal((await s.session(sent)).status, 200);
      await route.abort();
    });
    if (code) await page.locator('.world-restore').tap();
    else {
      // A calling comes first, and the name is asked for on its page.
      await page.getByRole('button', { name: 'Chọn lớp' }).tap();
      await page.getByRole('button', { name: /^Kiếm tu/ }).tap();
      await page.getByRole('button', { name: 'Làm Kiếm tu' }).tap();
    }
    for (const [name, value] of Object.entries(fields)) await page.locator('input[name=' + name + ']').fill(value);
    const twice = () =>
      page.locator('form .button--primary').evaluate((e) => {
        e.click();
        e.click();
      });
    await twice();
    await page.getByText(/Không thể kết nối đến bến|Chưa nhận được trả lời/).waitFor();
    assert.equal(tries.length, 1, 'One press more sent it again');
    await twice();
    await page.locator('.rank__name').waitFor();
    await until(() => p.hero, 'not in the world');
    assert.equal(tries.length, 2);
    assert.match(tries[0], /^[0-9a-f-]{36}$/);
    assert.equal(tries[1], tries[0], 'The page asks for another fighter instead of the same one');
    const [cookie] = await p.context.cookies(f.origin + '/world');
    await p.context.close();
    return cookie.name + '=' + cookie.value;
  };
  const once = await again({ name: 'Lựu', invite });
  const { body: spare } = await s.session({ action: 'issue' }, once);
  assert.equal((await get(await again({ code: spare.code }, true))).name, 'Lựu');
  const pears = await db.connection.query(`SELECT count(*)::int AS n FROM world_character WHERE hero->>'name'='Lựu'`);
  assert.equal(pears.rows[0].n, 1);
  p = await f.play(null, { touch: true, width: 844, height: 390 });
  const page = p.page;
  page.setDefaultTimeout(7000);
  await page.getByRole('button', { name: 'Đăng nhập · Làng Trúc' }).tap();
  await page.getByRole('button', { name: 'Chọn nhân vật này' }).waitFor();
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    await wait(450);
    await p.shot('identity-confirm-' + width);
    const bad = await page
      .locator('form')
      .evaluate((form) => form.scrollWidth > form.clientWidth + 3 || form.getBoundingClientRect().bottom > innerHeight + 1);
    if (bad)
      console.log(
        await page
          .locator('form')
          .evaluate((f) => [
            f.clientWidth,
            f.scrollWidth,
            ...[...f.children].map((x) => [x.className, x.clientWidth, x.scrollWidth]),
          ]),
      );
    assert(!bad, 'cannot fit login at ' + width);
  }
  await page.getByRole('button', { name: 'Chọn nhân vật này' }).tap();
  await page.locator('.rank__name').waitFor();
  await page.locator('.rank__name').tap();
  await page.getByRole('button', { name: 'Khôi phục', exact: true }).tap();
  await page.getByRole('button', { name: 'Đăng xuất thiết bị', exact: true }).first().waitFor();
  await wait(650);
  await p.shot('identity-devices');
  assert.equal(p.hero.name, 'Diệp');
  const fits = async (name, target) => {
    // A phone that plays is in full screen, and that window cannot be given another size.
    await page.evaluate(() => document.fullscreenElement && document.exitFullscreen());
    await wait(300);
    for (const [width, height] of [
      [320, 568],
      [568, 320],
      [844, 390],
    ]) {
      await page.setViewportSize({ width, height });
      await wait(450);
      // Somebody who turns the phone scrolls back to the question. The question and both answers fit at once.
      await page.locator(target).evaluate((e) => e.scrollIntoView({ block: 'end' }));
      await p.shot(name + '-' + width);
      const out = await page.locator(target).evaluate((e) => {
        const r = e.getBoundingClientRect();
        return e.scrollWidth > e.clientWidth + 3 || r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1;
      });
      assert(!out, name + ' does not fit at ' + width);
    }
  };
  const pad = () => {
    window.pad = {
      connected: true,
      id: 'fixture',
      mapping: 'standard',
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    };
    Object.defineProperty(navigator, 'getGamepads', { value: () => [window.pad], configurable: true });
  };
  await page.addInitScript(pad);
  const start = async () => {
    await wait(700);
    for (const pressed of [true, false]) {
      await page.evaluate((pressed) => (window.pad.buttons[9] = { pressed, value: +pressed }), pressed);
      await wait(250);
    }
  };
  await page.getByRole('button', { name: 'Xóa nhân vật', exact: true }).tap();
  await page.getByRole('button', { name: 'Đăng nhập để xóa' }).waitFor();
  await fits('erase-ask', '.world-confirm');
  await page.getByRole('button', { name: 'Đăng nhập để xóa' }).tap();
  await page.getByRole('button', { name: 'Xóa Diệp' }).waitFor();
  await fits('erase-confirm', '.world-entry form');
  // A key pressed on the page deletes nobody, nor does the button of a gamepad that means going on everywhere else.
  await page.keyboard.press('Enter');
  await start();
  await wait(400);
  // The proof has run out by the time they decide. The owner signs in again and is asked again, nothing is lost silently.
  await page.context().clearCookies({ name: 'hk_login' });
  await Promise.all([page.waitForEvent('load'), page.getByRole('button', { name: 'Xóa Diệp' }).tap()]);
  await page.getByRole('button', { name: 'Xóa Diệp' }).waitFor();
  const { rows: waiting } = await db.connection.query('SELECT count(*)::int AS n FROM world_character WHERE erase_at IS NOT NULL');
  assert.equal(waiting[0].n, 0);
  await page.getByRole('button', { name: 'Xóa Diệp' }).tap();
  await page.getByRole('button', { name: 'Giữ lại Diệp' }).waitFor();
  await page.getByText(/^Diệp sẽ bị xóa ngày \d+\/\d+\/\d{4}\.$/).waitFor();
  await fits('erase-waiting', '.world-entry form');
  await page.reload();
  await page.getByRole('button', { name: 'Giữ lại Diệp' }).waitFor();
  await start();
  await page.getByRole('button', { name: 'Tiếp tục' }).waitFor();
  await page.getByText('Đã giữ lại Diệp.').waitFor();
  await page.getByRole('button', { name: 'Tiếp tục' }).tap();
  await page.locator('.rank__name').waitFor();
  // A guest without a code is told that changing over is for good.
  const { cookie: lone } = await s.session({ name: 'Mận', invite });
  assert.equal((await s.session({ action: 'erase' }, lone)).status, 200);
  await page.context().addCookies([
    { name: 'hk_world', value: lone.split('=')[1], domain: '127.0.0.1', path: '/world', httpOnly: true, sameSite: 'Strict' },
  ]);
  await page.reload();
  await page.getByRole('button', { name: 'Dùng nhân vật khác' }).tap();
  await page.getByText(/chỉ còn mã khôi phục/).waitFor();
  await fits('erase-parting', '.world-entry form');
  await page.getByRole('button', { name: 'Vẫn đổi' }).tap();
  await page.getByRole('button', { name: 'Chọn lớp' }).waitFor();
  assert.equal((await get(lone)).name, null);
  console.log(
    'Signed OIDC, code + PKCE, link race, replay, wrong nonce, provider down, whole guest kept, guest conflict, ' +
      'cancelled and changed browser, restore invalidation, lost replies, invite, devices, ' +
      'asking to be erased, keeping, wrong account and browser OK',
  );
} catch (e) {
  await p?.shot('identity-stopped').catch(() => {});
  throw e;
} finally {
  try {
    if (f) await f.stop();
  } finally {
    provider.closeAllConnections();
    provider.close();
  }
}
