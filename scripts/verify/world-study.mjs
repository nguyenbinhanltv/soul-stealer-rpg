/** Local follow-up for the expansion. Do not connect to the game or store identities. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';

const days = [1, 7, 30, 90, 180];
const groups = ['new', 'returning', 'inherited'];
const device = ['android', 'ios', 'desktop', 'other'];
const orientation = ['locked', 'manual', 'portrait', 'na'];
const activity = ['solo', 'team', 'run', 'auto'];
const goals = ['realm', 'quest', 'forge', 'practice', 'run', 'guild', 'home', 'other', 'lost'];
const routes = ['A', 'B'];
const emptyDay = () => ({
  returned: null,
  rank: null,
  phase: null,
  pinned: null,
  next: null,
  nextSec: null,
  activeMin: null,
  autoMin: null,
  ready: null,
  passed: null,
  chapter: null,
  forge: null,
  memory: null,
  blocks: null,
});
const initial = () => ({ consent: null, group: null, device: null, orientation: null, style: null });
const trip = () => ({
  rank: null,
  phase: null,
  levelPlus: null,
  minutes: null,
  mode: null,
  xp: null,
  ash: null,
  waitSec: null,
});
export const sheet = () =>
  Array.from({ length: 12 }, (_, i) => ({
    slot: i + 1,
    first: i % 2 ? 'B' : 'A',
    ...initial(),
    A: trip(),
    B: trip(),
    ...Object.fromEntries(days.map((d) => ['day' + d, emptyDay()])),
  }));
const check = (ok, slot, field) => {
  if (!ok) throw Error('Ô ' + slot + ' · Kiểm tra ' + field);
};
const exact = (v, model) =>
  !!v &&
  typeof v === 'object' &&
  !Array.isArray(v) &&
  Object.keys(model).length === Object.keys(v).length &&
  Object.keys(model).every((k) => Object.hasOwn(v, k));
const whole = (n, min = 0, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(n) && n >= min && n <= max;
const empty = (v) => Object.values(v).every((n) => n === null);
const optional = (v, list) => v === null || list.includes(v);
const med = (values) => {
  const ordered = values.filter((x) => x !== null).sort((a, b) => a - b);
  if (!ordered.length) return null;
  const k = ordered.length >> 1;
  return Math.round(100 * (ordered.length % 2 ? ordered[k] : (ordered[k - 1] + ordered[k]) / 2)) / 100;
};
function valid(r, model) {
  const s = model.slot;
  check(exact(r, model) && r.slot === s && r.first === model.first, s, 'cấu trúc');
  check(optional(r.consent, [true, false]), s, 'consent');
  if (r.consent !== true) {
    check(
      JSON.stringify({ ...r, consent: null }) === JSON.stringify(model),
      s,
      'xóa dữ liệu khi chưa có hoặc đã rút đồng ý',
    );
    return false;
  }
  check(
    groups.includes(r.group) &&
      device.includes(r.device) &&
      orientation.includes(r.orientation) &&
      ['team', 'solo'].includes(r.style),
    s,
    'nhóm',
  );
  for (const name of routes) {
    const t = r[name];
    check(exact(t, trip()), s, name);
    if (empty(t)) continue;
    check(
      whole(t.rank, 1, 10) &&
        whole(t.phase, 1, t.rank === 10 ? 1 : 3) &&
        whole(t.levelPlus, 0, 9) &&
        whole(t.minutes, 1, 1440) &&
        activity.includes(t.mode) &&
        whole(t.xp) &&
        whole(t.ash) &&
        whole(t.waitSec, 0, t.minutes * 60),
      s,
      name,
    );
  }
  for (const d of days) {
    const k = 'day' + d,
      v = r[k];
    check(exact(v, emptyDay()), s, k);
    if (v.returned !== true) {
      check((v.returned === null || v.returned === false) && empty({ ...v, returned: null }), s, k);
      continue;
    }
    check(
      whole(v.rank, 1, 10) &&
        whole(v.phase, 1, v.rank === 10 ? 1 : 3) &&
        optional(v.pinned, goals) &&
        optional(v.next, goals) &&
        (v.nextSec === null || whole(v.nextSec, 0, 86400)) &&
        whole(v.activeMin, 0, 1440) &&
        whole(v.autoMin, 0, 1440 - v.activeMin) &&
        whole(v.chapter, 0, 6) &&
        whole(v.forge, 0, 9) &&
        whole(v.memory, 0, 5) &&
        whole(v.blocks) &&
        whole(v.ready, 0, 3) &&
        whole(v.passed, 0, v.ready),
      s,
      k,
    );
  }
  return true;
}
function follow(rows, k) {
  const sample = rows.map((r) => r[k]),
    back = sample.filter((v) => v.returned),
    missing = sample.filter((v) => v.returned === null).length;
  const decisions = back.filter((v) => v.next && v.nextSec !== null);
  const quick = decisions.filter((v) => v.next !== 'lost' && v.nextSec <= 30).length;
  return {
    original: rows.length,
    missing,
    returned: back.length,
    percent: missing || !rows.length ? null : (100 * back.length) / rows.length,
    nextWithin30: quick,
    observed: decisions.length,
    meetsTenOfTwelve: decisions.length === 12 ? quick >= 10 : null,
    waiting: back.filter((v) => v.ready > v.passed).length,
    medians: Object.fromEntries(
      ['rank', 'activeMin', 'autoMin', 'chapter', 'forge', 'memory', 'blocks', 'nextSec'].map((k) => [
        k,
        med(back.map((v) => v[k])),
      ]),
    ),
  };
}
export function summarize(rows) {
  check(Array.isArray(rows) && rows.length === 12, 0, '12 người');
  const template = sheet(),
    ok = rows.filter((r, i) => valid(r, template[i]));
  const returns = (group) => Object.fromEntries(days.map((d) => ['day' + d, follow(group, 'day' + d)]));
  const breakdown = (by, list) => Object.fromEntries(list.map((k) => [k, returns(ok.filter((r) => r[by] === k))]));
  const complete = ok.filter((r) => r.A.minutes && r.B.minutes);
  const pairs = complete.filter((r) => ['rank', 'phase', 'levelPlus', 'minutes'].every((k) => r.A[k] === r.B[k]));
  const buckets = new Map();
  for (const r of pairs) {
    const key = [r.A.rank, r.A.phase, r.A.levelPlus, r.A.minutes, r.A.mode, r.B.mode].join('/');
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(r);
  }
  const incomes = [...buckets].map(([key, sample]) => {
    const auto = sample.some((r) => r.A.mode === 'auto' || r.B.mode === 'auto');
    const rates = Object.fromEntries(
      ['xp', 'ash', 'waitSec'].map((k) => {
        const [A, B] = routes.map((route) => med(sample.map((r) => (r[route][k] * 60) / r[route].minutes)));
        const gap = Math.min(A, B) > 0 ? Math.abs(A - B) / Math.min(A, B) : null;
        return [k, { A, B, review: gap === null || auto || k === 'waitSec' ? null : gap > (k === 'xp' ? 0.1 : 0.15) }];
      }),
    );
    return { key, count: sample.length, rates };
  });
  return {
    planned: 12,
    consented: ok.length,
    missingConsent: rows.filter((r) => r.consent === null).length,
    total: returns(ok),
    byGroup: breakdown('group', groups),
    byDevice: breakdown('device', device),
    byPlay: breakdown('style', ['solo', 'team']),
    rotation: Object.fromEntries(orientation.map((k) => [k, ok.filter((r) => r.orientation === k).length])),
    incomes,
    incomplete: ok.length - complete.length,
    unmatched: complete.length - pairs.length,
  };
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { values } = parseArgs({ options: { init: { type: 'boolean' }, log: { type: 'string', default: 'realms' } } });
  check(/^[a-z0-9_-]{1,64}$/i.test(values.log), 0, 'tên phiếu');
  const file = '.data/playtests/' + values.log + '.json';
  if (values.init) {
    mkdirSync('.data/playtests', { recursive: true, mode: 0o700 });
    writeFileSync(file, JSON.stringify(sheet(), null, 2) + '\n', { mode: 0o600, flag: 'wx' });
    console.log(file);
  } else {
    let rows;
    try {
      rows = JSON.parse(readFileSync(file, 'utf8'));
    } catch {
      throw Error('Không đọc được phiếu khảo sát');
    }
    console.log(JSON.stringify(summarize(rows), null, 2));
  }
}
