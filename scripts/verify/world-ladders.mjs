/** The profile, the page of the boards and the tasks of the day, as the lobby, the open world and the arena show them, on a
 * computer and on a phone, in both languages. Then the same in the lobby with everything closed, and with no server at all,
 * the profile in the open world on a device that has never been in the lobby, and the end of a day while the server is away.
 * Pictures go into artifacts/world-play. Needs `pnpm build:world` and `pnpm build:world:web`. */
import assert from 'node:assert/strict';
import { launch } from './world-browser.mjs';
import { serve, temporaryDatabase, until } from './world-fixture.mjs';
import { startProvider } from './world-provider.mjs';
import { has } from './world-sets.mjs';

const sizes = [
  ['desk', { width: 1280, height: 720 }],
  ['phone', { width: 844, height: 390, touch: true }],
];
const words = {
  vi: { records: 'Ghi chép', character: 'Nhân vật', boards: 'Bảng xếp hạng', profile: 'Hồ sơ', tower: 'Tháp Vô Hạn', realm: 'Võ cảnh', dungeons: 'Phụ bản', arena: 'Võ Đài', enter: 'Vào Võ Đài', tasks: 'Việc trong ngày', training: 'Rèn luyện', waits: /^\d+ tro chờ nhận$/, take: /^Nhận \d+ tro$/, taken: 'Đã nhận', noFighter: 'Cần có nhân vật ở Thế Giới Mở.', floor: 'Tầng 14', unreached: 'Chưa nối được máy chủ', away: /Chưa nối được máy chủ/ },
  en: { records: 'Records', character: 'Character', boards: 'Leaderboard', profile: 'Profile', tower: 'Infinite Tower', realm: 'Realm', dungeons: 'Dungeons', arena: 'Arena', enter: 'Enter the Arena', tasks: 'Tasks of the day', training: 'Training', waits: /^\d+ ash to collect$/, take: /^Collect \d+ ash$/, taken: 'Collected', noFighter: 'This needs a character in the Open World.', floor: 'Floor 14', unreached: 'Server out of reach', away: /Cannot reach the server/ },
};
/** Without ranked matches the arena has no ladder: two bars in the profile, and one line in place of the table. */
const own = 'all,account,tower',
  ranked = has('ranked', own),
  bars = ranked ? 3 : 2,
  table = ranked ? '.hub-page .ranks__table' : '.hub-page .ladder__note';
const only = process.argv.includes('--language') ? [process.argv[process.argv.indexOf('--language') + 1]] : ['vi', 'en'];

const provider = await startProvider(),
  db = await temporaryDatabase(),
  issuer = provider.settings.WORLD_OIDC_ISSUER,
  ask = (text, ...values) => db.connection.query(text, values);
// They have to be there before the server that is looked at starts, or their realms come on the board a minute later.
const before = await serve(db, { features: own, provider: provider.settings });
const fighters = {};
const climbed = { record: { wave: 14, points: 5200, time: 640 }, proven: null, rushes: {}, foes: {}, blades: { slash: 0, pierce: 0, crush: 0 }, duels: {}, school: { xp: 0, bestWave: 0, presets: [] }, builds: [], manual: [0, 0, 0, 0], days: [], medals: [] };
for (const language of only)
  for (const [size] of sizes) {
    const acc = (fighters[language + size] = await before.create({ vi: 'Nguyễn Hoàng ', en: 'Đỗ Thị Ánh ' }[language] + (size === 'desk' ? 1 : 2)));
    await ask(
      `UPDATE world_character SET hero=jsonb_set(hero || $2::jsonb,'{journey,book,passed}','1') WHERE id=$1`,
      acc.id,
      JSON.stringify({ linked: true, xp: 14860, quests: ['lake', 'ferry', 'warden', 'kiln', 'palace'], calling: size === 'desk' ? 'sword' : 'fist' }),
    );
    await ask('INSERT INTO world_identity(issuer,subject,owner) VALUES ($1,$2,$3)', issuer, acc.id, acc.id);
    await ask('INSERT INTO world_account(id,issuer,subject,fighter) VALUES (gen_random_uuid(),$1,$2,$3)', issuer, acc.id, acc.id);
    await ask('INSERT INTO world_tower(account,version,profile) SELECT id,1,$2 FROM world_account WHERE fighter=$1', acc.id, climbed);
    await ask("INSERT INTO world_device(id,owner,session_hash,label) SELECT gen_random_uuid(),id,session_key,'Web' FROM world_character WHERE id=$1", acc.id);
    await ask('UPDATE world_character SET session_key=gen_random_uuid()::text WHERE id=$1', acc.id);
    await ask("INSERT INTO world_rank(fighter,term,board,rating,played,won,drawn) VALUES ($1,0,'all',1093,7,4,1)", acc.id);
    // Two runs of today: whatever the day asks for, something of it is done.
    for (const wave of [12, 4]) {
      await ask(
        `INSERT INTO world_receipt(character_id,source,command,message,revision,xp,ash) SELECT id,'tower/'||gen_random_uuid(),'tower:'||$2::int||':0','Tháp',
          (hero->>'version')::int+1,(hero->>'xp')::int,(hero->>'ash')::int FROM world_character WHERE id=$1`,
        acc.id,
        wave,
      );
      await ask("UPDATE world_character SET hero=hero||jsonb_build_object('version',(hero->>'version')::int+1) WHERE id=$1", acc.id);
    }
    await ask("INSERT INTO world_board_time(kind,hard,people,who,party,ticks,at) VALUES ('kiln',false,1,$1,$2,15300,now())", acc.id, [acc.id]);
  }
await before.stop();
await ask(`INSERT INTO world_character(id,session_key,hero,place)
  SELECT gen_random_uuid(),'x'||n,jsonb_build_object('name',(ARRAY['Hoài An','Mộc Lan','Đông','Tuyết Nhi','Bách Thảo'])[1+n%5]||' '||n,'xp',108000/n,'ash',0,'calling','fist','journey',
    jsonb_build_object('schema',1,'active',true,'features','[]'::jsonb,'book',jsonb_build_object('passed',CASE WHEN n=1 THEN 3 WHEN n<4 THEN 2 WHEN n<8 THEN 1 ELSE 0 END))),'{}' FROM generate_series(1,30) n`);

const f = await launch({ features: own, provider: provider.settings, database: db });
/** Nothing is cut off to the side, nothing lies outside the screen, and no two ladders lie on each other. */
const faults = (selector) => {
  const page = document.querySelector(selector),
    out = [];
  for (const e of page.querySelectorAll('*')) {
    const r = e.getBoundingClientRect(),
      { overflowX, textOverflow } = getComputedStyle(e);
    if (!r.width || !r.height || e.matches('.menu__title')) continue;
    if (e.scrollWidth > e.clientWidth + 1 && overflowX !== 'visible' && textOverflow !== 'ellipsis' && !e.matches('.hub-groups, .meter, .sr-only')) out.push('cut: ' + (e.className.baseVal ?? e.className) + ' ' + e.textContent.slice(0, 40));
    if (e.matches('button, h3, p, td, th, li') && !e.closest('.hub-groups') && (r.left < -2 || r.right > innerWidth + 2)) out.push('outside: ' + e.textContent.slice(0, 40));
  }
  // A realm is read at a glance: its name takes two lines at most.
  for (const cell of page.querySelectorAll('.boards tbody .ladder__time')) {
    const words = document.createRange();
    words.selectNodeContents(cell);
    const lines = new Set([...words.getClientRects()].map((r) => Math.round(r.top))).size;
    if (lines > 2) out.push(lines + ' lines: ' + cell.textContent);
  }
  return out;
};

async function visit(language, [size, screen], { signedIn = true, off = false, features, lobby = true } = {}) {
  const w = words[language];
  const p = await f.play(undefined, {
    ...screen,
    prepare: async (page) => {
      await page.addInitScript((language) => {
        if (location.protocol !== 'http:') return;
        localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen: { language } }));
        sessionStorage.setItem('hon-kiem.try', 'hub,languages,tower');
      }, language);
      const rows = Array.from({ length: 12 }, (_, n) => ({ place: n + 1, name: 'Lữ khách ' + (n + 1), wave: 40 - 3 * n, points: 91000 - 7000 * n, kills: 900 - 60 * n, time: 1900 - 90 * n, at: Date.now() - n * 86400000 }));
      await page.route('**/api/scores*', (route) => route.fulfill({ json: { span: 'all', rows, total: rows.length } }));
      if (features) await page.route('**/world/session', async (route) => {
        const answer = await route.fetch();
        await route.fulfill({ response: answer, json: features(await answer.json()) });
      });
    },
  });
  p.lobby = p.board = true;
  if (off) await p.page.route('**/world/**', (route) => route.abort());
  if (signedIn)
    await p.context.addCookies([{ name: 'hk_world', value: fighters[language + size].cookie.split('=')[1], domain: '127.0.0.1', path: '/world', httpOnly: true, sameSite: 'Strict' }]);
  await p.page.goto(f.origin + '/?try=hub,languages,tower' + (lobby ? '' : '&world'));
  await p.page.locator(lobby ? '.lobby .button--primary' : 'form .button--primary').waitFor();
  p.page.setDefaultTimeout(15000);
  p.w = w;
  p.press = (label, within = '.hub-page') => {
    const button = p.page.locator(within).getByRole('button', { name: label, exact: typeof label === 'string' }).filter({ visible: true }).first();
    return screen.touch ? button.tap() : button.click();
  };
  p.sees = (text) => p.page.locator('.hub-page').getByText(text).filter({ visible: true }).first().waitFor();
  p.picture = async (what) => {
    await p.page.waitForTimeout(500);
    assert.deepEqual(await p.page.evaluate(faults, '.hub-page'), [], what + ' for ' + language + ' on ' + size);
    await p.shot(`ladders-${what}-${language}-${size}`);
  };
  return p;
}
/** All boards, one after the other, on whatever page they are open. */
async function boards(p, where) {
  await p.press(p.w.tower);
  await p.page.locator('.hub-page .ladder__wave').first().waitFor();
  await p.picture(where + '-tower');
  await p.press(p.w.realm);
  await p.page.locator('.hub-page .boards tbody tr').first().waitFor();
  await p.picture(where + '-realm');
  await p.press(p.w.dungeons);
  await p.page.locator('.hub-page .boards tbody tr').first().waitFor();
  await p.picture(where + '-dungeons');
  await p.press(p.w.arena);
  await p.page.locator(table).waitFor();
  await p.picture(where + '-arena');
}

try {
  await until(async () => (await ask('SELECT count(*)::int AS n FROM world_board_realm')).rows[0].n > 30, 'the board of the realms', 90000, 500);
  for (const language of only)
    for (const size of sizes) {
      const p = await visit(language, size);
      await p.page.locator('.lobby__saves').getByText(p.w.waits).waitFor();
      await p.shot(`ladders-lobby-${language}-${size[0]}`);
      await p.press(p.w.character, '.lobby');
      await p.page.locator('.ladders__one .meter').nth(bars - 1).waitFor();
      await p.picture('lobby-profile');
      await p.press(p.w.records);
      await p.press(p.w.boards);
      await boards(p, 'lobby');
      // The tasks of the day. What they brought is fetched once and then says so everywhere.
      await p.press(p.w.training);
      await p.page.locator('.tasks__one').nth(2).waitFor();
      await p.picture('lobby-tasks');
      await p.press(p.w.take);
      await p.sees(p.w.taken);
      await p.picture('lobby-tasks-taken');
      // The open world, with the same two pages.
      await p.page.goto(f.origin + '/?world');
      await p.page.locator('form .button--primary').click();
      await p.page.locator('.world .vitals').waitFor();
      await p.page.locator('.rank__name').click();
      await p.press(p.w.profile);
      await p.page.locator('.ladders__one .meter').nth(bars - 1).waitFor();
      await p.picture('world-profile');
      await p.press(p.w.records);
      await p.press(p.w.boards);
      await boards(p, 'world');
      await p.press(p.w.character);
      await p.press(p.w.tasks);
      await p.sees(p.w.taken);
      await p.picture('world-tasks');
      // And in the arena, where the group of records has nothing else.
      await p.page.goto(f.origin + '/?world');
      await p.page.locator('form [data-to="arena"]').click();
      await p.page.locator('.world .vitals').waitFor();
      await until(() => p.frame?.arena, 'the arena', 60000);
      // Whoever comes in finds its page open.
      await p.page.locator('.hub-page').waitFor();
      await p.press(p.w.records);
      await p.page.locator(table).waitFor();
      await p.picture('arena-boards');
      await p.press(p.w.character);
      await p.press(p.w.tasks);
      await p.sees(p.w.taken);
      await p.press(p.w.character);
      await p.press(p.w.profile);
      await p.page.locator('.ladders__one .meter').nth(bars - 1).waitFor();
      await p.context.close();
    }
  for (const language of only) {
    // Signing in leads straight back into the open world, so the lobby may never have fetched the saves of this account.
    const p = await visit(language, sizes[0], { lobby: false });
    await p.page.locator('form .button--primary').click();
    await p.page.locator('.world .vitals').waitFor();
    await p.page.locator('.rank__name').click();
    await p.press(p.w.profile);
    await p.sees(p.w.floor);
    await p.picture('world-fresh-profile');
    await p.context.close();
    // The day is over and nobody answers. The page says so, and has the new tasks as soon as somebody does.
    const late = await visit(language, sizes[1]);
    let asked = 0;
    await late.page.route('**/world/tasks', async (route) => {
      if (++asked > 1 && asked < 4) return route.abort();
      const answer = await route.fetch(),
        view = await answer.json();
      await route.fulfill({ response: answer, json: asked === 1 ? { ...view, ends: 1 } : { ...view, tasks: view.tasks.map((task) => ({ ...task, done: 0, paid: undefined })) } });
    });
    await late.press(late.w.records, '.lobby');
    await late.press(late.w.training);
    await late.sees(late.w.unreached);
    assert.equal(await late.page.locator('.tasks__one').count(), 3);
    await late.picture('lobby-late-tasks');
    await late.page.locator('.tasks__one[data-done]').first().waitFor({ state: 'detached', timeout: 45000 });
    assert.equal(asked, 4);
    await late.context.close();
    // Nobody is signed in, the server has none of it, and there is no server.
    for (const [name, how] of [
      ['nobody', { signedIn: false }],
      ['closed', { features: ({ boards, ranked, tasks, ...rest }) => ({ ...rest, fighter: { ...rest.fighter, passed: undefined } }) }],
      ['away', { off: true }],
    ]) {
      const p = await visit(language, sizes[0], how);
      await p.press(p.w.character, '.lobby');
      await p.page.locator('.ladders__one').nth(2).waitFor();
      if (name === 'nobody') await p.sees(p.w.noFighter);
      if (name === 'away') await p.sees(p.w.away);
      await p.picture('lobby-' + name + '-profile');
      await p.press(p.w.records);
      await p.press(p.w.boards);
      await p.page.locator('.hub-page .ladder__wave').first().waitFor();
      await p.press(p.w.realm);
      await p.picture('lobby-' + name + '-realm');
      await p.context.close();
    }
  }
  console.log('The profile, the boards and the tasks, in ' + only.join(' and '));
} finally {
  await f.stop();
  provider.close();
}
