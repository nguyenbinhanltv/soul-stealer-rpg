import { expect, it } from 'vitest';
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { closeMatch } from '../../server/world/lanternWars';
import type { Match } from '../../src/world/versus';
import { isolated } from './isolated';

const script = new URL('../../scripts/verify/world-matches.mjs', import.meta.url),
  few = 'chưa đủ số liệu';
const { judge, rate } = await import(/* @vite-ignore */ script.href);
const start = Date.UTC(2026, 11, 28),
  hour = 3600000;
type Row = Match & { at: number };
const person = (n: number) => ({ id: String(n).padStart(8, '0') + '-0000-4000-8000-000000000000', name: 'Tên ' + n });
/** One duel between two people who meet nobody else, unless told otherwise. */
const duel = (n: number, over: Partial<Row> = {}): Row => ({
  id: randomUUID(),
  war: false,
  members: [person(2 * n), person(2 * n + 1)],
  blades: ['pierce', 'slash'],
  touch: [true, false],
  score: [300, 200],
  winner: 0,
  duration: 40,
  objectives: [0, 0],
  at: start + n * hour,
  ...over,
});
/** A hundred fair duels and everything that must stay out of the rates. */
const sample = () => [
  // Kinh Lôi against Nguyệt Đao, on a phone against a desktop: 36 of 60 won.
  ...Array.from({ length: 60 }, (_, n) => duel(n, { winner: n < 36 ? 0 : 1, duration: 20 + n })),
  // The same blade twice, a draw, devices or blades that are not known. The length still counts.
  ...Array.from({ length: 36 }, (_, i) => duel(60 + i, { blades: ['crush', 'crush'], touch: [null, true] })),
  duel(96, { winner: null }),
  duel(97, { blades: undefined, touch: undefined }),
  duel(98, { blades: ['crush', 'pierce'], touch: [false, false] }),
  duel(99, { blades: ['crush', 'pierce'], touch: [true, true], winner: 1 }),
  // Given up after ten seconds.
  ...Array.from({ length: 40 }, (_, i) =>
    duel(100 + i, { forfeited: person(2 * (100 + i)).id, winner: 1, duration: 10 }),
  ),
  // Two friends who take turns at winning, twenty times on one day.
  ...Array.from({ length: 20 }, (_, i) => duel(150, { winner: i % 2 ? 1 : 0, at: start + 150 * hour + i * 60000 })),
  // The same two guilds on six evenings, and another pair of guilds once.
  ...Array.from({ length: 7 }, (_, i) =>
    duel(0, {
      war: true,
      guilds: i < 6 ? [person(900).id, person(901).id] : [person(902).id, person(903).id],
      members: [1, 2, 3, 4].map(person),
      duration: 600,
      at: start + 160 * hour + i * 24 * hour,
    }),
  ),
];
it('gives an interval with every rate and says when there are too few matches', () => {
  expect(rate(29, 29)).toEqual({ matches: 29, wins: 29, percent: few });
  expect(rate(60, 100)).toEqual({ matches: 100, wins: 60, percent: 60, from: 50.2, to: 69.1 });
  expect(rate(30, 30)).toMatchObject({ percent: 100, from: 88.6, to: 100 });
  expect(judge([])).toMatchObject({ duels: { matches: 0, medianSeconds: few }, often: [] });
  const report = judge(Array.from({ length: 29 }, (_, n) => duel(n)));
  expect(report.duels).toMatchObject({ matches: 29, judged: 29, medianSeconds: few });
  for (const r of [...Object.values(report.duels.blades), report.duels.touchAgainstDesktop])
    expect(r).toMatchObject({ percent: few });
  expect(judge(Array.from({ length: 30 }, (_, n) => duel(n))).duels).toMatchObject({
    medianSeconds: 40,
    blades: { 'Kinh Lôi': { matches: 30, percent: 100, from: 88.6 }, 'Phá Sơn': { matches: 0, percent: few } },
  });
});
it('judges the blades by fair duels only and names the pairs who meet unusually often', () => {
  const { duels, wars, often } = judge(sample());
  expect(duels).toMatchObject({ matches: 160, forfeits: 40, draws: 1, judged: 101, medianSeconds: 40 });
  expect(duels.blades).toEqual({
    'Nguyệt Đao': { matches: 61, wins: 24, percent: 39.3, from: 28.1, to: 51.9 },
    'Kinh Lôi': { matches: 63, wins: 38, percent: 60.3, from: 48, to: 71.5 },
    'Phá Sơn': { matches: 2, wins: 1, percent: few },
  });
  expect(duels.touchAgainstDesktop).toMatchObject({ matches: 61, wins: 37 });
  expect(wars).toEqual({ matches: 7, forfeits: 0, draws: 0, medianSeconds: few });
  expect(often).toMatchObject([
    { ids: ['00000300', '00000301'], war: false, matches: 20, week: 20, wins: [10, 10], turns: 19, forfeits: 0, ranked: { own: 0, even: 0 } },
    { ids: ['00000900', '00000901'], war: true, matches: 6, week: 6, wins: [6, 0], turns: 0 },
  ]);
  // Five evenings over a longer time are nothing unusual.
  const rare = Array.from({ length: 9 }, (_, i) => duel(1, { at: start + i * 42 * hour }));
  expect(judge(rare).often).toEqual([]);
  const places = Array.from({ length: 6 }, (_, i) => duel(1, { at: start + i * hour, arena: true, ...(i && { ranked: true }), ...(i > 2 && { even: true }) }));
  expect(judge(places).often).toMatchObject([{ matches: 6, ranked: { own: 2, even: 3 } }]);
});
it('counts the matches of each ladder apart, and how many are still missing for the first season', () => {
  const sword = { callings: ['sword', 'fist'] } as const;
  const rows = [
    // At the old ring: a duel, and nothing of the arena.
    duel(0),
    ...[1, 2, 3].map((n) => duel(n, { arena: true, callings: [...sword.callings] })),
    duel(4, { arena: true, ranked: true, callings: ['fist', 'sword'] }),
    duel(5, { arena: true, even: true, callings: [...sword.callings] }),
    duel(6, { arena: true, even: true }),
    duel(7, { arena: true, even: true, ranked: true }),
    // Given up, and the same two a second time on one day.
    duel(8, { arena: true, even: true, ranked: true, forfeited: person(16).id }),
    duel(7, { arena: true, at: start + 7 * hour + 60000 }),
  ];
  const { duels, arena, ladders } = judge(rows);
  expect(duels).toMatchObject({ matches: 10, judged: 8 });
  expect(arena).toEqual({ matches: 9, judged: 7, enough: 30, missing: 23 });
  expect(ladders).toMatchObject({
    own: { plain: { matches: 4, judged: 3 }, ranked: { matches: 1, judged: 1 } },
    even: { plain: { matches: 2, judged: 2 }, ranked: { matches: 2, judged: 1 } },
  });
  // Between two different callings only. Nobody is told a share out of five matches.
  expect(ladders.own.callings).toEqual({
    'Võ phu': { matches: 4, wins: 1, percent: few },
    'Kiếm Sĩ': { matches: 4, wins: 3, percent: few },
    'Trận sư': { matches: 0, wins: 0, percent: few },
  });
  expect(ladders.even.callings).toMatchObject({ 'Kiếm Sĩ': { matches: 1, wins: 1 } });
  const full = judge(Array.from({ length: 31 }, (_, n) => duel(n, { arena: true }))).arena;
  expect(full).toMatchObject({ judged: 31, missing: 0 });
});
it.skipIf(!process.env.WORLD_TEST_DB)('reads the matches the game has stored without a name and without a change', () =>
  isolated(async (_current, _reopen, admin) => {
    const rows = sample();
    for (const { at, ...m } of rows) {
      await closeMatch(admin, m);
      await admin.query('UPDATE world_match SET at=$2 WHERE id=$1', [m.id, new Date(at)]);
    }
    const stored = async () => (await admin.query('SELECT * FROM world_match ORDER BY id')).rows,
      before = await stored();
    expect(before).toHaveLength(rows.length);
    const dsn = new URL(process.env.WORLD_TEST_DB!);
    const { rows: place } = await admin.query('SELECT current_schema() AS name');
    dsn.searchParams.set('options', '-c default_transaction_read_only=on -c search_path=' + place[0].name);
    const env = { ...process.env, WORLD_DB: dsn.href };
    const out = await new Promise<string>((done, fail) =>
      execFile(process.execPath, [fileURLToPath(script)], { env }, (error, text) =>
        error ? fail(error) : done(text),
      ),
    );
    expect(JSON.parse(out)).toEqual(JSON.parse(JSON.stringify(judge(rows))));
    expect(out).not.toMatch(/Tên|-0000-4000-/);
    expect(await stored()).toEqual(before);
  }),
);
