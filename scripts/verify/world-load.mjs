/** Real clock, real sockets, isolated Postgres. Use --seconds=1800 --repeat=3 for a full ladder. */
import { strict as assert } from 'node:assert';
import { mkdirSync, appendFileSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { docker, serve, temporaryDatabase } from './world-fixture.mjs';
import { auditRewards, failures } from './world-limits.mjs';
import { camps, places } from '../../src/world/shore.ts';
import { radius, read, drive } from './world-bots.mjs';

const { values } = parseArgs({
  options: {
    seconds: { type: 'string', default: '150' },
    image: { type: 'string' },
    repeat: { type: 'string', default: '1' },
    levels: { type: 'string', default: '2,5,10,20,30' },
    sites: { type: 'string', default: 'field,gate' },
    log: { type: 'string', default: 'load-' + Date.now() },
    bundle: { type: 'string', default: 'artifacts/world/main.mjs' },
  },
});
const seconds = Number(values.seconds),
  repeats = Number(values.repeat);
const levels = values.levels.split(',').map(Number),
  sites = values.sites.split(',');
assert(Number.isInteger(seconds) && seconds >= 5 && Number.isInteger(repeats) && repeats > 0);
assert(levels.every((k) => Number.isSafeInteger(k) && k >= 1 && k <= 30) && sites.every((s) => ['field', 'gate'].includes(s)));
assert(/^[A-Za-z0-9_-]+$/.test(values.log));
mkdirSync('artifacts/world-load', { recursive: true });
const path = 'artifacts/world-load/' + values.log + '.jsonl';
// Pin before creating the first database. Failed setup must also break a streak.
const imageId = values.image ? docker('image', 'inspect', '--format', '{{.Id}}', values.image) : undefined;
const bundle = imageId
  ? docker('run', '--rm', '--read-only', '--network', 'none', '--entrypoint', 'sha256sum', imageId, 'world.mjs').slice(0, 16)
  : createHash('sha256').update(readFileSync(values.bundle)).digest('hex').slice(0, 16);
const pct = (a, p = 0.95) => (a.length ? [...a].sort((x, y) => x - y)[Math.ceil(a.length * p) - 1] : 0);
const round = (n) => Math.round(n * 100) / 100;
async function stage(db, site, n, run) {
  const server = await serve(db, { path: values.bundle, image: imageId });
  const bots = [];
  const confirmed = new Map();
  let timer, stats;
  try {
    if (imageId) assert.equal(server.bundle, bundle);
    const accounts = [];
    for (let i = 0; i < n; i++)
      accounts.push(
        await server.create('S' + run + '-' + i, radius(site === 'gate' ? places.gate : camps[i % camps.length], i * 2.4, 2.4), [
          'bamboo',
          'bridge',
        ]),
      );
    for (const [i, a] of accounts.entries()) {
      const seen = [];
      confirmed.set(a.id, seen);
      const bot = await server.connect(a, (b, m) => {
        read(b, m);
        if (!stats && m.op === 'hero') {
          const { version, xp, ash } = m.hero;
          seen.push({ version, xp, ash });
        }
      });
      Object.assign(bot, { camp: i % camps.length, upload: [], download: [] });
      bots.push(bot);
    }
    timer = setInterval(() => bots.forEach((b, i) => drive(b, i, site)), 50);
    const start = performance.now();
    for (const b of bots) b.up = b.down = 0;
    const metrics = [];
    const clockEvents = [];
    let last = start,
      pending,
      failure,
      maxDriverLag = 0;
    for (let s = 1; s <= seconds; s++) {
      await wait(Math.max(0, start + 1000 * s - performance.now()));
      if (failure) throw failure;
      if (db.error) throw db.error;
      const now = performance.now();
      maxDriverLag = Math.max(maxDriverLag, now - start - s * 1000);
      for (const b of bots) {
        if (b.error) throw b.error;
        assert.equal(b.ws.readyState, 1, 'Dropped socket');
        b.download.push(Math.round((1000 * b.down) / (now - last)));
        b.upload.push(Math.round((1000 * b.up) / (now - last)));
        b.up = b.down = 0;
      }
      last = now;
      // Poll every second once both workers have published their first stats.
      if (s >= 5) {
        if (pending) await pending;
        if (failure) throw failure;
        pending = server.metrics().then(
          (m) => {
            // Keep a short trail of new high-water marks. Lake stays empty in
            // this fixture, so its clock helps identify shared scheduling stalls.
            const prior = metrics.at(-1)?.regions.shore;
            const { shore, lake } = m.regions;
            if (
              shore.backlog > Math.max(2, prior?.backlog ?? 0) ||
              shore.overrunStreak > Math.max(2, prior?.overrunStreak ?? 0) ||
              shore.missed > (prior?.missed ?? 0)
            ) {
              clockEvents.push({
                second: s,
                shore: shore.backlog,
                lake: lake.backlog,
                overrunStreak: shore.overrunStreak,
                missed: shore.missed,
                tickMax: shore.duration.max,
                cpu: round(m.cpu + shore.cpu + lake.cpu),
                driverLag: round(now - start - s * 1000),
              });
            }
            metrics.push(m);
          },
          (error) => {
            failure = error;
          },
        );
      }
      if (s % 300 === 0)
        console.log(
          new Date().toISOString(),
          site,
          n,
          run,
          s,
          's',
          bots.reduce((a, b) => a + b.receipts, 0),
          'receipts',
        );
    }
    await pending;
    if (failure) throw failure;
    const m = metrics.at(-1);
    assert.equal(m.population, n);
    assert.equal(m.restarts.shore + m.restarts.lake, 0);
    const region = m.regions.shore;
    assert(region.duration?.count > 0 && m.dispatch?.count > 0, 'Build the current world server before measuring');
    stats = {
      at: new Date().toISOString(),
      site,
      n,
      run,
      seconds,
      driverLag: round(maxDriverLag),
      bundle,
      image: values.image,
      imageId,
      down50: Math.max(...bots.map((b) => pct(b.download, 0.5))),
      down: Math.max(...bots.map((b) => pct(b.download))),
      down99: Math.max(...bots.map((b) => pct(b.download, 0.99))),
      up50: Math.max(...bots.map((b) => pct(b.upload, 0.5))),
      up: Math.max(...bots.map((b) => pct(b.upload))),
      up99: Math.max(...bots.map((b) => pct(b.upload, 0.99))),
      peakDown: Math.max(...bots.map((b) => Math.max(...b.download))),
      tick50: region.duration.p50,
      tick95: region.duration.p95,
      tick99: region.duration.p99,
      tickMax: region.duration.max,
      ticks: region.duration.count,
      backlog: region.backlog,
      missed: region.missed,
      overrunStreak: region.overrunStreak,
      clockEvents,
      limitedSamples: metrics.filter((m) => m.limited.shore).length,
      worstRolling95: round(Math.max(...metrics.map((m) => m.tickP95))),
      worstRolling99: round(Math.max(...metrics.map((m) => m.tickP99))),
      queue50: m.dispatch.p50,
      queue: m.dispatch.p95,
      queue99: m.dispatch.p99,
      queueMax: m.dispatch.max,
      commit50: m.receipts.p50,
      commit: m.receipts.p95,
      commit99: m.receipts.p99,
      commitMax: m.receipts.max,
      paid: m.receipts.count,
      dbPeak95: Math.max(...metrics.map((m) => m.commitP95)),
      cpu: pct(metrics.map((m) => m.regions.shore.cpu + m.regions.lake.cpu + m.cpu)),
      rss: round(Math.max(...metrics.map((m) => m.rss)) / 1048576),
      rate: round(
        pct(
          metrics.map((m) => m.regions.shore.rate),
          0.05,
        ),
      ),
      minFrames: Math.min(...bots.map((b) => b.frames)),
      combat: round(bots.reduce((n, b) => n + b.combat, 0) / bots.reduce((n, b) => n + b.frames, 0)),
      receipts: bots.reduce((n, b) => n + b.receipts, 0),
      hits: bots.reduce((n, b) => n + b.hits, 0),
      joins: bots.reduce((n, b) => n + b.epochs, 0),
    };
  } finally {
    clearInterval(timer);
    for (const b of bots) b.ws.close();
    await server.stop();
  }
  // Read only after the gateway has flushed its last writes. Keep identifiers
  // in memory and emit aggregate counts only.
  const { rows } = await db.connection.query(`SELECT c.id, (c.hero->>'xp')::int AS xp,
    (c.hero->>'ash')::int AS ash, (c.hero->>'version')::int AS version,
    COALESCE(json_agg(json_build_object('revision', r.revision, 'source', r.source,
      'command', r.command, 'xp', r.xp, 'ash', r.ash) ORDER BY r.revision)
      FILTER (WHERE r.character_id IS NOT NULL), '[]'::json) AS ledger
    FROM world_character c LEFT JOIN world_receipt r ON r.character_id=c.id GROUP BY c.id`);
  stats.rewards = auditRewards(rows, confirmed);
  stats.reasons = failures(stats);
  stats.pass = stats.reasons.length === 0;
  return stats;
}
for (let run = 1; run <= repeats; run++)
  for (const n of levels)
    for (const site of sites) {
      let result;
      try {
        const db = await temporaryDatabase({ withServer: !!imageId });
        try {
          result = await stage(db, site, n, run);
        } finally {
          await db.dispose();
        }
      } catch (error) {
        // A crash, a partial trial or a failed drain cannot count as a pass.
        result = {
          ...result,
          at: new Date().toISOString(),
          site,
          n,
          run,
          seconds,
          bundle,
          image: values.image,
          imageId,
          pass: false,
          reasons: [...(result?.reasons ?? []), 'interrupted'],
        };
        console.error(error.name, error.message.split('\n')[0]);
      }
      appendFileSync(path, JSON.stringify(result) + '\n');
      console.log(result);
      if (!result.pass) process.exitCode = 1;
    }
