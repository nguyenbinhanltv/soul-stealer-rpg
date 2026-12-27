import * as oidc from 'openid-client';
import { digest, secret, type Identity } from './accounts';
import { requireRule } from '../../src/world/rules';

type Start = { until: number; from: string; session: string; nonce: string; state: string; verifier: string };
type Proof = { until: number; session: string; who: Identity; expected?: string | null };
const lifetime = 10 * 60 * 1000;
const local = (u: URL) => u.protocol === 'http:' && u.hostname === '127.0.0.1';
/** Only an opaque Lax cookie crosses the authorization redirect. Playing cookies stay Strict.
 * Both maps are short-lived, single-use, local to the gateway owning the world. */
export class SignIn {
  readonly label?: string;
  private pending = new Map<string, Start>();
  private approved = new Map<string, Proof>();
  private config?: Promise<oidc.Configuration>;
  private issuer?: URL;
  private test = false;
  private callback: string;
  constructor(
    origin: string,
    private env = process.env,
  ) {
    this.callback = origin + '/world/identity/return';
    const { WORLD_OIDC_ISSUER: issuer, WORLD_OIDC_CLIENT_ID: id, WORLD_OIDC_SECRET: secret } = env;
    if (!issuer || !id || !secret) return;
    const url = new URL(issuer);
    this.test = local(url) && local(new URL(origin)) && env.WORLD_OIDC_LOOPBACK_TEST === '1';
    if (!this.test && (url.protocol !== 'https:' || new URL(origin).protocol !== 'https:')) return;
    if (url.username || url.password || url.hash || url.search) return;
    this.issuer = url;
    this.label = env.WORLD_OIDC_LABEL?.slice(0, 32) || url.hostname;
  }
  private client() {
    requireRule(this.issuer, 'Chưa mở đăng nhập');
    return (this.config ??= oidc
      .discovery(this.issuer, this.env.WORLD_OIDC_CLIENT_ID!, this.env.WORLD_OIDC_SECRET!, undefined, {
        timeout: 6,
        execute: [oidc.enableNonRepudiationChecks, ...(this.test ? [oidc.allowInsecureRequests] : [])],
      })
      .catch((e) => {
        this.config = undefined;
        throw e;
      }));
  }
  private prune() {
    for (const table of [this.pending, this.approved])
      for (const [k, v] of table) if (v.until <= Date.now()) table.delete(k);
  }
  async begin(cookie: string, from = '') {
    this.prune();
    const mine = [...this.pending.values()].filter((s) => s.from === from).length;
    requireRule(mine < 40, 'Quá nhiều yêu cầu đăng nhập');
    requireRule(this.pending.size + this.approved.size < 500, 'Quá nhiều yêu cầu đăng nhập');
    const cfg = await this.client();
    const verifier = oidc.randomPKCECodeVerifier(),
      nonce = oidc.randomNonce(),
      state = oidc.randomState();
    const url = oidc.buildAuthorizationUrl(cfg, {
      redirect_uri: this.callback,
      response_type: 'code',
      scope: 'openid',
      state,
      nonce,
      code_challenge_method: 'S256',
      code_challenge: await oidc.calculatePKCECodeChallenge(verifier),
      prompt: 'login',
    });
    requireRule(url.protocol === 'https:' || (this.test && local(url)), 'Địa chỉ đăng nhập chưa sẵn sàng');
    const key = secret();
    this.pending.set(digest(key), { until: Date.now() + lifetime, from, session: digest(cookie), state, nonce, verifier });
    return { key, url: url.href };
  }
  async complete(cookie: string, url: URL) {
    this.prune();
    const key = digest(cookie),
      start = this.pending.get(key);
    requireRule(
      start && url.origin + url.pathname === this.callback && url.searchParams.get('state') === start.state,
      'Phiên đăng nhập không còn hiệu lực',
    );
    this.pending.delete(key);
    const tokens = await oidc.authorizationCodeGrant(await this.client(), url, {
      expectedState: start.state,
      expectedNonce: start.nonce,
      pkceCodeVerifier: start.verifier,
      idTokenExpected: true,
    });
    const claims = tokens.claims();
    requireRule(
      claims?.sub && claims.iss && claims.sub.length <= 255 && start.until > Date.now(),
      'Không tìm thấy danh tính',
    );
    this.approved.set(key, { until: start.until, session: start.session, who: { issuer: claims.iss, subject: claims.sub } });
  }
  proof(key: string, session: string) {
    this.prune();
    const result = this.approved.get(digest(key));
    return result?.session === digest(session) ? result : undefined;
  }
  discard(key: string) {
    this.pending.delete(digest(key));
    this.approved.delete(digest(key));
  }
}
