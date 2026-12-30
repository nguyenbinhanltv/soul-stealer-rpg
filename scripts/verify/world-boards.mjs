/** The page of the boards, on a computer and on a phone, in both languages: everybody by tu vi, the times of a dungeon and,
 * with the hub, the leaderboard of the Tower. Pictures go into artifacts/world-play. Needs `pnpm build:world` and
 * `pnpm build:world:web`. */
import { strict as assert } from 'node:assert';
import { serve, temporaryDatabase, until } from './world-fixture.mjs';
import { launch } from './world-browser.mjs';

process.env.HK_TRY = 'languages,hub';
const sizes = [
  ['desk', { width: 1280, height: 720 }],
  ['phone', { width: 844, height: 390, touch: true }],
];
const words = {
  vi: { boards: 'Bảng xếp hạng', records: 'Ghi chép', dungeons: 'Phụ bản', four: '4 người', hard: 'Hiểm', tower: 'Tháp Vô Hạn', more: 'và 1 người khác' },
  en: { boards: 'Leaderboard', records: 'Records', dungeons: 'Dungeons', four: '4 people', hard: 'Perilous', tower: 'Infinite Tower', more: 'and 1 more' },
};
const db = await temporaryDatabase();
const before = await serve(db, { features: 'all' });
const names = ['Nguyễn Hoàng Bách', 'Trúc Quỳnh', 'Lục Vân Tiên', 'Đỗ Thị Ánh Nguyệt', 'Khánh', 'Yến', 'Phạm Ngũ Lão', 'Mai'];
const others = [];
for (const name of names) others.push(await before.create(name));
const readers = [];
for (const [size] of sizes) readers.push(await before.create('Người đọc ' + size));
await before.stop();
const { connection: sql } = db;
for (const [i, { id }] of [...others, ...readers].entries())
  await sql.query(
    `UPDATE world_character SET hero=jsonb_set(hero || jsonb_build_object('xp',$2::int,'quests',jsonb_build_array('warden','kiln','palace')),'{journey,book,passed}',to_jsonb($3::int)) WHERE id=$1`,
    [id, i < others.length ? Math.round(182000 / (i + 1) ** 1.7) + 7 : 120 + i, Math.max(0, 6 - i)],
  );
// So many stand between the first and those who read that each of them has a line of his own below.
await sql.query(
  `INSERT INTO world_character(id,session_key,hero,place)
   SELECT gen_random_uuid(),'x'||n,jsonb_build_object('name','Lữ khách '||n,'xp',4200+n,'ash',0),'{}' FROM generate_series(1,60) n`,
);
const time = (kind, hard, party, people, seconds, days) =>
  sql.query(
    `INSERT INTO world_board_time(kind,hard,people,who,party,ticks,at) VALUES ($1,$2,$3,gen_random_uuid()::text,$4,$5,now()-$6*interval '1 day')`,
    [kind, hard, people, party.map((p) => p.id), Math.round(seconds * 60), days],
  );
await time('kiln', false, [others[1]], 1, 262.4, 3);
await time('kiln', false, [others[4]], 1, 301.9, 1);
for (const [i, reader] of readers.entries()) await time('kiln', false, [reader], 1, 420 + i, 0);
await time('kiln', true, others.slice(0, 4), 4, 198.2, 2);
// One of four has erased his fighter.
await time('kiln', true, others.slice(4, 7), 4, 204.7, 6);

const world = await launch({ database: db, features: 'all' });
try {
  for (const language of ['vi', 'en'])
    for (const [i, [size, screen]] of sizes.entries()) {
      const say = words[language];
      const player = await world.play(readers[i], {
        ...screen,
        prepare: async (page) => {
          await page.addInitScript((language) => {
            if (location.protocol === 'http:') localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen: { language } }));
          }, language);
          const rows = names.map((name, n) => ({ place: n + 1, name, wave: 40 - 3 * n, points: 91000 - 7000 * n, kills: 900 - 60 * n, time: 1900 - 90 * n, at: Date.now() - n * 86400000 }));
          await page.route('**/api/scores*', (route) => route.fulfill({ json: { span: 'all', rows, total: rows.length } }));
        },
      });
      const { page } = player,
        panel = page.locator('.menu.hub-sheet'),
        press = (name, within = panel) => within.getByRole('button', { name, exact: true }).first().click();
      const shot = async (name) => {
        // Nothing runs out to the side, and no two cells lie on each other.
        const wide = await panel.evaluate((menu) => {
          const list = menu.querySelector('.settings__list');
          return [list.scrollWidth - list.clientWidth, ...[...menu.querySelectorAll('.boards tr')].map((row) => Math.max(...[...row.children].slice(1).map((cell, n) => row.children[n].getBoundingClientRect().right - cell.getBoundingClientRect().left)))];
        });
        assert(wide.every((n) => n <= 1), name + ' does not fit: ' + wide);
        await player.shot('boards-' + size + '-' + language + '-' + name);
      };
      // The board is written with the first minute of the server.
      await until(async () => (await (await page.request.get(world.origin + '/world/boards?of=realm')).json()).total === 70, 'The board is not written', 20000);
      await page.locator('.rank__name').click();
      await press(say.records);
      await press(say.boards);
      await panel.locator('.boards tbody tr').nth(49).waitFor();
      assert.equal(await panel.locator('.boards tfoot').count(), 1, 'The own line is missing');
      await shot('realm');
      await press(say.dungeons);
      await panel.locator('.boards tbody tr').nth(2).waitFor();
      await shot('alone');
      await press(say.hard);
      await press(say.four);
      await panel.getByText(say.more).waitFor();
      await shot('party');
      player.board = true;
      await press(say.tower);
      await panel.getByText('91', { exact: false }).first().waitFor();
      await shot('tower');
      await player.context.close();
    }
} finally {
  await world.stop();
}
