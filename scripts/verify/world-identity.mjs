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
const { publicKey, privateKey } = await generateKeyPair('RS256');
const jwk = { ...(await exportJWK(publicKey)), alg: 'RS256', kid: 'fixture', use: 'sig' };
const codes = new Map();
let sub = 'river',
  replayNonce = false;
const provider = createServer(async (req, res) => {
  const url = new URL(req.url, issuer),
    query = url.searchParams;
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
    assert.equal(a.headers.get('location'), replayNonce ? '/?world&login=retry' : '/?world');
    if (replay) assert.equal((await callback()).headers.get('location'), '/?world&login=retry');
    const cookie = [guest, start.cookie].filter(Boolean).join('; ');
    const state = await get(cookie);
    return { pending: state.pending, confirm: (data = {}) => s.session({ action: 'confirm', ...data }, cookie) };
  }
  const left = await s.create('Thiều', { x: 7, z: 74 }),
    right = await s.create('Vân');
  const old = await s.session({ action: 'issue' }, left.cookie);
  await db.connection.query(`UPDATE world_character SET hero=hero||'{"xp":20315,"ash":620}'::jsonb WHERE id=$1`, [left.id]);
  const [first, second] = await Promise.all([login(left.cookie, true), login(right.cookie)]);
  assert.equal(first.pending.current.xp, 20315);
  const one = await first.confirm();
  assert.equal(one.status, 200);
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
  const active = await s.connect(one);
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
  p = await f.play(null, { touch: true, width: 844, height: 390 });
  const page = p.page;
  page.setDefaultTimeout(7000);
  await page.getByRole('button', { name: 'Đăng nhập · Làng Trúc' }).tap();
  await page.getByRole('button', { name: 'Chọn kiếm sĩ này' }).waitFor();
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
  await page.getByRole('button', { name: 'Chọn kiếm sĩ này' }).tap();
  await page.locator('.rank__name').waitFor();
  await page.locator('.rank__name').tap();
  await page.getByRole('button', { name: 'Khôi phục', exact: true }).tap();
  await page.getByRole('button', { name: 'Đăng xuất thiết bị', exact: true }).first().waitFor();
  await wait(650);
  await p.shot('identity-devices');
  assert.equal(p.hero.name, 'Diệp');
  console.log(
    'Signed OIDC, code + PKCE, link race, replay, wrong nonce, guest conflict, restore invalidation, invite, devices and browser OK',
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
