/** A year with the live rules, for swordsmen who do what "Việc kế" tells them.
 * Rewards, prices, doors and goals come from the game. The number of kills in a minute, the share finished by flying
 * swords and the length of a dungeon come from the measured solo runs. Walking, reading, waiting for a camp and the
 * choices of real people are not in here, so this shows gaps and gluts, never how many players come back. */
import { strict as assert } from 'node:assert';
import { mkdirSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { given } from './world-sets.mjs';

const { values } = parseArgs({
  options: {
    days: { type: 'string', default: '365' },
    seeds: { type: 'string', default: '5' },
    // One pace alone, so several can be measured side by side.
    only: { type: 'string' },
  },
});
const days = Number(values.days),
  seeds = Number(values.seeds);
assert(Number.isInteger(days) && days > 0 && days <= 730 && Number.isInteger(seeds) && seeds > 0 && seeds <= 20);

const loader = await createServer({
  configFile: false,
  server: { middlewareMode: true, watch: null, hmr: false },
  optimizeDeps: { noDiscovery: true },
});
const load = (f) => loader.ssrLoadModule('/src/world/' + f + '.ts');
const [
  build,
  journey,
  agendaModule,
  progress,
  trials,
  arts,
  story,
  workshop,
  runs,
  merits,
  shore,
  animals,
  teaching,
  heritage,
  { numbered, thing },
  { reader },
  { speakers, loadOpenWorld },
] = await Promise.all(
  [
    'build',
    'journey',
    'agenda',
    'progression',
    'realmTrials',
    'arts',
    'story',
    'workshop',
    'runs',
    'merits',
    'shore',
    'animals',
    'teaching',
    'heritage',
    'say',
    '../ui/words',
    '../i18n/index',
  ].map(load),
);
const { craft, flag, freshHero, grant, recipes } = build;
const { applyField, journeyCommand, unlock, wantsField } = journey;
const features = given(journey);
const { places, marks } = shore;
// The plan is followed by what it says, so it is read as the page of a Vietnamese player says it.
await loadOpenWorld('vi');
await loader.close();
const read = reader(speakers.vi);
const nameOf = (id) => read(thing(id));
const itemOf = (kind, n) => read(numbered(kind, n));

const day = 86400000;
const killsPerMinute = 15; // between the 14 and 17 of the two solo routes
const bladeShare = [0.27, 0.09]; // sword I and sword II
const dungeonMinutes = 3.5; // one guardian, twice the time of the bot that never misses a guard
const hardWin = 0.4; // of the fights against a hard guardian. A bot with a full set that misses one guard in five won 5 of 12

function dice(seed) {
  let state = seed;
  return () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 2 ** 32;
}
const profiles = {
  '10 phút': { minutes: 10 },
  '20 phút': { minutes: 20 },
  '40 phút': { minutes: 40 },
  '60 phút': { minutes: 60 },
  '40 phút, 5 ngày/tuần': { minutes: 40, rest: 2 / 7 },
  '40 phút, bãi đông, hụt cổng': { minutes: 40, pace: 0.75, gate: 0 },
  '40 phút, nghỉ ngày 31–60': { minutes: 40, away: [31, 60] },
};
const names = Object.keys(profiles).filter((name) => !values.only || name === values.only);
assert(names.length, 'No such pace');

function live(name, seed) {
  const plan = profiles[name],
    random = dice(seed * 7919 + name.length * 131),
    h = freshHero('An');
  unlock(h, features, 0);
  const j = h.journey,
    b = j.bench;
  const seen = {},
    gains = [],
    flow = { ash: 0, spent: 0, crystals: 0 };
  let now = Date.UTC(2027, 0, 1),
    today = 0,
    played = 0,
    serial = 0;
  const once = (key) => {
    if (key in seen) return;
    seen[key] = { day: today, played: Math.round(played) };
    gains.push(today);
  };
  const site = (id, area = 'shore') => ({ ...marks(area)[id], area });
  const say = (command, where) => journeyCommand(h, where, command, now);
  const shop = (command) => {
    const before = h.ash;
    const text = say('shop:' + command, { ...places.forge, area: 'shore' });
    flow.spent += before - h.ash;
    return text;
  };
  const pay = (r) => {
    const before = h.ash;
    grant(h, { source: 's' + ++serial, ...r }, random);
    story.storyLoot(h, r);
    heritage.echoLoot(h, r);
    arts.artLoot(h, r);
    // Winning the same dare again is a counter, not something new.
    merits.meritLoot(h, r);
    for (const [i, n] of h.journey.merits.won.entries()) if (n) once('Thử thách ' + itemOf('dare', i));
    flow.ash += h.ash - before;
  };
  function hunt(minutes) {
    const pair = h.presets[h.active].pair,
      kills = Math.round(minutes * killsPerMinute * (plan.pace ?? 1));
    for (let i = 0; i < kills; i++) {
      const roll = random();
      const camp = Math.floor(random() * 6);
      pay({
        kind: 'mob',
        camp,
        study: { camp, ticks: 300, hits: 0, lamp: true, art: arts.equippedArt(h)?.art ?? 'none' },
        family: roll < bladeShare[0] ? pair[0] : roll < bladeShare[0] + bladeShare[1] ? pair[1] : undefined,
        pet: j.stable?.pet && i % 75 === 0 ? j.stable.pet : undefined,
      });
    }
    // One gate in twenty minutes replaces the forty kills made while it stands.
    if (random() < (minutes / 20) * (plan.gate ?? 1) && h.rootKnown) pay({ kind: 'gate', family: pair[0] });
    played += minutes;
  }
  const field = (kind, extra = {}) => {
    const e = { id: 'a', source: 'f' + ++serial, kind, ...extra };
    if (wantsField(h, e)) applyField(h, e);
  };
  /** Whoever follows a job goes from one point of that trade to the next, and to the others while those rest. */
  function gather(minutes, trade) {
    for (let t = 0; t < minutes; t += 1.5) {
      const open = (d, k) => d.area === 'shore' && !((b.due[k] ?? 0) > now),
        own = workshop.deposits.findIndex((d, k) => d.job === trade && open(d, k)),
        i = own < 0 ? workshop.deposits.findIndex(open) : own;
      if (i >= 0) shop0('gather:' + i, workshop.deposits[i].id);
      now += 90000;
      hunt(1);
      played += 0.5;
    }
  }
  const shop0 = (command, id) => say('shop:' + command, site(id));
  const tradeOf = (step) => workshop.deposits.find((d) => d.area === 'shore' && d.id === step.pin)?.job;
  /** Do what the plan names. Returns the minutes used. */
  function act(step, left) {
    const use = Math.min(step.minutes, left);
    if (step.kind === 'realm' || step.kind === 'practice') {
      const door = progress.doors[j.book.passed],
        trial = j.book.trials[door.id];
      if (trial.steps.length === door.hints.length) {
        say('door:' + door.id, site('shrine'));
        once('Vào ' + progress.profile(h).name + ' · phá cảnh');
      } else {
        // Ahead of the door one form is one visit. At the door the rest is done in one go.
        const until = step.kind === 'practice' ? trial.steps.length + 1 : door.hints.length;
        while (trial.steps.length < until) {
          const n = trial.steps.length,
            s = trial.stage;
          say(['lesson', door.id, n, s, trials.drills[door.id][n][s][2]].join(':'), site('dummy'));
        }
        once('Thế ' + nameOf(door.id) + ' ' + trial.steps.length);
      }
    } else if (step.kind === 'goal') {
      const g = merits.goalState(h);
      if (g.ready) {
        say('merit:claim', site('dock'));
        once('Mục tiêu ' + merits.goalsDone(j.merits));
      } else if (!g.current) say('merit:goal:' + ['hunt', 'craft', 'dock'][Math.floor(random() * 3)], site('dock'));
      else if (g.current.path === 'craft') gather(use);
      else if (g.current.path === 'dock') chores(use);
      else hunt(use);
    } else if (step.kind === 'page') {
      const m = merits.marksOf(h);
      say('merit:page:' + m + ':0', site('dock'));
      once('Trang dấu ' + m);
    } else if (step.kind === 'trial') {
      const p = h.presets[h.active],
        kept = [...p.pair];
      const sets = [kept, ['slash', 'pierce'], ['pierce', 'crush'], ['crush', 'slash']];
      for (const pair of sets) {
        p.pair = pair;
        if (merits.trialState(h).fresh) break;
      }
      if (!merits.trialState(h).ready) hunt(use);
      const road = merits.trialState(h);
      if (road?.ready) {
        say('merit:trial:0', site('dock'));
        once('Chặng ' + road.step);
      }
      p.pair = kept;
    } else if (step.kind === 'recipe') {
      if (!h.rootKnown) {
        if (h.xp < 40) hunt(use);
        else {
          craft(h, 'focus');
          once('Chọn gốc');
        }
      } else {
        if (step.minutes > 2) hunt(Math.max(0, use - 2));
        const id =
          Object.keys(recipes).find((k) => step.title.endsWith(nameOf(k))) ??
          (step.title.includes('vũ khí') ? 'sun' : 'coal');
        const [xp, ash] = recipes[id];
        if (h.xp >= xp && h.ash >= ash) {
          craft(h, id);
          flow.spent += ash;
          once('Rèn ' + nameOf(id));
        }
      }
    } else if (step.kind === 'story') {
      const n = j.story.choices.length,
        order = {
          0: ['shrine'],
          1: ['bridge', 'bamboo'],
          2: ['gate', 'ferry'],
          3: ['lake'],
          4: ['warden', 'kiln'],
          5: ['palace'],
        }[n];
      hunt(use * 0.6);
      if (n === 0) {
        field('cut');
        j.story.reeds = 3;
      }
      // Chapter II is over once two blows have been read.
      while (story.reading(j.story)) field('guard', { place: 'camp0' });
      const next = order.find((q) => !h.quests.includes(q));
      if (next === 'warden') pay({ kind: 'boss', untouched: random() < 0.1 });
      else if (next === 'kiln' || next === 'palace') return dungeon(next, left);
      else if (next) flag(h, next);
      if (n === 3 && h.quests.includes('lake') && !j.story.oath) say('story:oath:bell', site('shrine', 'lake'));
      const goal = story.storyGoal(h),
        stop = story.journal[n].stop;
      if (goal === stop) {
        say('story:choose:' + n + ':' + Math.floor(random() * 2), site(stop.id, stop.area));
        once('Chương ' + (n + 1));
      }
    } else if (step.kind === 'side') {
      const i = j.story.choices.findIndex((_, k) => !j.story.side.includes(k)),
        s = story.journal[i].side;
      hunt(use * 0.5);
      say('story:side:' + i, site(s.id, s.area));
      once('Việc phụ ' + (i + 1));
    } else if (step.kind === 'home') {
      const n = j.heritage.lamps ?? 0;
      say('memory:lamp:' + n, site('dock'));
      flow.spent += heritage.lampPrice(n);
      once('Đèn ' + (n + 1));
    } else if (step.kind === 'forge' && step.title.startsWith('Rèn ')) {
      if (step.minutes > 2) hunt(Math.max(0, use - 2));
      const id = ['sun', 'mist', 'pearl', 'coal'].find((k) => step.title.endsWith(nameOf(k)));
      if (h.ash >= recipes[id][1]) {
        craft(h, id);
        craft(h, id === 'mist' ? 'sun' : id === 'pearl' ? 'coal' : id);
        flow.spent += recipes[id][1];
        once('Rèn ' + nameOf(id));
      }
    } else if (step.kind === 'forge') {
      if (step.minutes > 2) hunt(Math.max(0, use - 2));
      smith();
    } else if (step.kind === 'job') {
      gather(use, tradeOf(step));
      bench();
    } else if (step.kind === 'decor') {
      const d = workshop.decorations.find((k) => step.title.endsWith(nameOf(k)));
      if (step.minutes > 2) gather(use, tradeOf(step));
      try {
        piece(d);
        shop('decor:' + d + ':1');
      } catch {
        /* materials are still missing */
      }
    } else if (step.kind === 'pattern') shop('pattern:' + workshop.knownPatterns(h)[0]);
    else if (step.kind === 'pure') field('pure');
    else if (step.kind === 'mark') {
      hunt(use * 0.6);
      const forms = Object.entries(progress.grounds).flatMap(([id, l]) => l.map((kind, form) => ({ id, kind, form })));
      const open = forms.find(
        ({ id, form }) => j.book.trials[id].steps[form] === 'lesson' && !progress.fought(j.book, id, form),
      );
      field(open.kind, { winter: false });
    } else if (step.title === 'So hai lần thử') {
      const next = arts.equippedArt(h) ? 'none' : arts.openPaths(h)[0];
      if (step.pin === 'forge') say('art:set:' + next + ':0', site('forge'));
      hunt(use);
      const tries = Object.values(j.arts.studies);
      if (tries.some((s) => s.art !== 'none' && tries.some((o) => o.art === 'none' && o.camp === s.camp)))
        once(step.title);
    } else if (step.title.startsWith('Lưu thế luyện ')) {
      const a = arts.paths.find((p) => step.title.endsWith(nameOf(p + 'School')));
      say('art:save:' + a + ':1', site('dummy'));
      once(step.title);
    } else if (step.title.startsWith('Kết duyên ')) {
      const f = h.presets[h.active].pair.find((k) => step.title.endsWith(nameOf(k)));
      if (j.arts.vow !== f) say('art:vow:' + f, site('forge'));
      else if (!j.arts.met) hunt(use);
      else {
        say('art:bind:' + f, site('forge'));
        once(step.title);
      }
    } else if (step.title === 'Trả lời người lái đò') {
      say('art:aid', site('dummy'));
      once(step.title);
    } else if (step.title === 'Người lái đò trở lại') {
      say('art:' + arts.awaited(j.arts), site('dummy'));
      once(step.title);
    } else if (step.kind === 'art' && j.arts.trial) {
      // The hunt below writes down whole camps cleared with the art on trial.
      const a = j.arts.trial.art;
      if (!arts.proven(j.arts, a)) hunt(use);
      else {
        say('art:set:' + a + ':0', site('forge'));
        once('Lưu ' + nameOf(a));
      }
    } else if (step.kind === 'art') {
      const a = arts.openPaths(h).find((p) => !arts.trained(j.arts, p));
      if (a) {
        const n = j.arts.lessons[a];
        say(['art:study', a, n, arts.drills[a][n][3]].join(':'), site('dummy'));
        if (arts.trained(j.arts, a)) once('Học ' + nameOf(a));
      } else {
        const v = arts.openPaths(h).find((p) => !j.arts.alternate.includes(p));
        say(['art:reverse', v, j.arts.lessons[v], arts.reverse[v][3]].join(':'), site('dummy'));
        once('Biến thể ' + nameOf(v));
      }
    } else if (step.kind === 'lantern') {
      const kit = [...arts.paths, 'none'].find((k) => step.detail.startsWith('Cùng ' + nameOf(k))) ?? 'none';
      // Nobody has measured this scene. As with the loaned lessons, half of the walks arrive.
      if (random() < 0.5) (j.arts.lanterns ??= {})[kit] = { ticks: 2400, hits: 1, home: true };
    } else if (step.kind === 'dojo') {
      const form = j.school.best.findIndex((t) => !t);
      if (random() < 0.5) {
        teaching.solveLesson(h, {
          id: 'a',
          attempt: 'x',
          ticks: 900,
          lesson: { v: 1, form, tip: 0, loan: 'base', key: 'npc' },
        });
        once('Tự giải ' + itemOf('form', form));
      }
    } else if (step.kind === 'run')
      return dungeon(Object.keys(runs.expeditions).find((k) => step.title.startsWith(read(runs.doorSaid(k)))), left, step.title.endsWith('Hiểm'));
    else if (step.kind === 'pet') {
      const s = j.stable;
      const want = ['fox', 'horse', 'bird', 'deer'].find((k) => !s.owned.includes(k) && step.title === nameOf(k));
      if (want) {
        if (want === 'horse') say('pet:trail', site('bridge'));
        if (want === 'deer') workshop.add(b, 'reins', 1, true);
        try {
          say(
            'pet:' + want,
            { fox: site('bridge'), horse: site('ferry'), bird: site('shrine', 'lake'), deer: site('shrine', 'lake') }[want],
          );
          once('Đón ' + nameOf(want));
        } catch {
          hunt(use); // a side story is still missing
        }
      } else {
        const k = ['horse', 'deer', 'bird', 'fox'].find((k) => step.title.startsWith(nameOf(k)));
        if (k !== s.pet && k !== s.mount) say('pet:' + k, site('dock'));
        else if (k === s.pet) hunt(use);
        // One new landmark in a visit of five minutes: walk to the road, ride there, fight on the way back.
        else {
          field('visit', { mount: k, place: step.area + '/' + step.pin });
          hunt(use * 0.6);
        }
      }
    } else if (step.title === 'Đặt một kỷ vật') {
      say('memory:show:0', site('dock'));
    } else if (step.title === 'Lời truyền') {
      say('memory:pass', site('dock'));
      once(step.title);
    } else if (step.kind === 'memory') {
      hunt(use * 0.6);
      const m = j.heritage,
        had = m.keeps.length;
      if (!m.keeps.includes(0)) {
        for (const k of ['cut', 'lure', 'guard']) field(k, { place: 'camp0' });
        if (Object.keys(m.bamboo.first).length && build.presetCount(h) > 1) {
          h.active = 1 - Math.min(1, h.active);
          pay({ kind: 'mob', camp: Number(Object.keys(m.bamboo.first)[0]) });
          h.active = 0;
        }
      } else if (!m.keeps.includes(1)) for (const winter of [true, false]) field('light', { winter });
      else dungeon(m.keeps.includes(2) ? 'palace' : 'kiln', left);
      if (m.keeps.length > had) once('Kỷ vật ' + m.keeps.length);
    } else if (step.kind === 'mastery') {
      const f = ['slash', 'pierce', 'crush'].find(
        (k) =>
          (h.mastery[k] >= 48 && !h.quests.includes('test-' + k)) ||
          (h.mastery[k] >= 960 && !h.quests.includes('master-' + k)),
      );
      if (f) {
        pay({ kind: 'lesson', family: f });
        once(nameOf(f) + (h.mastery[f] >= 960 ? ' nét mực' : ' bài đầu'));
      } else hunt(use);
    } else if (step.kind === 'family') {
      // The practised blade goes first, beside the better known of the other two. Then the usual pair comes back.
      const p = h.presets[h.active],
        kept = p.pair,
        order = [...build.families].sort((x, y) => h.mastery[y] - h.mastery[x]),
        f = order[2],
        before = h.mastery[f];
      p.pair = [f, order[0]];
      hunt(use);
      p.pair = kept;
      if (before < 240 && h.mastery[f] >= 240) once(nameOf(f) + ' đủ 240');
    } else if (step.kind === 'work') chores(use);
    else if (step.title === 'Chọn thử thách') {
      const n = j.merits.won.findIndex((n, i) => !n && (i !== 1 || h.quests.includes('lake')));
      if (n >= 0) say('merit:dare:' + n + (n ? '' : ':' + h.presets[h.active].pair[0]), site('dock'));
    } else if (step.kind === 'dare' && j.merits.dare?.kind === 1) {
      hunt(use * 0.6);
      pay({ kind: 'boss', untouched: random() < 0.1 });
    } else hunt(use);
    return use;
  }
  function chores(minutes) {
    hunt(minutes);
    for (let t = 0; t < minutes; t += 5) {
      // One job in five minutes, the one the plan names. Its blows, trees and crossing are taken as done on the way.
      const i = story.nextWork(h) ?? 0;
      if (i === 0) {
        for (const k of ['cut', 'lure']) field(k);
        j.story.reeds = 3;
      }
      if (i === 1) for (let n = 0; n < 5; n++) field('guard', { place: 'camp' + (n % 2) });
      if (i === 2) field('light', { winter: false });
      if (!story.workReady(h, i)) continue;
      const stop = story.repeatGoal(h, i),
        before = story.carved(j.story, i);
      say('story:work:' + i + ':' + j.story.records[i], site(stop.id, stop.area));
      if (story.carved(j.story, i) > before) once('Khắc ' + speakers.vi(`story.carving${i}x${before}`));
    }
  }
  function dungeon(kind, left, hard = false) {
    const need = runs.allowed(h, kind);
    if (need) {
      hunt(Math.min(10, left));
      return Math.min(10, left);
    }
    const spec = runs.expeditions[kind];
    let used = 0;
    while (used + dungeonMinutes <= left) {
      const saved = runs.ticketFor(h, kind, now),
        step = saved?.step ?? 0;
      const ticket = {
        v: 1,
        kind,
        hard: saved?.hard ?? hard,
        seed: 1,
        id: saved?.id ?? kind + ++serial,
        step,
        members: ['a'],
        expires: saved?.expires ?? now + runs.ticketHours * 3600000,
      };
      const before = h.ash;
      runs.passage(h, 'a', { ticket, won: false, earned: [] });
      if (ticket.hard && random() >= hardWin) {
        used += dungeonMinutes;
        played += dungeonMinutes;
        continue;
      }
      runs.passage(h, 'a', {
        // Each guardian that falls keeps the way open for the whole time again, as rooms.ts does.
        ticket: { ...ticket, expires: now + runs.ticketHours * 3600000 },
        won: true,
        earned: ['a'],
        ending: 'bell',
        proof: { a: { ticks: 6000, hits: 2, solved: true, defended: true } },
      });
      flow.ash += h.ash - before;
      used += dungeonMinutes;
      played += dungeonMinutes;
      if (step === spec.fights.length - 1) {
        once('Vượt ' + (ticket.hard ? 'hiểm ' : '') + spec.name);
        if (kind === 'palace' && j.heritage.stone && !j.heritage.keeps.includes(3)) say('memory:light', site('dock'));
        break;
      }
    }
    if (!used) hunt(left);
    return used || left;
  }
  function smith() {
    for (let guard = 0; guard < 30; guard++) {
      const worn = (x) => [h.active, 0, 1, 2].findIndex((i) => Object.values(b.refs[i]).some((r) => r.id === x.id)) >>> 0;
      const it = b.items.filter((x) => x.level < 9).sort((x, y) => worn(x) - worn(y) || x.level - y.level)[0];
      if (!it || !workshop.canWork(h)) return;
      if (it.level >= 2 && !b.learned) shop('lesson:blank');
      if (it.level === 8 && !b.proof) field('temper');
      const q = workshop.upgrade(h, it),
        lack = q.blanks - workshop.total(b, 'blank');
      if (lack > 0 && h.ash >= q.ash + 15 * lack) for (let i = 0; i < lack; i++) shop('buy:blank:1');
      if (workshop.upgrade(h, it).missing.length) return;
      shop(['raise', it.id, it.revision].join(':'));
      flow.crystals += q.crystals;
      once(nameOf(it.model) + ' +' + it.level);
    }
  }
  /** Makes a piece and the parts it still lacks. */
  function piece(id) {
    const i = workshop.techniques.findIndex((t) => t.id === id);
    if (workshop.total(b, id) || !Object.keys(workshop.techniques[i].cost).length) return;
    for (const [part, n] of Object.entries(workshop.techniques[i].cost))
      for (let guard = 0; guard < n && workshop.total(b, part) < n; guard++) make(part);
    shop('make:' + i + ':1');
  }
  function make(id) {
    const i = workshop.techniques.findIndex((t) => t.id === id);
    for (const [part, n] of Object.entries(workshop.techniques[i].cost))
      for (let guard = 0; guard < n && workshop.total(b, part) < n; guard++) make(part);
    if (i % 4 || i === 8) shop('make:' + i + ':1');
  }
  /** What lasts and is seen in the book, however it came about: often on the way to something else. */
  function look() {
    for (const [id, list] of Object.entries(progress.grounds))
      list.forEach((_, form) => progress.fought(j.book, id, form) && once('Thực chiến ' + id + ' ' + (form + 1)));
    for (const [d, on] of Object.entries(b.decor ?? {})) if (on !== undefined) once('Bày ' + nameOf(d));
    if (b.pattern) once('Khuôn ' + itemOf('pattern', b.pattern));
    for (const id of b.pure ?? []) once('Kiếm vô trần ' + id);
    for (const [k, walk] of Object.entries(j.arts?.lanterns ?? {})) if (walk.home) once('Đưa đèn ' + nameOf(k));
  }
  function bench() {
    for (let k = 0; k < 3; k++) {
      const g = b.grades[k] + 1;
      if (g > 3) continue;
      const proof = k * 4 + g - 1;
      // The parts of the piece that proves a grade are made first, once the work for it is done.
      if (proof % 4 && b.skill[k] >= workshop.jobGrades[g])
        try {
          piece(workshop.techniques[proof].id);
        } catch {
          /* materials are still missing */
        }
      if (k === 2)
        try {
          shop('make:8:5');
        } catch {
          /* no ore or bamboo */
        }
      try {
        shop('learn:' + k + ':' + g);
        once(itemOf('trade', k) + ' bậc ' + g);
      } catch {
        /* not enough work yet */
      }
    }
  }

  let empty = 0,
    sessions = 0,
    idle = 0,
    longest = 0,
    lastGain = 0;
  const snapshots = {};
  // Keep the original first-time milestones intact. A completed sitting
  // target is visible in the journal but does not count as a new unlock.
  const hunts = { offered: 0, met: 0, withoutUnlock: 0 };
  let blank = 0, longestBlank = 0;
  for (today = 1; today <= days; today++) {
    now = Date.UTC(2027, 0, today, 13);
    if (plan.rest && random() < plan.rest) continue;
    if (plan.away && today >= plan.away[0] && today <= plan.away[1]) continue;
    sessions++;
    const count = gains.length,
      rank = progress.profile(h).title;
    let left = plan.minutes;
    const steps = agendaModule.sitting(h, plan.minutes, now).map((s) => ({ ...s, title: read(s.title), detail: read(s.detail) }));
    const target = plan.minutes === 10 ? agendaModule.huntTarget(h, steps) : 0;
    const startXp = h.xp;
    if (!steps.length) idle++;
    for (const step of steps) if (left > 0) left -= Math.max(1, act(step, left));
    if (left > 0) hunt(left);
    smith();
    look();
    const title = progress.profile(h).title;
    if (title !== rank) once(title);
    for (const k of j.stable.owned)
      for (let g = 1; g <= animals.grade(j.stable, k); g++) once(nameOf(k) + ' bậc ' + g);
    const met = target > 0 && h.xp - startXp >= target;
    if (target) hunts.offered++;
    if (met) {
      hunts.met++;
      if (gains.length === count) hunts.withoutUnlock++;
    }
    blank = met || gains.length > count ? 0 : blank + 1;
    longestBlank = Math.max(longestBlank, blank);
    if (gains.length === count) empty++;
    else {
      longest = Math.max(longest, sessions - lastGain);
      lastGain = sessions;
    }
    if ([1, 7, 30, 90, 180, 365].includes(today))
      snapshots[today] = {
        title,
        xp: h.xp,
        ash: h.ash,
        crystals: b.issued - b.spent,
        gear: b.items
          .filter((x) => b.refs[0].weapon?.id === x.id || b.refs[0].charm?.id === x.id)
          .map((x) => '+' + x.level)
          .join(' '),
        chapters: j.story.choices.length,
        goals: merits.goalsDone(j.merits),
        gains: gains.length,
      };
  }
  assert.equal(idle, 0, name + ' had a sitting without a next step');
  return {
    name,
    seed,
    seen,
    snapshots,
    sessions,
    ...(plan.minutes === 10 && { hunts: { ...hunts, blank: empty - hunts.withoutUnlock, longestBlank } }),
    empty,
    longest: Math.max(longest, sessions - lastGain),
    flow,
    xp: h.xp,
    ash: h.ash,
  };
}

const at = (list, q) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(q * list.length))];
const lives = [];
for (const name of names) for (let s = 1; s <= seeds; s++) lives.push(live(name, s));
const plus9 = (all) => {
  const d = at(
    all.map((l) => Math.max(...['Nhật kiếm +9', 'Bùa lửa +9'].map((k) => l.seen[k]?.day ?? Infinity))),
    0.5,
  );
  return Number.isFinite(d) ? d : '—';
};
const table = names.map((name) => {
  const all = lives.filter((l) => l.name === name);
  const when = (key) => {
    const list = all.map((l) => l.seen[key]?.day ?? Infinity),
      d = at(list, 0.5);
    return Number.isFinite(d) ? d : '—';
  };
  return {
    'Nhịp chơi': name,
    'Nội Kình': when('Vào Nội Kình · phá cảnh'),
    'Minh Tâm': when('Vào Minh Tâm · phá cảnh'),
    'Quy Chân': when('Vào Quy Chân · phá cảnh'),
    'Hai món +9': plus9(all),
    'Buổi không mốc mới':
      Math.round(
        100 *
          at(
            all.map((l) => l.empty / l.sessions),
            0.5,
          ),
      ) + '%',
    'Chuỗi dài nhất p50': at(
      all.map((l) => l.longest),
      0.5,
    ),
    'Chuỗi dài nhất p90': at(
      all.map((l) => l.longest),
      0.9,
    ),
    'Tro kiếm': at(
      all.map((l) => l.flow.ash),
      0.5,
    ),
    'Tro tiêu': at(
      all.map((l) => l.flow.spent),
      0.5,
    ),
  };
});
console.table(table);
const short = lives.filter((l) => l.hunts);
if (short.length) {
  const total = (k) => short.reduce((n, l) => n + l.hunts[k], 0);
  assert(short.every(({ hunts: h }) => h.offered >= h.met && h.met >= h.withoutUnlock && h.blank >= 0));
  console.log('Ten-minute plans, XP targets separate from new milestones', {
    sessions: short.reduce((n, l) => n + l.sessions, 0),
    targets: total('offered'),
    met: total('met'),
    metWithoutUnlock: total('withoutUnlock'),
    neither: total('blank'),
    longestWithoutEither: Math.max(...short.map((l) => l.hunts.longestBlank)),
  });
}
for (const name of names) {
  const one = lives.find((l) => l.name === name);
  console.log('\n' + name);
  console.table(one.snapshots);
}
mkdirSync('artifacts/world-play', { recursive: true });
writeFileSync(
  'artifacts/world-play/years' + (values.only ? '-' + Object.keys(profiles).indexOf(values.only) : '') + '.json',
  JSON.stringify({ days, seeds, killsPerMinute, bladeShare, dungeonMinutes, table, lives }, null, 1),
);
// Sittings in a row without anything new, in any life. Twenty seeds stayed at or below 12, 12, 5 and 4.
if (days <= 365)
  for (const [name, most] of Object.entries({ '10 phút': 14, '20 phút': 13, '40 phút': 7, '60 phút': 6 }))
    for (const l of lives.filter((l) => l.name === name))
      assert(l.longest <= most, name + ', seed ' + l.seed + ': ' + l.longest + ' sittings in a row without anything new');
console.log('Simulated ' + lives.length + ' years. No real player is in these numbers.');
