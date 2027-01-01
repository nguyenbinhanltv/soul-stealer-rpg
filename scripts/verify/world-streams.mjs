/** The two ladders of the arena, through the pages a player sees: two cards in the lobby, and on each ladder the page before a
 * match, a match for a place from the search to its result, and the board. Then the profile. One plays at a computer in
 * Vietnamese, the other on a phone in English, and every page is looked at on a wide screen and on a phone on its side. The
 * server is a disposable build with short rounds. Needs the bundle of `build:world:web`. */
import assert from 'node:assert/strict';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { startProvider } from './world-provider.mjs';
import { shortServer } from './world-short.mjs';

const serverBundle = await shortServer('world-streams'),
  provider = await startProvider();
const f = await launch({ features: 'all,account', serverBundle, provider: provider.settings }),
  ask = (text, ...values) => f.db.connection.query(text, values);
const words = {
  vi: {
    arena: 'Võ Đài', even: 'Cân bằng', own: 'Thế Giới Mở', kind: 'Đấu hạng', fights: 'Giao đấu', seek: 'Tìm trận đấu hạng', board: 'Bảng hạng', profile: 'Hồ sơ', leave: 'Rời Võ Đài', meets: 'Cả hai luồng',
    titles: { even: 'Tảng Đá', own: 'Dòng Sông' }, found: { even: 'Đấu hạng cân bằng. Tự bắt đầu', own: 'Trận đấu hạng. Tự bắt đầu' }, kinds: { even: 'Võ Đài, đấu hạng cân bằng', own: 'Võ Đài, đấu hạng' },
    looking: '1 người đang tìm', as: 'Trận sư', ranks: ['Hạng Cân bằng', 'Hạng Thế Giới Mở'],
  },
  en: {
    arena: 'Arena', even: 'Balanced', own: 'Open World', kind: 'Ranked', fights: 'Fights', seek: 'Find a ranked match', board: 'Board', profile: 'Profile', leave: 'Leave the Arena', meets: 'Both ladders',
    titles: { even: 'Boulder', own: 'River' }, found: { even: 'Balanced ranked match. It begins', own: 'Ranked match. It begins' }, kinds: { even: 'Arena, balanced and ranked', own: 'Arena, ranked' },
    looking: '1 player searching', as: 'Brawler', ranks: ['Balanced rank', 'Open World rank'],
  },
};
const wide = { width: 1280, height: 720 },
  small = { width: 844, height: 390 };
let last;
/** What is cut off to the side, outside the screen, or too small for a finger. */
const faults = (selector) => {
  const page = document.querySelector(selector),
    out = [];
  for (const e of page.querySelectorAll('*')) {
    const r = e.getBoundingClientRect(),
      { overflowX, textOverflow } = getComputedStyle(e);
    if (!r.width || !r.height || e.matches('.menu__title, .hub-groups[data-beyond], .sr-only')) continue;
    if (e.scrollWidth > e.clientWidth + 1 && overflowX !== 'visible' && textOverflow !== 'ellipsis') out.push('cut: ' + (e.className.baseVal ?? e.className) + ' ' + e.textContent.slice(0, 40));
    if (e.matches('button, h2, h3, p, small, td, th, li') && (r.left < -2 || r.right > innerWidth + 2)) out.push('outside: ' + e.textContent.slice(0, 40));
  }
  return out;
};

async function enter(name, language, calling, how = {}) {
  const acc = await f.server.create(name, { area: 'shore', auto: false }, ['lake', 'ferry']);
  await ask('UPDATE world_character SET hero=hero || $2::jsonb WHERE id=$1', acc.id, JSON.stringify({ linked: true, xp: 6000, owned: ['reed', 'sun', 'mist'], calling }));
  await ask('INSERT INTO world_identity(issuer,subject,owner) VALUES ($1,$2,$3)', provider.settings.WORLD_OIDC_ISSUER, name, acc.id);
  await ask('INSERT INTO world_account(id,issuer,subject,fighter) VALUES (gen_random_uuid(),$1,$2,$3)', provider.settings.WORLD_OIDC_ISSUER, name, acc.id);
  await ask("INSERT INTO world_device(id,owner,session_hash,label) SELECT gen_random_uuid(),id,session_key,'Web' FROM world_character WHERE id=$1", acc.id);
  await ask('UPDATE world_character SET session_key=gen_random_uuid()::text WHERE id=$1', acc.id);
  // The two stand at different heights on the two ladders, so that no page can take one for the other.
  for (const [table, points] of [['world_rank', 1120], ['world_rank_even', 1160]])
    for (const board of ['all', calling]) await ask(`INSERT INTO ${table}(fighter,term,board,rating,played,won,drawn) VALUES ($1,0,$2,$3,7,4,1)`, acc.id, board, points);
  const prepare = async (page) => {
    await page.addInitScript((language) => {
      if (location.protocol !== 'http:') return;
      localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen: { autoSlash: false, language } }));
      sessionStorage.setItem('hon-kiem.try', 'hub,languages');
    }, language);
    await page.route('**/api/scores*', (route) => route.fulfill({ json: { span: 'all', rows: [], total: 0 } }));
  };
  const p = await f.play(undefined, { ...how, prepare });
  await p.context.addCookies([{ name: 'hk_world', value: acc.cookie.split('=')[1], domain: '127.0.0.1', path: '/world', httpOnly: true, sameSite: 'Strict' }]);
  p.lobby = p.board = true;
  await p.page.goto(f.origin + '/?try=hub,languages');
  await p.page.locator('.lobby__who .laurel').waitFor();
  Object.assign(p, { name, acc, w: words[language], language, how });
  p.page.setDefaultTimeout(15000);
  p.button = (label) => p.page.getByRole('button', { name: label, exact: typeof label === 'string' }).filter({ visible: true }).first();
  p.press = (what) => {
    const b = typeof what === 'string' || what instanceof RegExp ? p.button(what) : what;
    return how.touch ? b.tap() : b.click();
  };
  p.sees = (text) => p.page.getByText(text).filter({ visible: true }).first().waitFor();
  p.stream = (of) => p.button(new RegExp('^' + p.w[of]));
  /** At each of these sizes, and as it was afterwards. */
  p.looks = async (what, selector, sizes = [wide, small]) => {
    const before = p.page.viewportSize();
    await p.page.evaluate(() => document.fullscreenElement && document.exitFullscreen());
    for (const size of sizes) {
      await p.page.setViewportSize(size);
      await p.page.waitForTimeout(600);
      assert.deepEqual(await p.page.evaluate(faults, selector), [], `${what} in ${language} at ${size.width}x${size.height}`);
      await p.shot(`streams-${what}-${language}-${size.width}`);
    }
    await p.page.setViewportSize(before);
    await p.page.waitForTimeout(300);
  };
  return (last = p);
}
async function opens(p) {
  if (await p.page.locator('.result').isVisible()) await p.press(p.w.arena);
  else if (!(await p.page.locator('.world-panel').isVisible())) await p.page.locator('.hub-map').click();
  await p.button(p.w.board).waitFor();
}
const phones = [{ width: 390, height: 844 }, { width: 320, height: 568 }, { width: 568, height: 320 }];

try {
  // Each ladder has others on it as well, and not the same ones.
  for (const [table, n, name] of [['world_rank', 30, 'Mộc Lan'], ['world_rank_even', 40, 'Tuyết Nhi']])
    await ask(`WITH c AS (INSERT INTO world_character(id,session_key,hero,place)
        SELECT gen_random_uuid(),gen_random_uuid()::text,jsonb_build_object('name','${name} '||i,'xp',900,'ash',0,'calling',(ARRAY['sword','fist','seal'])[1+i%3]),'{}' FROM generate_series(1,${n}) i RETURNING id,hero)
      INSERT INTO ${table} SELECT id,0,b,1580-15*split_part(reverse(split_part(reverse(hero->>'name'),' ',1)),' ',1)::int,14,8,2,now() FROM c, LATERAL (VALUES ('all'),(hero->>'calling')) v(b)`);

  // --- Two cards in the lobby. Whoever has a fighter of the open world finds that one chosen -----------------------
  const a = await enter('Hoài An', 'vi', 'sword', wide),
    b = await enter('Phong', 'en', 'seal', { ...small, touch: true });
  const lobby = (p, of) => p.page.locator('.lobby__stream', { hasText: p.w[of] });
  const seen = (p) => Promise.all(['even', 'own'].map((of) => lobby(p, of).getAttribute('aria-pressed')));
  for (const p of [a, b]) {
    await p.press(p.page.locator('.lobby__modes').getByRole('button', { name: new RegExp('^' + p.w.arena) }));
    await lobby(p, 'even').waitFor();
    for (const of of ['even', 'own']) assert.match(await lobby(p, of).innerText(), new RegExp(p.w.titles[of]));
    assert.deepEqual(await seen(p), ['false', 'true']);
    for (const size of [wide, small, ...phones]) {
      await p.looks('lobby', '.lobby', [size]);
      await p.page.setViewportSize(size);
      const side = await p.page.locator('.lobby__side').evaluate((e) => [e.scrollWidth - e.clientWidth, e.scrollHeight - e.clientHeight]);
      assert.ok(side.every((n) => n <= 1), `the lobby scrolls by ${side} at ${size.width} in ${p.language}`);
    }
    await p.page.setViewportSize(p === a ? wide : small);
    await p.press(lobby(p, 'even'));
    assert.deepEqual(await seen(p), ['true', 'false']);
    await p.press(p.page.locator('.lobby .button--primary'));
    await p.page.locator('.world .vitals').waitFor({ timeout: 60000 });
    await until(() => p.frame?.arena && p.arena?.fair, 'the arena', 60000);
  }

  // --- Each ladder from the page before a match to the board -------------------------------------------------------
  const played = async (of) => (await ask(`SELECT count(*)::int AS n FROM ${of === 'even' ? 'world_rank_even' : 'world_rank'}_match WHERE why IS NULL`)).rows[0].n;
  for (const of of ['even', 'own']) {
    for (const p of [a, b]) {
      await opens(p);
      // The arena opens on the ladder that was chosen in the lobby.
      if (of === 'even') assert.equal(await p.stream('even').getAttribute('aria-checked') ?? await p.stream('even').getAttribute('aria-pressed'), 'true');
      else await p.press(p.w.fights);
      await p.press(p.stream(of));
      if (of === 'even') await p.press(p.w.kind);
      await p.button(p.w.seek).waitFor();
      await p.sees(p.w.titles[of]);
      if (of === 'even') await p.press(p.w.as);
      await p.looks('page-' + of, '.world-panel', [wide, small, ...phones]);
    }
    // The last of the two takes either, and so the match is the one that the first is looking for.
    await a.press(a.w.seek);
    await until(() => a.arena.search?.ranked, 'the search');
    await b.sees(b.w.looking);
    await b.looks('seen-' + of, '.world-panel');
    await b.press(b.w.meets);
    await b.looks('either-' + of, '.world-panel');
    await b.press(b.w.seek);
    await until(() => a.frame.duel && b.frame.duel && a.arena.match, 'match', 20000);
    assert.deepEqual([a.arena.match.ranked, !!a.arena.match.even], [true, of === 'even']);
    await a.sees(a.w.found[of]);
    await a.shot('streams-found-' + of);
    await until(() => !a.frame.duel?.count, 'the first round', 20000);
    await Promise.all([a, b].map((p) => p.page.keyboard.press('Space', { delay: 80 })));
    await until(() => !a.frame.duel && a.arena.last && b.arena.last, 'the end', 60000);
    await until(async () => (await played(of)) === 2, 'the points in the database');
    for (const p of [a, b]) {
      await p.page.locator('.result__points').first().waitFor();
      await p.sees(p.w.kinds[of]);
      await p.looks('result-' + of, '.result', [wide, small, phones[0]]);
      await opens(p);
      await p.press(p.w.board);
      const own = p.page.locator('.ranks__table [data-you]').first();
      await own.waitFor();
      const line = { even: 'Tuyết Nhi', own: 'Mộc Lan' };
      if (of === 'even') assert.ok(await p.page.locator('.ranks').getByText(line.even).count(), 'the board of the ladder he has just played on');
      await p.looks('board-' + of, '.world-panel', [wide, small, ...phones]);
      // From there to the other one.
      const other = of === 'even' ? 'own' : 'even';
      await p.press(p.stream(other));
      await p.page.locator('.ranks').getByText(line[other]).first().waitFor();
      assert.equal(await p.page.locator('.ranks').getByText(line[of]).count(), 0);
      await p.press(p.stream(of));
      await p.page.locator('.ranks').getByText(line[of]).first().waitFor();
    }
    await until(() => [a, b].every((p) => !(p.hero.journey.record.protection > Date.now())), 'rest', 20000);
  }
  assert.deepEqual([await played('even'), await played('own')], [2, 2]);

  // --- Out to the lobby, where the profile has a rung for each -----------------------------------------------------
  for (const p of [a, b]) {
    await p.page.goto(f.origin + '/?try=hub,languages');
    await p.page.locator('.lobby__who .laurel').waitFor();
    await p.press(p.page.locator('.lobby__groups button').first());
    for (const name of p.w.ranks) await p.sees(name);
    await p.looks('profile', '.tower-page', [wide, small, ...phones]);
  }
  for (const p of [a, b]) assert.deepEqual(p.messages.filter((m) => /error/i.test(m)), []);
  console.log('Both ladders from the lobby to the board, in both languages');
} catch (e) {
  if (last) console.log(last.name, last.messages.slice(-5), JSON.stringify(last.arena)?.slice(0, 600));
  for (const p of f.players ?? [last]) await p?.shot('streams-error').catch(() => {});
  throw e;
} finally {
  await f.stop();
  provider.close();
}
