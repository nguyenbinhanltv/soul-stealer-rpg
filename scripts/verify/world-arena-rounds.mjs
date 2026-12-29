/** Two browsers in the arena, from the page where an opponent is found to the result, for every way to find one and every
 * way a match can end. The server is a disposable build with shorter rounds, or it would take a quarter of an hour. */
import assert from 'node:assert/strict';
import { build } from 'vite';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';

const only = process.argv[2]?.split(',');
const serverBundle = 'artifacts/world-arena/main.mjs';
/** Seconds: a round, the pause before the next one, when a search widens and offers a shadow, and how long somebody without
 * a connection is waited for. */
const short = { round: 8, rest: 6, widens: 4, shade: 9 },
  patience = 10;
await build({
  configFile: false,
  publicDir: false,
  logLevel: 'error',
  plugins: [
    {
      name: 'short-rounds',
      enforce: 'pre',
      transform(source, id) {
        // How soon a process counts as lost is not what this looks at, and a busy machine starts them slowly.
        if (id.endsWith('/server/world/host.ts')) return source.replace(/(now - heartbeat > )[\d_]+/, (_, limit) => limit + 30000);
        if (id.endsWith('/server/world/referee.ts')) return source.replace(/(const patience = )\d+/, (_, name) => name + patience);
        if (!id.endsWith('/src/world/versus.ts')) return;
        return Object.entries(short).reduce((code, [name, seconds]) => {
          const all = new RegExp(`(export const (?:roundTimes|searching) = \\{[^}]*\\b${name}: )\\d+`);
          assert(all.test(code), 'No time called ' + name);
          return code.replace(all, '$1' + seconds);
        }, source);
      },
    },
  ],
  build: {
    ssr: 'server/world/main.ts',
    target: 'node24',
    outDir: 'artifacts/world-arena',
    emptyOutDir: true,
    rollupOptions: { output: { entryFileNames: 'main.mjs' } },
  },
});
const f = await launch({ features: 'all', serverBundle, provider: { WORLD_ARENA_LIMIT: '4' } }),
  players = [];
/** Nobody strikes by himself, so that the check alone decides who wins.
 * And it can send an order through the connection of the page, where it is not about the button for it. */
const orders = (page) =>
  page.addInitScript(() => {
    if (location.protocol === 'http:')
      localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen: { autoSlash: false, language: 'vi' } }));
    const Native = window.WebSocket;
    let last, socket, more;
    window.WebSocket = class extends Native {
      constructor(...args) {
        super(...args);
        // Every region counts the orders anew.
        this.addEventListener('message', ({ data }) => {
          const m = typeof data === 'string' && JSON.parse(data);
          if (m.op === 'welcome') [last, more] = [{ epoch: m.epoch, seq: 0 }, 0];
        });
      }
      send(data) {
        const m = JSON.parse(data);
        socket = this;
        if (m.seq) super.send(JSON.stringify((last = { ...m, seq: m.seq + more })));
        else super.send(data);
      }
    };
    window.__cut = () => socket.close();
    window.__order = (arg, version) => {
      more++;
      const m = { epoch: last.epoch, seq: last.seq + 1, op: 'action', arg, id: 'check-' + more + '-' + last.seq, version };
      last = m;
      Native.prototype.send.call(socket, JSON.stringify(m));
    };
  });
const small = { arena: true, touch: true, width: 844, height: 390, prepare: orders };
const enter = async (name, hero, how, gear) => {
  const acc = await f.server.create(name, { area: 'shore', auto: false }, ['lake', 'ferry']),
    ask = (text, ...values) => f.db.connection.query(text, [acc.id, ...values]);
  await ask('UPDATE world_character SET hero=hero || $2::jsonb WHERE id=$1', JSON.stringify({ linked: true, ...hero }));
  // All of them are guild mates, who may ask each other wherever they are.
  const joined = await ask(
    "UPDATE world_character SET hero=jsonb_set(hero,'{journey,friends}',$2::jsonb || coalesce(hero#>'{journey,friends}','{}')) WHERE id=$1 AND hero ? 'journey'",
    JSON.stringify({ blocks: [], muted: [], contact: [], reported: [], earned: [], quiet: false, lamps: 0, hunted: 0, guild: { id: 'check', rank: 0, since: 0 } }),
  );
  assert.equal(joined.rowCount, 1);
  // Sets that are alike are not offered between two rounds.
  await ask(`UPDATE world_character SET hero=jsonb_set(jsonb_set(hero,'{presets,1,weapon}','"sun"'),'{presets,2,charm}','"mist"') WHERE id=$1`);
  if (gear)
    await ask("UPDATE world_character SET hero=jsonb_set(hero,'{presets,0}',hero#>'{presets,0}' || $2::jsonb) WHERE id=$1", JSON.stringify(gear));
  await f.db.connection.query('INSERT INTO world_identity(issuer,subject,owner) VALUES ($1,$2,$3)', ['test', name, acc.id]);
  const p = await f.play(acc, how);
  Object.assign(p, { name, acc, how });
  p.page.setDefaultTimeout(12000);
  p.button = (label) => p.page.getByRole('button', { name: label, exact: true });
  p.press = (label) => (how.touch ? p.button(label).tap() : p.button(label).click());
  p.order = (arg) => p.page.evaluate(([arg, version]) => window.__order(arg, version), [arg, p.hero.version]);
  p.sees = (text) => p.page.getByText(text).filter({ visible: true }).first().waitFor();
  /** The page of the arena, whether it is open already or not. */
  p.opens = async () => {
    if (await p.page.locator('.result').isVisible()) await p.press('Võ Đài');
    else if (!(await p.page.locator('.world-panel').isVisible())) await p.page.locator('.hub-map').click();
    await p.button('Giao đấu').waitFor();
  };
  players.push(p);
  return p;
};
const matches = async () => (await f.db.connection.query('SELECT detail FROM world_match ORDER BY at')).rows.map((r) => r.detail);
const begun = () => until(() => players.every((p) => p.frame.duel && p.arena?.match), 'match', 20000);
const round = (n) => until(() => players[0].frame.duel?.round === n && !players[0].frame.duel.count, 'round ' + n, 30000);
/** Whoever has not even dashed once in the first round has not taken part. */
const stir = () => Promise.all(players.map((p) => p.page.keyboard.press('Space', { delay: 80 })));
/** The page says how it went at once, and the database has it a moment later. */
const over = async () => {
  await until(() => players.every((p) => !p.frame.duel && p.arena?.last), 'the end', 45000);
  await until(async () => (await matches()).length > count, 'the result in the database');
};
const seek = async () => {
  for (const p of players) await p.opens();
  for (const p of players) await p.press('Tìm trận');
};
/** Nobody is matched while they rest, and that is over when the search is still young. */
const rested = () => until(() => players.every((p) => !(p.hero.journey.record.protection > Date.now())), 'rest', 20000);
/** Hardly anybody has a longer name, and the one on the phone has to read it. */
const long = 'Nguyễn Hoàng Phúc';
const rich = { xp: 6000, owned: ['reed', 'sun', 'mist'] };
const ways = {
  /** Found by the search, decided by who has more health left when the time is up. */
  async time() {
    const [a, b] = players;
    await a.opens();
    await a.shot('rounds-lobby');
    await a.press('Tìm trận');
    await until(() => a.arena.search, 'search');
    await a.page.waitForTimeout(1500);
    await a.shot('rounds-search');
    await b.opens();
    await b.shot('rounds-lobby-small');
    await b.press('Tìm trận');
    await begun();
    await a.page.locator('.bout-gear').waitFor();
    await a.shot('rounds-found');
    await b.shot('rounds-found-small');
    await round(1);
    await stir();
    await strike(a, b);
    await until(() => a.frame.duel.round === 2, 'second round', 20000);
    await a.page.locator('.bout-sets').waitFor();
    await a.page.waitForTimeout(1800);
    // Another set by its key and another one by a tap.
    await a.page.keyboard.press('2');
    await b.page.locator('.bout-set').nth(2).tap();
    await until(() => a.arena.match.set === 1 && b.arena.match.set === 2, 'sets');
    await a.shot('rounds-pause');
    await b.shot('rounds-pause-small');
    await round(2);
    await strike(a, b);
    await over();
    await a.sees('Thắng 2–0');
    await b.sees('Thua 0–2');
    // The page has counted the blows of all of it, and nobody was out of reach meanwhile.
    for (const p of players) await p.sees('Đòn của bạn');
    for (const p of players) await fits(p, '.result');
    // A window that fills the screen cannot be made smaller.
    await b.page.evaluate(() => document.fullscreenElement && document.exitFullscreen());
    for (const [width, height] of [[667, 375], [568, 320], [390, 844], [360, 640]]) {
      await b.page.setViewportSize({ width, height });
      await b.page.waitForTimeout(500);
      await fits(b, '.result', true);
      await b.shot(`rounds-lost-${width}`);
      await b.page.getByRole('button', { name: 'Đòn của ' + long, exact: true }).tap();
      await b.page.locator('.result__hits[data-foe]').waitFor();
      await fits(b, '.result', true);
      await b.page.getByRole('button', { name: 'Đòn của bạn', exact: true }).tap();
    }
    await b.page.setViewportSize({ width: small.width, height: small.height });
    // Nobody walks while he reads.
    const { x, z } = a.self;
    await a.page.keyboard.down('d');
    await a.page.waitForTimeout(400);
    await a.page.keyboard.up('d');
    assert.deepEqual([a.self.x, a.self.z], [x, z], 'He walks behind the result');
    await a.shot('rounds-won');
    await b.shot('rounds-lost-small');
    const [m] = await matches();
    assert.deepEqual([m.score, m.winner, m.rounds.length], [[2, 0], 0, 2]);
    assert.deepEqual(m.rounds.map((r) => r.sets), [[0, 0], [1, 2]]);
    // Read and closed, it stays closed in a page that begins anew. The server still tells of it.
    await b.press('Võ Đài');
    b.frame = b.arena = undefined;
    await b.page.reload();
    await b.page.locator('form [data-to="arena"]').tap();
    await until(() => b.frame?.arena && b.arena?.last, 'the arena after a reload', 30000);
    await b.page.waitForTimeout(1500);
    assert.equal(await b.page.locator('.result').count(), 0, 'The old result came up again');
  },
  /** One loses the connection in the second round and stays away. */
  async lost() {
    const [a, b] = players;
    await seek();
    await begun();
    await round(1);
    await stir();
    await round(2);
    // The server hears of it at once. Without a word it would notice after fifteen seconds, and by the end of its patience
    // the short rounds are over. So first the word, and then no network, half a second before the page tries again.
    await b.page.evaluate(() => window.__cut());
    await b.context.setOffline(true);
    const cut = Date.now();
    await until(() => !a.frame.duel, 'patience', 45000);
    assert.ok(Date.now() - cut > 1000 * (patience - 1), 'Not waited for');
    await a.sees('Đông đã rời trận.');
    await a.shot('rounds-lost-connection');
    await b.context.setOffline(false);
    await until(() => b.frame && !b.frame.duel && b.arena, 'back in the arena', 20000);
    const all = await matches();
    assert.equal(all.length, count + 1);
    assert.equal(all.at(-1).forfeited, b.me);
  },
  async gives() {
    const [a, b] = players;
    await seek();
    await begun();
    await round(1);
    await stir();
    await strike(a, b);
    await round(2);
    await a.page.keyboard.press('Escape');
    await a.press('Trận này');
    await a.press('Bỏ cuộc');
    await a.shot('rounds-give-up');
    await a.press('Xác nhận bỏ cuộc');
    await over();
    await a.sees('Bạn đã rời trận.');
    await b.sees(long + ' đã rời trận.');
    const all = await matches();
    assert.equal(all.length, count + 1);
    assert.equal(all.at(-1).forfeited, a.me);
    // Both want another one and say so while they still rest. Their questions cross on the way.
    await Promise.all(players.map((p) => p.page.locator('.result__next').getByRole('button', { name: /^Đấu lại/ })[p.how.touch ? 'tap' : 'click']()));
    for (const p of players) await p.sees(/Đấu lại sau \d+/);
    await begun();
    await a.order('vs:leave');
    await until(() => players.every((p) => !p.frame.duel), 'called off');
  },
  /** A friend asks out of the open world, and nobody touches anybody. Afterwards both are where they were. */
  async friend() {
    const [a, b] = players;
    for (const p of players) {
      await p.opens();
      await p.press('Rời Võ Đài');
      await until(() => !p.frame.arena && p.self, 'home');
    }
    await a.order('team:invite-' + b.me);
    await until(() => b.team?.invite, 'party');
    await b.order('team:accept');
    await until(() => a.team?.members.length === 2, 'two');
    await rested();
    for (const p of players) if (await p.page.locator('.world-panel').isVisible()) await p.page.keyboard.press('Escape');
    await a.press('Đồng hành');
    await a.press('Mời bạn bè đấu');
    await a.press('Cân bằng');
    await a.page.locator('.hub-rival').filter({ hasText: 'Đông' }).waitFor();
    await a.shot('rounds-friends');
    await a.press('Mời Đông');
    await a.sees('Chờ Đông trả lời');
    await b.page.waitForTimeout(700);
    await b.shot('rounds-asked-small');
    await b.press('Xem lời mời');
    await b.sees(long + ' mời giao đấu cân bằng');
    await b.shot('rounds-answer-small');
    await b.press('Nhận lời');
    await begun();
    assert.deepEqual(players.map((p) => p.self.max), [200, 200]);
    await round(1);
    await stir();
    await until(() => !a.frame.arena && !b.frame.arena, 'home again', 60000);
    const all = await matches();
    assert.deepEqual([all.length, all.at(-1).winner, all.at(-1).score, all.at(-1).rounds.length], [count + 1, null, [0, 0], 3]);
    assert.match(a.hero.journey.record.last[0].summary, /^Võ Đài · Cân bằng · Hòa · 0 – 0/);
    for (const p of players) await p.sees('Hòa 0–0');
    await a.page.waitForTimeout(700);
    // They stand in the open world again, and whatever is there does not wait until they have read this.
    for (const p of players) {
      const watch = p.page.locator('.result .world-watch');
      assert.ok(await watch.isVisible(), 'No health beside the result');
      assert.match(await watch.innerText(), new RegExp(`${p.self.hp} / ${p.self.max}`));
      await fits(p, '.result');
    }
    await a.shot('rounds-home');
    await b.shot('rounds-home-small');
    // Read once and closed, it does not come up again after the next visit.
    for (const p of players) {
      await p.page.keyboard.press('Escape');
      await p.page.locator('.result').waitFor({ state: 'detached' });
    }
    await a.order('arena:enter');
    await until(() => a.frame?.arena && a.arena, 'arena');
    await a.opens();
    await a.press('Rời Võ Đài');
    await until(() => !a.frame.arena && a.self, 'home');
    await a.page.waitForTimeout(1200);
    assert.equal(await a.page.getByText('Hòa 0–0').count(), 0, 'The old result came up again');
    assert.equal(await a.page.getByText('Việc tìm trận đã dừng').count(), 0);
  },
  /** From the lobby: who is there, the press on a name, and both are in the match without having been in the world. */
  async lobby() {
    const [a, b] = players;
    await rested();
    a.lobby = true;
    for (const lying of [false, true]) {
      const { page } = a;
      await page.setViewportSize(lying ? { width: 844, height: 390 } : { width: 1280, height: 720 });
      await page.goto(f.origin + '/?try=hub,languages');
      await page.locator('.lobby__modes').getByRole('button', { name: /^Võ Đài/ }).click();
      await page.locator('.lobby').getByRole('button', { name: 'Mời bạn', exact: true }).click();
      await page.locator('.lobby__invite li').filter({ hasText: 'Đông' }).waitFor();
      await page.waitForTimeout(900);
      await a.shot('rounds-lobby-invite' + (lying ? '-small' : ''));
    }
    await a.page.setViewportSize({ width: 1280, height: 720 });
    await a.page.locator('.lobby__even').click();
    a.frame = a.arena = undefined;
    await a.page.locator('.lobby__invite li button').filter({ hasText: 'Đông' }).click();
    await until(() => a.frame?.arena && a.friends?.out, 'the question', 60000);
    a.lobby = false;
    await a.sees('Chờ Đông trả lời');
    await until(() => b.friends?.from, 'the invitation');
    assert.equal(b.friends.from.even, true);
    // The question stands on the page of the arena, if that is open already.
    if (!(await b.button('Nhận lời').isVisible())) await b.press('Xem lời mời');
    await b.press('Nhận lời');
    await begun();
    await a.shot('rounds-lobby-met');
    await a.order('vs:leave');
    await until(() => players.every((p) => p.frame && !p.frame.duel), 'called off');
  },
  /** Alone in the queue. The gear is that of the other one, whom nothing on the page names. */
  async shadow() {
    const [a] = players;
    if (!a.frame.arena) {
      await a.order('arena:enter');
      await until(() => a.frame?.arena && a.arena, 'arena');
    }
    await a.opens();
    await a.press('Tìm trận');
    await a.page.keyboard.press('Escape');
    await until(() => a.arena.search?.shade, 'shadow', 20000);
    // With no page open it is said, and the button leads there.
    await a.sees('Trong lúc chờ, hãy đấu với một cái bóng');
    await a.shot('rounds-shadow-hud');
    await a.press('Đấu bóng');
    await a.page.waitForTimeout(1200);
    await a.shot('rounds-shadow-offer');
    assert.equal(a.arena.search.shade.name, '');
    await a.press('Mới');
    await a.press('Đấu bóng');
    await until(() => a.frame.duel && a.arena.match?.shade, 'shadow fight');
    await until(() => !a.frame.duel.count, 'start');
    await stir();
    await a.page.waitForTimeout(3500);
    await a.shot('rounds-shadow');
    await until(() => !a.frame.duel && a.arena.last, 'the end', 60000);
    assert.ok(a.arena.last.shade && a.arena.search, 'The search does not go on');
    await a.shot('rounds-shadow-over');
    assert.equal((await matches()).length, count);
    // It was no match that is written down, and the page says so.
    await a.sees('Không ghi kết quả.');
    await a.opens();
    await a.press('Hủy tìm');
  },
  /** Nobody is near enough, but there is somebody. It takes both to agree, and both can read how far apart they are. */
  async wide() {
    const [a, b] = players;
    await b.context.close();
    players.length = 1;
    const c = await enter('Tuyết', { ...rich, xp: 20000, owned: [...rich.owned, 'pearl'] }, small, { weapon: 'sun', charm: 'pearl' });
    if (!a.frame.arena) {
      await a.order('arena:enter');
      await until(() => a.frame?.arena && a.arena, 'arena');
    }
    await seek();
    await a.page.keyboard.press('Escape');
    await until(() => a.arena.search?.wide && c.arena.search?.wide, 'the offer', 20000);
    await a.sees('Chỉ đấu khi cả hai cùng nhận');
    await a.sees(/Có\sngười\slệch\s\d+%\s·\sCòn\s\d+\sgiây/);
    await a.shot('rounds-wide-hud');
    await a.press('Xem lời mời');
    await a.page.waitForTimeout(700);
    await a.shot('rounds-wide');
    await c.shot('rounds-wide-small');
    // Whatever had been scrolled to, the question is in sight.
    const offer = await c.page.locator('.hub-offer').boundingBox();
    assert.ok(offer.y >= 0 && offer.y + 60 < 390, 'The question is out of sight');
    await a.press('Nhận đấu');
    await a.sees('Bạn đã nhận, chờ Tuyết');
    assert.ok(!a.frame.duel, 'One of them is enough');
    await a.shot('rounds-wide-taken');
    await c.press('Nhận đấu');
    await begun();
    await a.order('vs:leave');
    await until(() => players.every((p) => !p.frame.duel), 'called off');
    assert.equal((await matches()).length, count);
    // The one who stayed goes on looking from where they were.
    assert.ok(c.arena.search, 'The search is lost');
  },
};
/** The first walks up to the other one and hits once. */
async function strike(a, b) {
  const foe = () => [...a.slots.values()].find((x) => x.id !== a.me),
    hp = foe().hp;
  for (let i = 0; i < 60 && foe().hp === hp && a.frame.duel; i++) {
    const { x, z } = foe(),
      [dx, dz] = [x - a.self.x, z - a.self.z],
      far = Math.hypot(dx, dz) - 2;
    if (far > 0) {
      const key = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 'd' : 'a') : dz > 0 ? 's' : 'w';
      // In one go where it is far: a round is short, and on a busy machine every press takes its time.
      await a.page.keyboard.press(key, { delay: 60 + 100 * far });
    } else await a.page.keyboard.press('j', { delay: 40 });
  }
  assert.ok(foe().hp < hp, 'Never hit');
}
/** Nothing of it is cut off except a long name, no line lies on another one, and what is pressed is large enough for a
 * finger. `scrolls`: the screen is so small that it may be longer than that. */
async function fits(p, name, scrolls = false) {
  const faults = await p.page.evaluate(([name, scrolls]) => {
    const page = document.querySelector(name),
      seen = (r) => r.width > 0 && r.height > 0,
      cut = (e) => ({ x: getComputedStyle(e).overflowX, ends: getComputedStyle(e).textOverflow }),
      wide = [...page.querySelectorAll('*')].filter((e) => e.scrollWidth > e.clientWidth + 1 && cut(e).x !== 'visible' && cut(e).ends !== 'ellipsis'),
      outside = [...page.querySelectorAll('button, h2, h3, p, small, td, th')].filter((e) => {
        const r = e.getBoundingClientRect();
        return seen(r) && (r.left < 0 || r.right > innerWidth + 1 || (!scrolls && (r.top < 0 || r.bottom > innerHeight + 1)));
      }),
      low = [...page.querySelectorAll('button')].map((e) => e.getBoundingClientRect()).filter((r) => seen(r) && r.height < 43);
    const lines = [],
      texts = document.createTreeWalker(page, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) {
      const range = document.createRange(),
        box = texts.currentNode.parentElement.getBoundingClientRect();
      range.selectNodeContents(texts.currentNode);
      // The middle of a line, because the boxes of two lines may touch. What an ellipsis stands for is not seen.
      for (const r of range.getClientRects())
        if (seen(r) && seen(box)) lines.push({ top: r.top + r.height / 4, bottom: r.bottom - r.height / 4, left: r.left, right: Math.min(r.right, box.right), of: texts.currentNode });
    }
    const meet = (a, b) => a.of !== b.of && a.top < b.bottom && b.top < a.bottom && a.left < b.right - 1 && b.left < a.right - 1,
      over = lines.flatMap((a, i) => lines.slice(i + 1).filter((b) => meet(a, b)).map((b) => a.of.data + ' / ' + b.of.data));
    const says = (all) => all.map((e) => e.className ?? 'button');
    return {
      ...{ wide: says(wide), outside: says(outside), low: matchMedia('(pointer: coarse)').matches ? says(low) : [], over },
      scrolls: scrolls ? 0 : page.scrollHeight - page.clientHeight,
    };
  }, [name, scrolls]);
  assert.deepEqual(faults, { wide: [], outside: [], low: [], over: [], scrolls: 0 }, name + ' for ' + p.name + ' at ' + p.page.viewportSize().width);
}
let count = 0;
try {
  await enter(long, rich, { arena: true, prepare: orders });
  await enter('Đông', { ...rich, calling: 'fist' }, small);
  for (const [name, run] of Object.entries(ways)) {
    if (only && !only.includes(name)) continue;
    count = (await matches()).length;
    const start = Date.now();
    await run();
    console.log(name, 'done in', Math.round((Date.now() - start) / 1000), 's,', (await matches()).length, 'results');
  }
} catch (e) {
  for (const p of players) {
    console.log(p.name, p.messages.slice(-5), p.self, p.frame?.duel, JSON.stringify(p.arena)?.slice(0, 600));
    await p.shot('rounds-error-' + p.name).catch(() => {});
  }
  throw e;
} finally {
  await f.stop();
}
