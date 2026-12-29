/** Local-only OIDC fixture. Generated signing keys live for this process. No external identities. */
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { SignJWT, generateKeyPair, exportJWK } from 'jose';
import { calculatePKCECodeChallenge } from 'openid-client';

export async function startProvider() {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const jwk = { ...(await exportJWK(publicKey)), alg: 'RS256', kid: 'fixture', use: 'sig' };
  const codes = new Map();
  const state = {
    /** Whoever sits at the browser. */
    sub: 'river',
    replayNonce: false,
    // 'all' closes every connection at once. 'token' fails only after the browser has come back with a code.
    down: '',
  };
  let issuer;
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, issuer),
      query = url.searchParams;
    if (state.down === 'all') return req.socket.destroy();
    if (state.down === 'token' && url.pathname === '/token') {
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
      codes.set(code, { params: query, sub: state.sub });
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
      const id = await new SignJWT({ nonce: state.replayNonce ? 'expired' : entry.params.get('nonce') })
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
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  issuer = 'http://127.0.0.1:' + server.address().port;
  return Object.assign(state, {
    /** What the world has to be started with to accept it. */
    settings: {
      WORLD_OIDC_ISSUER: issuer,
      WORLD_OIDC_CLIENT_ID: 'world-test',
      WORLD_OIDC_SECRET: randomUUID(),
      WORLD_OIDC_LABEL: 'Làng Trúc',
      WORLD_OIDC_LOOPBACK_TEST: '1',
    },
    close() {
      server.closeAllConnections();
      server.close();
    },
  });
}
