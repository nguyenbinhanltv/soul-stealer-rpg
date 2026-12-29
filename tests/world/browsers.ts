import type { AddressInfo } from 'node:net';
import { once } from 'node:events';
import { answer } from '../../server/world/http';
import { WorldGame } from '../../server/world/game';
import { SignIn } from '../../server/world/identity';
import { Region } from '../../server/world/region';
import type { WorldStore } from '../../server/world/store';
import type { Reader } from '../../server/receipt';

type Provider = { sub: string; down: string; settings: Record<string, string>; close(): void };
export type Answer = { status: number } & Record<string, any>;
const origin = 'http://127.0.0.1:5191';

/** The real gateway over HTTP with a sign-in provider of its own. Its regions stand still. */
type Town = { invite?: string; signIn?: boolean; receipts?: Reader };
export async function town(store: WorldStore, { invite, signIn = true, receipts }: Town = {}) {
  const { startProvider } = await import(
    /* @vite-ignore */ new URL('../../scripts/verify/world-provider.mjs', import.meta.url).href
  );
  const provider: Provider = await startProvider();
  const game = new WorldGame(
    store,
    (e) => {
      throw e;
    },
    8,
    async (boot, emit) => {
      const r = new Region(boot, emit);
      return { send: (m) => r.handle(m), ask: async (q) => r.ask(q), dispose: () => {} };
    },
  );
  await game.open();
  const door = new SignIn(origin, signIn ? provider.settings : {});
  store.signIn = !!door.label;
  const { http, online } = answer({
    store,
    game,
    signIn: door,
    origin,
    invite,
    header: 'x-test-address',
    receipts,
    ending: () => false,
  });
  http.listen(0, '127.0.0.1');
  await once(http, 'listening');
  const api = 'http://127.0.0.1:' + (http.address() as AddressInfo).port;
  return {
    api,
    origin,
    game,
    provider,
    browser: (agent?: string) => new Browser(api, provider, agent),
    async close() {
      for (const ws of online.clients) ws.terminate();
      http.closeAllConnections();
      http.close();
      provider.close();
    },
  };
}
/** Keeps cookies like a browser, and goes to the provider and back when it is sent there. */
export class Browser {
  readonly jar = new Map<string, string>();
  constructor(
    private api: string,
    private provider: Provider,
    private agent = 'Mozilla/5.0 (Windows NT 10.0) Chrome/140',
  ) {}
  /** Where it seems to come from. */
  address = '10.0.0.1';
  get cookie() {
    return [...this.jar].map(([k, v]) => k + '=' + v).join('; ');
  }
  get token() {
    return this.jar.get('hk_world') ?? '';
  }
  private async fetch(path: string, body?: object) {
    const r = await fetch(this.api + path, {
      method: body ? 'POST' : 'GET',
      redirect: 'manual',
      headers: {
        origin,
        'Content-Type': 'application/json',
        'User-Agent': this.agent,
        'X-Test-Address': this.address,
        cookie: this.cookie,
      },
      body: body && JSON.stringify(body),
    });
    for (const line of r.headers.getSetCookie()) {
      const [name, value] = line.split(';')[0].split('=');
      if (value) this.jar.set(name, value);
      else this.jar.delete(name);
    }
    return r;
  }
  async read(path = '/world/session'): Promise<Answer> {
    const r = await this.fetch(path);
    return { status: r.status, ...(await r.json()) };
  }
  async post(body: object, path = '/world/session'): Promise<Answer> {
    const r = await this.fetch(path, body);
    return { status: r.status, ...(await r.json()) };
  }
  /** Like a person at the page it asks again while the database is too busy to answer, whatever became of the first try.
   * A test that went on without an answer would fail somewhere else, for a reason that nobody finds. */
  private async insist(ask: () => Promise<Answer>) {
    for (let tries = 0; tries < 10; tries++) {
      const answer = await ask();
      if (answer.status !== 503 || answer.error) return answer;
      await new Promise((done) => setTimeout(done, 1000));
    }
    throw Error('The world was too busy to answer ten times');
  }
  /** What the account has of the Tower, after this order if there is one. */
  tower(order?: object) {
    return this.insist(() => (order ? this.post(order, '/world/tower') : this.read('/world/tower')));
  }
  /** Signs in there as `sub` and comes back to the page. */
  async visit(url: string, sub: string) {
    this.provider.sub = sub;
    const back = new URL((await fetch(url, { redirect: 'manual' })).headers.get('location')!);
    await (await this.fetch(back.pathname + back.search)).arrayBuffer();
    return this.read();
  }
  /** Asks for something that needs the provider and goes there. */
  async prove(action: string, sub: string) {
    const { url } = await this.post({ action });
    if (!url) throw Error('Not sent to the provider for ' + action);
    return this.visit(url, sub);
  }
  /** A new set of recovery codes, written down. */
  async codes(): Promise<string[]> {
    const { codes, set } = await this.post({ action: 'codes' });
    const { status } = await this.post({ action: 'saved', set });
    if (status !== 200) throw Error('The codes were not kept');
    return codes;
  }
  /** From the beginning each time, because a proof is good for one try. */
  signIn(sub: string, fields: object = {}) {
    return this.insist(async () => {
      await this.prove('signin', sub);
      return this.post({ action: 'confirm', ...fields });
    });
  }
}
