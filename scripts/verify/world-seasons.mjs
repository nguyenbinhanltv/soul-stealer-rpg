/** The seasons as a player sees them, over the real board server, the real world server and what the two say to each other:
 * the boards of the Tower and of both ladders of the arena, the profile and the lobby, while a season runs, on its last day, between two of
 * them, and with a calendar that the board cannot ask for any more. In both languages, on a computer and on a phone.
 * Pictures go into artifacts/world-play. Needs `pnpm build:world` and `pnpm build:world:web`. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { disguise, Store } from '../../server/store.ts';
import { faults, launch } from './world-browser.mjs';
import { serve, temporaryDatabase, until } from './world-fixture.mjs';
import { startProvider } from './world-provider.mjs';

const [HOUR, DAY] = [3600_000, 86400_000];
const sizes = [
  ['desk', { width: 1280, height: 720 }],
  ['phone', { width: 844, height: 390, touch: true }],
];
const words = {
  vi: { records: 'Ghi chép', character: 'Nhân vật', boards: 'Bảng xếp hạng', profile: 'Hồ sơ', arena: 'Võ Đài', season: 'Mùa', first: 'Mùa thứ nhất', second: 'Mùa 2', left: /^Còn 2\d ngày, đến/, hours: /^Còn \d giờ, đến/, over: /^Đã kết thúc lúc .+ Mùa 3 bắt đầu lúc/, unheard: /Chưa hỏi lại được lịch này từ/, guest: /sau khi đăng nhập\.$/, wear: 'Hiện cạnh tên', third: 'Canh Ba', balanced: 'Cân bằng', stone: 'Bậc Đá' },
  en: { records: 'Records', character: 'Character', boards: 'Leaderboard', profile: 'Profile', arena: 'Arena', season: 'Season', first: 'Season One', second: 'Season 2', left: /^2\d days left, until/, hours: /^\d hours left, until/, over: /^Ended at .+ Season 3 begins at/, unheard: /These dates could not be checked again since/, guest: /after signing in count for the title/, wear: 'Show with my name', third: 'Third Watch', balanced: 'Balanced', stone: 'Stone Step' },
};
const chosen = (name, all) => (process.argv.includes(name) ? [process.argv[process.argv.indexOf(name) + 1]] : all);
const only = chosen('--language', ['vi', 'en']);

const now = Date.now();
const first = [1, now - 90 * DAY, now - 34 * DAY, { vi: 'Mùa thứ nhất', en: 'Season One' }];
const calendars = {
  runs: [first, [2, now - 27 * DAY, now + 29 * DAY + HOUR]],
  last: [first, [2, now - 27 * DAY, now + 5.5 * HOUR]],
  between: [first, [2, now - 27 * DAY, now - 2 * DAY], [3, now + 5 * DAY, now + 61 * DAY]],
  unheard: [first, [2, now - 27 * DAY, now + 29 * DAY + HOUR]],
};

const folder = mkdtempSync(join(tmpdir(), 'hk-seasons-')),
  file = join(folder, 'board.sqlite');
/** The key of a browser on the board. */
const keys = Object.fromEntries(only.flatMap((language, l) => sizes.map(([size], s) => [language + size, `1111111${l}-2222-4333-8444-55555555555${s}`])));
{
  // What the board has counted: so many have climbed in both seasons, and one of each language on each screen among them.
  const store = new Store(file);
  const terms = calendars.runs.map(([number, begins, ends]) => ({ number, begins, ends }));
  const climb = (player, name, wave, at) => {
    store.learn(terms, at);
    const run = store.begin(at - HOUR, 'rules');
    store.queue(run, player, name, { wave, points: 1700 * wave + 13, kills: 31 * wave, time: 44 * wave }, { rules: 'rules', tape: new Uint8Array([1]), longest: 1e5 }, at, null, 'sword');
    store.settle(run, { calling: 'sword', season: 'autumn', omen: null, bosses: Math.floor(wave / 5), blades: [['slash', 3]], blessings: {} });
  };
  const names = ['Hoài An', 'Mộc Lan', 'Đông', 'Tuyết Nhi', 'Bách Thảo', 'Yên', 'Khê', 'Vân Du'];
  names.forEach((name, i) => climb(disguise('one ' + i), name, 33 - 3 * i, now - (60 - i) * DAY));
  names.forEach((name, i) => climb(disguise('two ' + i), name, 27 - 2 * i, now - (20 - i) * DAY));
  for (const [i, key] of Object.keys(keys).entries()) {
    climb(disguise(keys[key]), 'Sương ' + (i + 1), 21, now - 50 * DAY);
    climb(disguise(keys[key]), 'Sương ' + (i + 1), 17, now - 9 * DAY - i * HOUR);
  }
  store.close();
}

const provider = await startProvider(),
  db = await temporaryDatabase(),
  issuer = provider.settings.WORLD_OIDC_ISSUER,
  ask = (text, ...values) => db.connection.query(text, values);
const features = 'all,account,tower,season';
const before = await serve(db, { features, provider: provider.settings });
const fighters = {};
const climbed = { record: { wave: 21, points: 35713, time: 924 }, proven: null, rushes: {}, foes: {}, blades: { slash: 0, pierce: 0, crush: 0 }, duels: {}, school: { xp: 0, bestWave: 0, presets: [] }, builds: [], manual: [0, 0, 0, 0], days: [], medals: [] };
for (const key of Object.keys(keys)) {
  const acc = (fighters[key] = await before.create('Sương ' + (Object.keys(fighters).length + 1)));
  await ask(`UPDATE world_character SET hero=hero || $2::jsonb WHERE id=$1`, acc.id, JSON.stringify({ linked: true, xp: 14860, quests: ['lake', 'ferry', 'warden', 'kiln', 'palace'], calling: 'sword' }));
  await ask('INSERT INTO world_identity(issuer,subject,owner) VALUES ($1,$2,$3)', issuer, acc.id, acc.id);
  await ask('INSERT INTO world_account(id,issuer,subject,fighter) VALUES (gen_random_uuid(),$1,$2,$3)', issuer, acc.id, acc.id);
  await ask('INSERT INTO world_tower(account,version,profile) SELECT id,1,$2 FROM world_account WHERE fighter=$1', acc.id, climbed);
  await ask("INSERT INTO world_device(id,owner,session_hash,label) SELECT gen_random_uuid(),id,session_key,'Web' FROM world_character WHERE id=$1", acc.id);
  await ask('UPDATE world_character SET session_key=gen_random_uuid()::text WHERE id=$1', acc.id);
  await ask(
    `INSERT INTO world_term_climb(account,term,calling,wave,points,time,at) SELECT id,term,'sword',wave,wave*1700,wave*44,now() FROM world_account,(VALUES (1,21),(2,17)) v(term,wave) WHERE fighter=$1`,
    acc.id,
  );
  for (const [term, rating, table] of [[1, 1214, 'world_rank'], [2, 1093, 'world_rank'], [1, 1131, 'world_rank_even'], [2, 1027, 'world_rank_even']]) {
    await ask(`INSERT INTO ${table}(fighter,term,board,rating,played,won,drawn) VALUES ($1,$2,'all',$3,7,4,1)`, acc.id, term, rating);
    await ask(
      `INSERT INTO ${table}_match(match,fighter,opponent,term,calling,rating_before,rating_after,at)
       SELECT gen_random_uuid(),$1,gen_random_uuid(),$2,'sword',1000,$3::int-20*(6-n),now()-interval '10 days'+n*interval '1 minute' FROM generate_series(0,6) n`,
      acc.id,
      term,
      rating,
    );
  }
}
await before.stop();
await ask(`INSERT INTO world_character(id,session_key,hero,place)
  SELECT gen_random_uuid(),'x'||n,jsonb_build_object('name',(ARRAY['Hoài An','Mộc Lan','Đông','Tuyết Nhi','Bách Thảo'])[1+n%5]||' '||n,'xp',9000,'ash',0,'calling','fist'),'{}' FROM generate_series(1,12) n`);
for (const [table, top] of [['world_rank', 1500], ['world_rank_even', 1430]])
  await ask(`INSERT INTO ${table}(fighter,term,board,rating,played,won,drawn)
    SELECT id,term,'all',${top}-37*term-(row_number() OVER (ORDER BY id))*23,12,7,1 FROM world_character,generate_series(1,2) term WHERE session_key LIKE 'x%'`);

const f = await launch({ features, provider: provider.settings, database: db });
let board;
/** The board server that is under test, over the file that the one before it has left. */
async function openBoard(worldUrl) {
  let port = process.env.HK_PORT ? Number(process.env.HK_PORT) + 5 : 0;
  const socket = createServer().listen(port, '127.0.0.1');
  await once(socket, 'listening');
  ({ port } = socket.address());
  socket.close();
  await once(socket, 'close');
  const child = spawn(process.execPath, ['server/main.ts'], { env: { ...process.env, PORT: String(port), BOARD_FILE: file, RULES_FILE: join(folder, 'none.js'), WORLD_URL: worldUrl }, stdio: 'ignore' });
  const api = 'http://127.0.0.1:' + port;
  board = { api, stop: () => (child.kill(), once(child, 'exit')) };
  await until(() => fetch(api + '/api/healthz').then((r) => r.ok, () => false), 'The board server did not start');
}
const shown = async () => (await (await fetch(board.api + '/api/scores?span=term')).json()).calendar;

/** The operator has planned this, and both servers know it. */
async function plan(name) {
  await board?.stop();
  await ask('DELETE FROM world_rank_term');
  for (const [number, begins, ends, called = null] of calendars[name]) await ask('INSERT INTO world_rank_term(number,begins,ends,name) VALUES ($1,to_timestamp($2/1000.0),to_timestamp($3/1000.0),$4)', number, begins, ends, called);
  // The world reads it again every few seconds.
  await until(async () => (await (await fetch(f.origin + '/world/terms')).json()).terms?.at(-1)?.ends === calendars[name].at(-1)[2], 'the calendar of the world', 15000, 500);
  await openBoard(f.origin);
  await until(async () => (await shown())?.terms.at(-1)?.ends === calendars[name].at(-1)[2], 'the calendar of the board');
  if (name !== 'unheard') return;
  // Two hours ago it has heard of it, and since then nobody has answered.
  await board.stop();
  const sqlite = new DatabaseSync(file);
  sqlite.prepare('UPDATE calendar SET heard=?').run(Date.now() - 2 * HOUR);
  sqlite.close();
  await openBoard('http://127.0.0.1:9');
  assert((await shown()).unheard, 'The board does not say that it has heard nothing');
}

async function visit(language, [size, screen], { signedIn = true, off = false } = {}) {
  const w = words[language];
  const p = await f.play(undefined, {
    ...screen,
    prepare: async (page) => {
      await page.addInitScript(
        ([language, key, own]) => {
          if (location.protocol !== 'http:') return;
          localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen: { language } }));
          localStorage.setItem('hon-kiem.player', key);
          if (own) localStorage.setItem('hon-kiem.record', JSON.stringify({ wave: 21, points: 35713, time: 924 }));
          sessionStorage.setItem('hon-kiem.try', 'hub,languages,tower');
        },
        [language, keys[language + size], off || !signedIn],
      );
      await page.route('**/api/**', async (route) => {
        const { pathname, search } = new URL(route.request().url());
        await route.fulfill({ response: await route.fetch({ url: board.api + pathname + search }) });
      });
    },
  });
  p.lobby = p.board = true;
  if (off) await p.page.route('**/world/**', (route) => route.abort());
  if (signedIn)
    await p.context.addCookies([{ name: 'hk_world', value: fighters[language + size].cookie.split('=')[1], domain: '127.0.0.1', path: '/world', httpOnly: true, sameSite: 'Strict' }]);
  await p.page.goto(f.origin + '/?try=hub,languages,tower');
  await p.page.locator('.lobby .button--primary').waitFor();
  p.page.setDefaultTimeout(15000);
  p.w = w;
  p.press = (label, within = '.hub-page') => {
    const button = p.page.locator(within).getByRole('button', { name: label, exact: true }).filter({ visible: true }).first();
    return screen.touch ? button.tap() : button.click();
  };
  p.sees = (text) => p.page.locator('.hub-page').getByText(text).filter({ visible: true }).first().waitFor();
  p.picture = async (what) => {
    await p.page.waitForTimeout(500);
    assert.deepEqual(await p.page.evaluate(faults, '.hub-page'), [], what + ' for ' + language + ' on ' + size);
    await p.shot(`seasons-${what}-${language}-${size}`);
  };
  /** The page has more on it than a phone shows at once. */
  p.lower = async (selector, what) => {
    await p.page.locator(selector).first().evaluate((e) => e.scrollIntoView({ block: 'end' }));
    await p.picture(what);
  };
  return p;
}
const said = { runs: 'left', last: 'hours', between: 'over', unheard: 'unheard' };

try {
  for (const name of chosen('--only', Object.keys(calendars))) {
    await plan(name);
    for (const language of only)
      for (const size of sizes) {
        const off = name === 'unheard';
        const p = await visit(language, size, { off });
        const { w } = p;
        if (!off) {
          await p.page.locator('.lobby__coin').waitFor();
          await p.shot(`seasons-${name}-lobby-${language}-${size[0]}`);
        }
        await p.press(w.records, '.lobby');
        await p.press(w.boards);
        await p.press(w.season);
        await p.sees(w[said[name]]);
        await p.page.locator('.hub-page .ladder__row--you').first().waitFor();
        await p.picture(name + '-tower');
        if (name === 'runs') {
          await p.press(w === words.vi ? 'Mùa trước đó' : 'Earlier season');
          await p.sees(w.first);
          await p.picture('before-tower');
        }
        if (!off) {
          await p.press(w.arena);
          await p.page.locator('.hub-page .ranks__table').waitFor();
          await p.sees(w[said[name]]);
          await p.picture(name + '-arena');
          await p.press(w === words.vi ? 'Mùa trước đó' : 'Earlier season');
          await p.sees(w.first);
          await p.picture('before-arena');
          // The other ladder goes by the same calendar, and has an earlier season of its own.
          await p.press(w.balanced);
          await p.sees(/^1[.,]131$/);
          await p.sees(w.first);
          await p.picture('before-arena-even');
        }
        await p.press(w.character);
        await p.page.locator('.ladders__season').waitFor();
        await p.picture(name + '-profile');
        if (!off) await p.lower('.honours', name + '-profile-titles');
        if (name === 'runs') {
          const back = async (title, what) => {
            await p.page.keyboard.press('Escape');
            await p.page.locator('.hub-page').waitFor({ state: 'hidden' });
            await p.page.waitForTimeout(600);
            if (size[0] === 'desk') await p.page.locator('.lobby__who').getByText(title).waitFor();
            await p.shot(`seasons-${what}-lobby-${language}-${size[0]}`);
          };
          await p.press(w.wear, '.honours');
          await p.page.locator('.honours [aria-pressed="true"]').waitFor();
          await p.picture('worn-profile');
          await back(w.third, 'worn');
          // The title that they hold on the balanced ladder takes its place.
          await p.press(w.character, '.lobby');
          await p.press(w.wear, '.ladders__one:not(.ladders__season)');
          await p.page.locator('.ladders__one:not(.ladders__season) [aria-pressed="true"]').waitFor();
          assert.equal(await p.page.locator('.honours [aria-pressed="true"]').count(), 0, 'Two titles stand beside one name');
          await p.picture('picked-profile');
          await back(w.stone, 'picked');
        }
        await p.context.close();
        if (name !== 'runs' && name !== 'between') continue;
        const guest = await visit(language, size, { signedIn: false }),
          called = name === 'runs' ? 'guest' : 'guest-between';
        /** Only while a season runs is there anything that a guest could miss. */
        const warned = async () => {
          await guest.sees(w[said[name]]);
          if (name === 'runs') await guest.sees(w.guest);
          else assert.equal(await guest.page.locator('.hub-page').getByText(w.guest).count(), 0, 'A guest is told what counts while nothing does');
        };
        await guest.press(w.records, '.lobby');
        await guest.press(w.boards);
        await guest.press(w.season);
        await warned();
        await guest.picture(called + '-tower');
        await guest.press(w.character);
        await warned();
        await guest.picture(called + '-profile');
        await guest.context.close();
      }
  }
  console.log('The seasons, in ' + only.join(' and '));
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await board?.stop();
  await f.stop();
  provider.close();
  rmSync(folder, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 });
}
