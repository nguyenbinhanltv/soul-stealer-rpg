/** Playing for a place, through the pages a player sees: the portrait in the lobby, the choice in the arena, a match from the
 * search to its result, one that is left, and the boards, in both languages. The server is a disposable build with short
 * rounds. Needs the bundle of `build:world:web`. */
import assert from 'node:assert/strict';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { startProvider } from './world-provider.mjs';
import { shortServer } from './world-short.mjs';
import { checkWallets } from './world-audit.mjs';
import { judge, readMatches } from './world-matches.mjs';

const serverBundle = await shortServer('world-ranked'),
  provider = await startProvider();
const f = await launch({ features: 'all,account', serverBundle, provider: provider.settings }),
  ask = (text, ...values) => f.db.connection.query(text, values);
const words = {
  vi: {
    arena: 'Võ Đài', tower: 'Tháp Vô Hạn', records: 'Ghi chép', boards: 'Bảng xếp hạng', board: 'Bảng hạng', kind: 'Đấu hạng', seek: 'Tìm trận đấu hạng', searching: /Đang tìm trận đấu hạng/,
    title: 'Khe Suối', fist: 'Võ phu', mine: /Xem hạng của tôi/, before: 'Hạng 26 đến 50', rated: 'Điểm hạng', leave: 'Hủy trận', locked: /Tìm lại được sau/, results: 'Kết quả', found: 'Trận đấu hạng. Tự bắt đầu, không cần bấm.',
  },
  en: {
    arena: 'Arena', tower: 'Infinite Tower', records: 'Records', boards: 'Leaderboard', board: 'Board', kind: 'Ranked', seek: 'Find a ranked match', searching: /Searching for a ranked match/,
    title: 'Brook', fist: 'Brawler', mine: /Show my place/, before: 'Places 26 to 50', rated: 'Rating', leave: 'Call it off', locked: /You can search again in/, results: 'Results', found: 'Ranked match. It begins by itself.',
  },
};
const small = { width: 844, height: 390, touch: true };
let last;
/** Nothing on the page is cut off to the side, and what is pressed is large enough for a finger. */
const faults = (selector) => {
  const page = document.querySelector(selector),
    out = [];
  for (const e of page.querySelectorAll('*')) {
    const r = e.getBoundingClientRect(),
      { overflowX, textOverflow } = getComputedStyle(e);
    // The heading of a page has always had a swash that reaches out of its box.
    // The row of groups moves along where they do not all fit, and fades out there (`data-beyond`).
    if (!r.width || !r.height || e.matches('.menu__title, .hub-groups[data-beyond]')) continue;
    if (e.scrollWidth > e.clientWidth + 1 && overflowX !== 'visible' && textOverflow !== 'ellipsis') out.push('cut: ' + (e.className.baseVal ?? e.className) + ' ' + e.textContent.slice(0, 40));
    if (e.matches('button, h2, h3, p, small, td, th, li') && (r.left < -2 || r.right > innerWidth + 2)) out.push('outside: ' + e.textContent.slice(0, 40));
  }
  return out;
};
const inSight = (selector) => {
  const e = document.querySelector(selector),
    { x, y, width, height } = e?.getBoundingClientRect() ?? {};
  return !!e && e.contains(document.elementFromPoint(x + width / 4, y + height / 2));
};
const fits = async (p, selector) => assert.deepEqual(await p.page.evaluate(faults, selector), [], selector + ' for ' + p.name);

async function enter(name, language, points, how = {}, calling = 'sword') {
  const acc = await f.server.create(name, { area: 'shore', auto: false }, ['lake', 'ferry']);
  await ask('UPDATE world_character SET hero=hero || $2::jsonb WHERE id=$1', acc.id, JSON.stringify({ linked: true, xp: 6000, owned: ['reed', 'sun', 'mist'], calling }));
  await ask('INSERT INTO world_identity(issuer,subject,owner) VALUES ($1,$2,$3)', provider.settings.WORLD_OIDC_ISSUER, name, acc.id);
  // The browser is signed in, as the provider would have left it.
  await ask('INSERT INTO world_account(id,issuer,subject,fighter) VALUES (gen_random_uuid(),$1,$2,$3)', provider.settings.WORLD_OIDC_ISSUER, name, acc.id);
  await ask("INSERT INTO world_device(id,owner,session_hash,label) SELECT gen_random_uuid(),id,session_key,'Web' FROM world_character WHERE id=$1", acc.id);
  await ask('UPDATE world_character SET session_key=gen_random_uuid()::text WHERE id=$1', acc.id);
  for (const [board, n] of [['all', points], [calling, points - 12]])
    await ask('INSERT INTO world_rank(fighter,term,board,rating,played,won,drawn) VALUES ($1,0,$2,$3,7,4,1)', acc.id, board, n);
  const prepare = async (page) => {
    await page.addInitScript((language) => {
      if (location.protocol !== 'http:') return;
      localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen: { autoSlash: false, language } }));
      sessionStorage.setItem('hon-kiem.try', 'hub,languages');
    }, language);
    // The boards of all modes are on one page, and it opens on the one of the Tower.
    await page.route('**/api/scores*', (route) => route.fulfill({ json: { span: 'all', rows: [], total: 0 } }));
  };
  const p = await f.play(undefined, { ...how, prepare });
  await p.context.addCookies([{ name: 'hk_world', value: acc.cookie.split('=')[1], domain: '127.0.0.1', path: '/world', httpOnly: true, sameSite: 'Strict' }]);
  // For the whole visit: the lobby goes on asking for the leaderboard, which there is none of here, for up to a minute.
  p.lobby = p.board = true;
  await p.page.goto(f.origin + '/?try=hub,languages');
  await p.page.locator('.lobby__who .laurel').waitFor();
  const w = words[language];
  Object.assign(p, { name, acc, w, language, how });
  p.page.setDefaultTimeout(15000);
  p.button = (label) => p.page.getByRole('button', { name: label, exact: typeof label === 'string' });
  p.press = (label) => (how.touch ? p.button(label).first().tap() : p.button(label).first().click());
  p.sees = (text) => p.page.getByText(text).filter({ visible: true }).first().waitFor();
  p.shot2 = async (what) => {
    await p.page.waitForTimeout(700);
    await p.shot(`ranked-${what}-${language}${how.touch ? '-small' : ''}`);
  };
  /** On a computer and on a phone that lies on its side, and as it was afterwards. */
  p.both = async (what, selector) => {
    const { width, height } = p.page.viewportSize();
    await p.page.evaluate(() => document.fullscreenElement && document.exitFullscreen());
    for (const [name, size] of [['wide', { width: 1280, height: 720 }], ['small', small]]) {
      await p.page.setViewportSize({ width: size.width, height: size.height });
      await p.page.waitForTimeout(700);
      await fits(p, selector);
      await p.shot(`ranked-${what}-${language}-${name}`);
    }
    await p.page.setViewportSize({ width, height });
    await p.page.waitForTimeout(300);
  };
  return (last = p);
}
/** The page of the arena, whether it is open already or not. */
async function opens(p) {
  if (await p.page.locator('.result').isVisible()) await p.press(p.w.arena);
  else if (!(await p.page.locator('.world-panel').isVisible())) await p.page.locator('.hub-map').click();
  await p.button(p.w.board).waitFor();
}
/** From the lobby into the arena. */
async function arrives(p) {
  const go = (what) => (p.how.touch ? what.tap() : what.click());
  await go(p.page.locator('.lobby__modes').getByRole('button', { name: new RegExp('^' + p.w.arena) }));
  await go(p.page.locator('.lobby .button--primary'));
  await p.page.locator('.world .vitals').waitFor();
  await until(() => p.frame?.arena && p.arena, 'the arena', 60000);
}
const matches = async () => (await ask('SELECT detail FROM world_match ORDER BY at')).rows.map((r) => r.detail);

try {
  // --- Sixty others on the boards ------------------------------------------------------------------------------------
  await ask(`WITH c AS (INSERT INTO world_character(id,session_key,hero,place)
      SELECT gen_random_uuid(),gen_random_uuid()::text,jsonb_build_object('name',(ARRAY['Hoài An','Nguyễn Hoàng Phúc','Mộc Lan','Đông','Tuyết Nhi','Bách Thảo'])[1+i%6]||' '||i,
        'xp',900,'ash',0,'calling',(ARRAY['sword','fist','seal'])[1+i%3]),'{}' FROM generate_series(1,60) i RETURNING id,hero)
    INSERT INTO world_rank SELECT id,0,b,1580-9*split_part(reverse(split_part(reverse(hero->>'name'),' ',1)),' ',1)::int,14,8,2,now()
      FROM c, LATERAL (VALUES ('all'),(hero->>'calling')) v(b)`);

  // --- The portrait in the lobby, and the board in the pages of the hub ----------------------------------------------
  const a = await enter('Nguyễn Hoàng Phúc', 'en', 1093);
  await a.shot2('lobby');
  for (const [width, height] of [[320, 568], [390, 844], [568, 320]]) {
    await a.page.setViewportSize({ width, height });
    await a.page.waitForTimeout(500);
    await fits(a, '.lobby');
    const side = await a.page.locator('.lobby__side').evaluate((e) => [e.scrollWidth - e.clientWidth, e.scrollHeight - e.clientHeight]);
    assert.ok(side.every((n) => n <= 1), 'the lobby scrolls at ' + width + ': ' + side);
    await a.shot('ranked-lobby-' + width);
  }
  await a.page.setViewportSize({ width: 1280, height: 720 });
  assert.match(await a.page.locator('.lobby__who').innerText(), new RegExp(a.w.title));
  await a.page.locator('.lobby__groups').getByRole('button', { name: a.w.records }).click();
  await a.page.locator('.page-tabs').getByRole('button', { name: a.w.boards, exact: true }).click();
  await a.page.locator('.page-tabs').getByRole('button', { name: a.w.arena, exact: true }).click();
  await a.page.locator('.ranks__table').waitFor();
  await fits(a, '.tower-page');
  await a.shot2('hub');
  await a.page.setViewportSize({ width: small.width, height: small.height });
  await fits(a, '.tower-page');
  await a.shot2('hub-lying');
  await a.page.setViewportSize({ width: 390, height: 844 });
  await fits(a, '.tower-page');
  await a.shot2('hub-upright');
  await a.page.setViewportSize({ width: 1280, height: 720 });
  await a.page.keyboard.press('Escape');
  await arrives(a);
  const b = await enter('Đông', 'vi', 1112, small, 'fist');
  await b.shot2('lobby');
  await arrives(b);

  // --- What the match would count for --------------------------------------------------------------------------------
  for (const p of [a, b]) {
    await opens(p);
    await p.press(p.w.kind);
    await until(() => p.arena.standing, 'the standing');
    await p.button(p.w.seek).waitFor();
    await p.both('page', '.world-panel');
    await p.press(p.w.board);
    await p.page.locator('.ranks__table').waitFor();
    await p.page.locator('.ranks__table tfoot').waitFor();
    await p.both('board', '.world-panel');
    await p.press(p.w.mine);
    await p.page.locator('.ranks__table tbody [data-you]').waitFor();
    await until(() => p.page.evaluate(inSight, '.ranks__table tbody [data-you] th'), 'the own line in sight');
    await p.shot2('board-mine');
    await p.press(p.w.before);
    await until(() => p.page.evaluate(inSight, '.ranks__table tbody tr:first-child th'), 'the beginning of the page before');
    assert.equal(await p.page.locator('.ranks__table tbody .ranks__place').first().innerText(), '26');
    await p.press(p.w.fist);
    await until(async () => (await p.page.locator('.ranks__table tbody tr').count()) < 25, 'the board of a class');
    await p.shot2('board-class');
  }
  assert.equal((await ask('SELECT count(*)::int AS n FROM world_rank_match')).rows[0].n, 0);

  // --- They search, and find each other ------------------------------------------------------------------------------
  const seek = async (p) => {
    await opens(p);
    await p.press(p.how.touch ? 'Giao đấu' : 'Fights');
    await p.press(p.w.seek);
  };
  await seek(a);
  await a.sees(a.w.searching);
  await a.shot2('search');
  await seek(b);
  await until(() => a.frame.duel && b.frame.duel && a.arena.match, 'match', 20000);
  assert.equal(a.arena.match.ranked, true);
  await a.sees(a.w.found);
  await a.page.locator('.bout-gear').waitFor();
  await a.shot('ranked-found-en');
  await b.shot('ranked-found-vi-small');
  await until(() => !a.frame.duel?.count, 'the first round', 20000);

  // --- It is played, and the page says what it has changed -----------------------------------------------------------
  // Whoever has not even dashed once in the first round has not taken part.
  await Promise.all([a, b].map((p) => p.page.keyboard.press('Space', { delay: 80 })));
  await until(() => !a.frame.duel && a.arena.last && b.arena.last, 'the end', 60000);
  await until(async () => (await matches()).length === 1, 'the match in the database');
  for (const p of [a, b]) {
    await p.page.locator('.result__points').first().waitFor();
    await p.both('result', '.result');
  }
  // Whoever reads it on a small screen held upright has all of it as well.
  const [m] = await matches();
  assert.equal(m.ranked, true);
  assert.equal((await ask('SELECT count(*)::int AS n FROM world_rank_match WHERE why IS NULL')).rows[0].n, 2);
  assert.equal(a.hero.journey.record.last[0].ranked.from, 1093);
  await until(() => a.arena.standing?.played === 8, 'the new standing');
  for (const [width, height] of [[667, 375], [390, 844]]) {
    await b.page.evaluate(() => document.fullscreenElement && document.exitFullscreen());
    await b.page.setViewportSize({ width, height });
    await b.page.waitForTimeout(500);
    await fits(b, '.result');
    await b.shot(`ranked-result-${width}`);
  }
  await b.page.setViewportSize({ width: small.width, height: small.height });

  // --- The other one does nothing at all in the next one -------------------------------------------------------------
  const again = async () => {
    await until(() => [a, b].every((p) => !(p.hero.journey.record.protection > Date.now())), 'rest', 20000);
    await seek(a);
    await seek(b);
    await until(() => a.frame.duel?.count && a.arena.match, 'another match', 20000);
  };
  await again();
  await until(() => !a.frame.duel?.count, 'the first round', 20000);
  await a.page.keyboard.press('Space', { delay: 80 });
  await until(() => !a.frame.duel && a.arena.last && b.arena.last, 'the end', 60000);
  await until(async () => (await matches()).length === 2, 'the match in the database');
  const [, given] = await matches();
  assert.deepEqual([given.forfeited, given.idle, given.rounds], [b.me, true, []]);
  await until(() => a.arena.standing?.played === 9 && b.arena.standing?.until, 'the wait of whoever has done nothing');
  for (const [p, texts] of [
    [a, ['Đông did nothing in the first round. That counts as leaving.', 'Your title: River. No ash, because no round was fought to its end. A rematch is unranked.']],
    [b, ['Bạn không làm gì suốt hiệp một, nên tính là rời trận.', 'Không có tro, vì bạn đã rời trận. Đấu lại là trận thường.']],
  ]) {
    for (const text of texts) await p.sees(text);
    await p.both('idle', '.result');
  }
  await opens(b);
  await b.sees(b.w.locked);
  await b.shot2('idle-locked');
  // A day later, and through the door once more, he may again.
  await ask("UPDATE world_rank_match SET at=at-interval '25 hours' WHERE left_it");
  await b.press('Rời Võ Đài');
  await until(() => b.frame && !b.frame.arena, 'the way out', 20000);
  if (!(await b.page.locator('.world-panel').isVisible())) await b.page.locator('.hub-map').click();
  await b.press('Đồng hành');
  await b.press('Vào Võ Đài');
  await until(() => b.frame?.arena && b.arena?.standing && !b.arena.standing.until, 'the way back in', 20000);
  await opens(b);
  await b.press(b.w.kind);

  // --- One leaves the next one before it has begun, and has to wait ---------------------------------------------------
  await again();
  // The page he searched from goes away by itself. Until then the key would only close it.
  await a.page.locator('.world-panel').waitFor({ state: 'hidden' });
  await a.page.keyboard.press('Escape');
  await a.press('This match');
  await a.press(a.w.leave);
  await a.sees('If you leave, you cannot search for a ranked match for 2 minutes.');
  await a.shot('ranked-leave-en');
  await a.press(a.w.leave);
  await until(() => !a.frame.duel && a.arena.standing?.until, 'the lock');
  await until(() => b.arena.search?.ranked, 'the other one searches on');
  await opens(a);
  await a.sees(a.w.locked);
  assert.ok(await a.button(a.w.seek).isDisabled());
  const rest = () => a.page.getByText(a.w.locked).innerText(),
    first = await rest();
  await until(async () => (await rest()) !== first, 'the wait that runs down', 5000);
  await a.shot2('locked');
  assert.equal((await matches()).length, 2);
  await a.press(a.w.results);
  await a.shot2('record');

  // --- What an operator reads afterwards ------------------------------------------------------------------------------
  const books = await checkWallets(f.db.connection);
  assert.deepEqual([books.unbalanced, books.wrongReceipts], [false, 0]);
  const said = judge(await readMatches(f.db.connection));
  assert.deepEqual([said.duels.matches, said.duels.medianSeconds], [2, 'chưa đủ số liệu']);
  console.log(JSON.stringify({ books, duels: said.duels }));
} catch (e) {
  if (last) console.log(last.name, last.messages.slice(-5), JSON.stringify(last.arena)?.slice(0, 600));
  if (last) await last.shot('ranked-error').catch(() => {});
  throw e;
} finally {
  await f.stop();
  provider.close();
}
