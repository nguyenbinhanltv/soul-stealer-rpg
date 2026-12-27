/** Local observation sheet for T12. No player identifier, browser storage or database access. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const size = 12;
const branches = ['focus', 'pursuit'];
const goals = ['xp', 'forge', 'gate', 'lake', 'warden', 'guide', 'collection', 'other'];
const exits = ['xp', 'ash', 'lost', 'forge', 'combat', 'technical', 'other'];
const day = () => ({ returned: null, trips: null, pin: null, changes: null, helped: null, ash: null, seals: null, next: null });
const route = () => ({
  level: null,
  players: null,
  seconds: null,
  xp: null,
  ash: null,
  wait: null,
  gatesMissed: null,
  late: null,
});
const skill = () => ({ before: null, after: null });

export function sheet() {
  return Array.from({ length: size }, (_, i) => ({
    slot: i + 1,
    routeFirst: i % 2 ? 'B' : 'A',
    skillFirst: branches[Math.floor(i / 2) % 2],
    first: { rootSec: null, forgeSec: null, stopped: null },
    A: route(),
    B: route(),
    focus: skill(),
    pursuit: skill(),
    chosen: null,
    explained: null,
    reused: null,
    day7: day(),
    day30: day(),
  }));
}

function requireField(ok, field) {
  if (!ok) throw Error('Kiểm tra lại ' + field);
}
const whole = (n) => Number.isSafeInteger(n) && n >= 0;
const yesNo = (v) => typeof v === 'boolean';
const present = (v) => v !== null;
const round = (v) => Math.round(v * 100) / 100;
function median(values) {
  const a = values.filter(present).sort((x, y) => x - y);
  if (!a.length) return null;
  const i = Math.floor(a.length / 2);
  return (a[i] + a[a.length - i - 1]) / 2;
}
function counts(items) {
  const out = {};
  for (const key of items.filter(present)) out[key] = (out[key] ?? 0) + 1;
  return out;
}
// Never include an entered value or an unrecognised field name in a report or validation error.
function shape(row, expected, path) {
  if (expected === null) return;
  requireField(
    row && typeof row === 'object' && !Array.isArray(row) && Object.keys(row).length === Object.keys(expected).length,
    path,
  );
  for (const [k, v] of Object.entries(expected)) {
    requireField(Object.hasOwn(row, k), path + '.' + k);
    if (v && typeof v === 'object') shape(row[k], v, path + '.' + k);
    else if (v !== null) requireField(row[k] === v, path + '.' + k);
  }
}

function validate(row, blank) {
  const where = 'ô ' + blank.slot + ' · ';
  shape(row, blank, where + 'cấu trúc');
  const { rootSec, forgeSec, stopped } = row.first;
  requireField(rootSec === null || whole(rootSec), where + 'rootSec');
  requireField(forgeSec === null || (whole(forgeSec) && present(rootSec) && forgeSec >= rootSec), where + 'forgeSec');
  requireField(stopped === null || (exits.includes(stopped) && forgeSec === null), where + 'stopped');
  requireField(row.chosen === null || branches.includes(row.chosen), where + 'chosen');
  for (const k of ['explained', 'reused']) requireField(row[k] === null || yesNo(row[k]), where + k);
  for (const key of branches)
    for (const [phase, pair] of Object.entries(row[key])) {
      if (pair === null) continue;
      requireField(
        Array.isArray(pair) && pair.length === 2 && pair.every(whole) && pair[1] <= pair[0] && pair[0] <= 10,
        where + key + '.' + phase,
      );
    }
  for (const key of ['A', 'B']) {
    const trip = row[key];
    if (Object.values(trip).every((v) => v === null)) continue;
    requireField(
      Object.values(trip).every(whole) &&
        trip.level >= 1 &&
        trip.level <= 8 &&
        trip.players > 0 &&
        trip.seconds > 0 &&
        trip.wait <= trip.seconds &&
        trip.late <= trip.xp,
      where + key,
    );
  }
  for (const key of ['day7', 'day30']) {
    const { returned, pin, next, ...nums } = row[key];
    requireField(returned === null || yesNo(returned), where + key + '.returned');
    requireField(
      [pin, next].every((g) => g === null || goals.includes(g)),
      where + key + '.pin/next',
    );
    requireField(
      Object.values(nums).every((n) => n === null || whole(n)),
      where + key,
    );
  }
}

function followup(days) {
  const returned = days.filter((d) => d.returned);
  const missing = days.filter((d) => d.returned === null).length;
  return {
    returned: returned.length,
    original: size,
    missing,
    percent: missing ? null : round((returned.length * 100) / size),
    medians: Object.fromEntries(
      ['trips', 'changes', 'helped', 'ash', 'seals'].map((k) => [k, median(returned.map((d) => d[k]))]),
    ),
    pins: counts(returned.map((d) => d.pin)),
    next: counts(returned.map((d) => d.next)),
  };
}

function compare(pairs, field, limit) {
  const [a, b] = ['A', 'B'].map((key) => median(pairs.map((row) => (row[key][field] * 3600) / row[key].seconds)));
  const gap = Math.min(a, b) > 0 ? Math.abs(a - b) / Math.min(a, b) : null;
  return {
    A: round(a),
    B: round(b),
    gapPercent: gap === null ? null : round(100 * gap),
    withinBudget: gap === null ? null : gap <= limit,
  };
}

export function summarize(rows) {
  requireField(Array.isArray(rows) && rows.length === size, '12 ô ban đầu');
  const blank = sheet();
  rows.forEach((row, i) => validate(row, blank[i]));
  const root = median(rows.map((p) => p.first.rootSec));
  const forge = median(rows.map((p) => p.first.forgeSec));
  const done = rows.filter((p) => present(p.first.forgeSec) || present(p.first.stopped)).length;
  const onTime = rows.filter((p) => present(p.first.forgeSec) && p.first.forgeSec <= 1200).length;
  const measured = rows.filter(
    (p) => p.chosen && p[p.chosen].before && p[p.chosen].after && yesNo(p.explained) && yesNo(p.reused),
  );
  const used = measured.filter((p) => p.explained && p.reused && p[p.chosen].after[0] - p[p.chosen].before[0] >= 2).length;
  const both = rows.filter((r) => r.A.seconds && r.B.seconds);
  const groups = new Map();
  for (const row of both) {
    if (row.A.level !== row.B.level || row.A.players !== row.B.players) continue;
    const key = [row.A.level, row.A.players].join('/');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  return {
    original: size,
    first: {
      done,
      onTime,
      rootMedianSec: root,
      forgeMedianSec: forge,
      withinBudget: done === size ? root !== null && root <= 300 && forge >= 900 && forge <= 1200 && onTime >= 0.8 * size : null,
      stopped: counts(rows.map((p) => p.first.stopped)),
    },
    skill: {
      measured: measured.length,
      used,
      reached: measured.length === size ? used >= 8 : null,
      ...Object.fromEntries(
        branches.map((k) => {
          const data = rows.map((p) => p[k]).filter((r) => r.before && r.after);
          const change = (i) => median(data.map((s) => s.after[i] - s.before[i]));
          return [k, { pairs: data.length, intentDelta: change(0), successDelta: change(1) }];
        }),
      ),
    },
    trips: {
      incomplete: size - both.length,
      unmatched: both.filter((r) => r.A.level !== r.B.level || r.A.players !== r.B.players).length,
      byRoute: Object.fromEntries(
        ['A', 'B'].map((k) => {
          const runs = rows.map((p) => p[k]).filter((r) => r.seconds);
          const sum = (f) => runs.reduce((n, r) => n + r[f], 0);
          return [k, { samples: runs.length, waitSec: sum('wait'), gatesMissed: sum('gatesMissed'), lateXP: sum('late') }];
        }),
      ),
      matches: [...groups.values()].map((pairs) => ({
        level: pairs[0].A.level,
        players: pairs[0].A.players,
        pairs: pairs.length,
        xpHour: compare(pairs, 'xp', 0.1),
        ashHour: compare(pairs, 'ash', 0.15),
      })),
    },
    day7: followup(rows.map((p) => p.day7)),
    day30: followup(rows.map((p) => p.day30)),
  };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { values } = parseArgs({ options: { init: { type: 'boolean' }, log: { type: 'string', default: 'cohort' } } });
  requireField(/^[\w-]{1,64}$/.test(values.log), 'tên phiếu');
  const path = '.data/playtests/' + values.log + '.json';
  if (values.init) {
    mkdirSync('.data/playtests', { recursive: true, mode: 0o700 });
    writeFileSync(path, JSON.stringify(sheet(), null, 2) + '\n', { flag: 'wx', mode: 0o600 });
    console.log(path);
  } else {
    const raw = readFileSync(path, 'utf8');
    let rows;
    try {
      rows = JSON.parse(raw);
    } catch {
      throw Error('Phiếu không đúng định dạng JSON');
    }
    console.log(JSON.stringify(summarize(rows), null, 2));
  }
}
