import { canSpread, current, families, familyName, recipes, type Hero } from './build';
import {
  awaited,
  drills as artDrills,
  equippedArt,
  errands,
  ferryman,
  master,
  openPaths,
  proven,
  reason,
  schools,
  tier,
  titles,
  trained,
  tried,
  validBond,
  type Arts,
} from './arts';
import { animals, grade, levels, stable, ticksFor, hint, type Mount, type Pet } from './animals';
import { heritage, bells, lampFrom, lampLimit, lampPrice, scene } from './heritage';
import { enabled } from './journey';
import { dares, focusTask, goalState, marksOf, merits, milestones, paths, trial, trialState } from './merits';
import { marketLock } from './market';
import { textOf } from './say';
import { voiceOf } from './voice';
import { doors, fought, grounds, profile, xpText } from './progression';
import { nextRecipe } from './route';
import { allowed, expeditions, hardMedal, ticketFor, type Dungeon } from './runs';
import type { Area } from './build';
import { marks as landmarks } from './shore';
import {
  carved,
  carveAt,
  chapterOf,
  journal,
  nextCarving,
  nextWork,
  repeat,
  repeatGoal,
  storyGoal,
  storyPin,
  workReady,
} from './story';
import { forms, school } from './teaching';
import {
  applied,
  canWork,
  decorations,
  deposits,
  gearNames,
  jobGrades,
  jobs,
  knownPatterns,
  slotOf,
  stock,
  techniques,
  total,
  untested,
  upgrade,
  type Bench,
  type Decor,
  type Material,
} from './workshop';

export type Chapter =
  | 'realm'
  | 'story'
  | 'workshop'
  | 'professions'
  | 'arts'
  | 'stable'
  | 'runs'
  | 'memories'
  | 'teaching'
  | 'merits'
  | 'market';
/** One thing to do next. `kind` keeps two suggestions from the same layer out of one short trip. */
export type Step = {
  kind: string;
  title: string;
  detail: string;
  minutes: number;
  /** Minutes of the same work until it brings something new, when one visit is not enough. */
  far?: number;
  page?: Chapter | 'forge';
  /** The part of the page it is done in, where that is not the first one. */
  tab?: string;
  pin?: string;
  area?: Area;
  /** When what has been reached so far is lost. */
  until?: number;
};
// The two measured solo routes in playtest.md, rounded down. Only used to turn a distance into minutes.
export const pace = { xp: 15, ash: 3.5 };
const hunting = (xp: number, ash = 0) => Math.max(1, Math.ceil(Math.max(xp / pace.xp, ash / pace.ash)));

/** The blows that make a blade familiar, able to split its targets, and mastered. */
export const familyMarks = [48, 240, 960];
/** Tu vi from which the plan offers a form of the door ahead, spread evenly from the door before it. */
export const practiceAt = (door: number, form: number) => {
  const from = doors[door - 1]?.xp ?? 0;
  return from + ((doors[door].xp - from) * (form + 1)) / (doors[door].hints.length + 1);
};
/** A long road in pieces of about 300 tu vi. Only a way to read the same number. */
const leg = 300;
const stretch = (earned: number, span: number) =>
  span < 2 * leg ? '' : 'Đoạn ' + (Math.floor(earned / leg) + 1) + '/' + Math.ceil(span / leg) + ' · ';
/** Steps that are done wherever enemies stand, so the page leads to the nearest camp that has some. */
export const afield = ['hunt', 'mastery', 'family', 'mark'];

/** Reed and ore still to gather before one piece can be made from what is in the chest. */
function missing(b: Bench, id: Material) {
  const have = new Map(techniques.map((t) => [t.id, total(b, t.id)]));
  const raw = { reed: 0, ore: 0 };
  const cost = (m: Material) => Object.entries(techniques.find((t) => t.id === m)!.cost) as [Material, number][];
  const need = (m: Material, n: number) => {
    const used = Math.min(have.get(m)!, n);
    have.set(m, have.get(m)! - used);
    if (m === 'reed' || m === 'ore') raw[m] += n - used;
    else if (n > used) for (const [part, k] of cost(m)) need(part, k * (n - used));
  };
  for (const [part, n] of cost(id)) need(part, n);
  return raw;
}

/** Whether these hands can make it, down to its last part. */
const makes = (b: Bench, id: Material): boolean => {
  const i = techniques.findIndex((t) => t.id === id);
  const parts = Object.keys(techniques[i].cost) as Material[];
  return b.grades[Math.floor(i / 4)] >= i % 4 && parts.every((m) => makes(b, m));
};
/** The next piece to be looked at that this swordsman can make and would see. */
function ornament(h: Hero, b: Bench): Step | undefined {
  const mount = animals(h)?.owned.some((k) => k === 'horse' || k === 'deer');
  const seen = (d: Decor) => (d === 'seat' ? !!mount : d !== 'mold' || applied(h).weapon === 9);
  const d = (Object.keys(decorations) as Decor[]).find(
    (d) => b.decor?.[d] === undefined && seen(d) && (total(b, d) > 0 || makes(b, d)),
  );
  if (!d) return;
  const { reed, ore } = total(b, d) ? { reed: 0, ore: 0 } : missing(b, d),
    lack = [reed && reed + ' đốt trúc', ore && ore + ' quặng'].filter(Boolean),
    place = deposits.find((x) => x.area === 'shore' && x.job === (reed ? 0 : 1))!,
    have = total(b, d) ? 'Đã có một món · Bày tại lò' : 'Đủ nguyên liệu tại lò';
  return {
    kind: 'decor',
    title: 'Bày ' + stock[d],
    detail: lack.length ? 'Còn thiếu ' + lack.join(' và ') : have,
    minutes: lack.length ? 5 : 2,
    far: 2 + 1.5 * (reed + ore),
    page: 'professions',
    tab: total(b, d) ? 'Vật liệu' : jobs[Math.floor(techniques.findIndex((t) => t.id === d) / 4)],
    pin: lack.length ? place.id : 'forge',
  };
}

/** Every landmark a road passes, so a mount can carry its rider there. Eighteen of them are its last grade. */
export const rideable: [Area, string][] = [
  ...Object.keys(landmarks('shore'))
    .filter((id) => id !== 'bridge')
    .map((id): [Area, string] => ['shore', id]),
  ['lake', 'dock'],
  ['lake', 'shrine'],
];
/** The next grade of one companion. The one at your side first, then the ones left in the stable. */
function companion(h: Hero, now: number): Step | undefined {
  const b = animals(h)!;
  const growing = b.owned.filter((k) => grade(b, k) < 3);
  const riding = (k: Pet | Mount): k is Mount => k === 'horse' || k === 'deer';
  const active = (k: Pet | Mount) => k === b.pet || k === b.mount;
  // A bird or fox earns its trips on the ordinary hunt. A mount wants a road of its own, so the two take turns.
  const turn = Math.floor(now / 86400000) % 2 === 0;
  const k = growing.sort(
    (x, y) => Number(active(y)) - Number(active(x)) || Number(riding(y) === turn) - Number(riding(x) === turn),
  )[0];
  if (!k) return;
  const step = {
    kind: 'pet',
    title: stable[k] + ' · Bậc ' + (grade(b, k) + 1),
    far: 5 * (levels(k)[grade(b, k)] - ticksFor(b, k)),
    page: 'stable' as const,
  };
  const count = ticksFor(b, k) + '/' + levels(k)[grade(b, k)];
  if (!active(k)) return { ...step, detail: 'Đổi thú tại bến · ' + count, minutes: 2, pin: 'dock' };
  if (!riding(k)) return { ...step, detail: count + ' chuyến · Săn cùng nhau 5 phút mỗi chuyến', minutes: 10 };
  const [area, pin] = rideable.find(([area, id]) => !b.visits[k].includes(area + '/' + id))!;
  return {
    ...step,
    detail: count + ' cột mốc · Cưỡi tới ' + landmarks(area)[pin].label,
    minutes: 5,
    pin,
    area,
  };
}
/** Two tries at one camp, with an art and without. */
const compared = (b: Arts) => {
  const tries = Object.values(b.studies);
  return tries.some((s) => s.art !== 'none' && tries.some((o) => o.art === 'none' && o.camp === s.camp));
};
/** Everything a swordsman can do now, best first. Reads the hero only, so the panel, the HUD and the tests agree. */
export function agenda(h: Hero, now: number): Step[] {
  const j = h.journey,
    rank = profile(h);
  if (!j?.active || !rank) return [];
  const out: Step[] = [];
  const add = (step: Step) => out.push(step);
  // What is put together here is put together out of the words of his class.
  const v = voiceOf(h);
  const b = j.bench,
    book = merits(h);

  // Finished work that only waits for a visit.
  if (rank.waiting) {
    const gate = rank.door,
      steps = j.book.trials[gate.id].steps.length;
    if (steps === gate.hints.length)
      add({
        kind: 'realm',
        title: 'Phá cảnh',
        detail: gate.name + ' · Đã đủ tu vi và bài',
        minutes: 2,
        page: 'realm',
        pin: 'shrine',
      });
    else
      add({
        kind: 'realm',
        title: 'Qua ải ' + gate.name,
        detail: 'Còn ' + (gate.hints.length - steps) + ' thế · Tập từng bước tại hình nhân',
        minutes: 5,
        page: 'realm',
        pin: 'dummy',
      });
  }
  const goal = goalState(h);
  if (goal?.ready)
    add({
      kind: 'goal',
      title: 'Nhận lời đề',
      detail: 'Mục tiêu ' + (goal.index + 1) + '/6 đã đủ công',
      minutes: 1,
      page: 'merits',
    });
  const marks = marksOf(h);
  if (book && marks > 0 && !book.pages.some((p) => p.mark === marks))
    add({
      kind: 'page',
      title: 'Ghi trang ở dấu ' + marks,
      detail: 'Lưu bộ kiếm đang dùng kèm một lời đề',
      minutes: 1,
      page: 'merits',
    });

  if (!h.rootKnown)
    add(
      h.xp < 40
        ? {
            kind: 'recipe',
            title: 'Tích 40 tu vi',
            detail: 'Mở lựa chọn Phản Kiếm hoặc Lướt Kiếm',
            minutes: hunting(40 - h.xp),
            pin: 'camp0',
          }
        : {
            kind: 'recipe',
            title: 'Chọn gốc kiếm',
            detail: 'Phản Kiếm hoặc Lướt Kiếm, đổi lại miễn phí',
            minutes: 2,
            page: 'forge',
            pin: 'forge',
          },
    );
  else {
    const recipe = nextRecipe(h);
    if (recipe) {
      const [xp, ash, name, gives] = recipes[recipe];
      const lack = [h.xp < xp && xpText(xp - h.xp) + ' tu vi', h.ash < ash && ash - h.ash + ' tro'].filter(Boolean);
      const label = recipe === 'sun' ? 'vũ khí' : recipe === 'coal' || recipe === 'pearl' ? 'bùa hộ thân' : name;
      add({
        kind: 'recipe',
        title: 'Rèn ' + label,
        detail: lack.length ? 'Còn ' + lack.join(' và ') : 'Đủ nguyên liệu · ' + gives,
        minutes: lack.length ? hunting(Math.max(0, xp - h.xp), Math.max(0, ash - h.ash)) + 2 : 2,
        page: 'forge',
        pin: lack.length ? undefined : 'forge',
      });
    }
  }

  if (enabled(h, 'story')) {
    const pinned = storyPin(h),
      next = storyGoal(h),
      n = chapterOf(j.story);
    // Two chapters wait behind a dungeon. Send the reader to its door, one guardian at a time.
    const hall: Dungeon | undefined = n === 4 && h.quests.includes('warden') ? 'kiln' : n === 5 ? 'palace' : undefined;
    if (next && hall && !h.quests.includes(hall) && enabled(h, 'runs')) {
      const at = ticketFor(h, hall, now)?.step ?? 0,
        bosses = expeditions[hall].bosses;
      add({
        kind: 'story',
        title: journal[n].title,
        detail: expeditions[hall].name + ' · Ải ' + (at + 1) + '/' + bosses.length + ' · ' + bosses[at],
        minutes: 5,
        page: 'runs',
        pin: 'dock',
      });
    } else if (next)
      add({
        kind: 'story',
        title: journal[n].title,
        detail: next.text,
        minutes: 10,
        page: 'story',
        pin: next.id,
        area: next.area,
      });
    const side = j.story.choices.findIndex((_, i) => !j.story.side.includes(i));
    if (side >= 0)
      add({
        kind: 'side',
        title: 'Việc còn dở',
        detail: journal[side].side.text,
        minutes: 5,
        page: 'story',
        pin: journal[side].side.id,
        area: journal[side].side.area,
      });
    if (pinned && pinned !== next && j.story.pinned.startsWith('work'))
      add({
        kind: 'work',
        title: 'Việc đang ghim',
        detail: pinned.text,
        minutes: 5,
        page: 'story',
        pin: pinned.id,
        area: pinned.area,
      });
  }

  if (b && enabled(h, 'gear') && canWork(h)) {
    // The set in use first, then the other two, then the pieces in the chest.
    const order = [h.active, 0, 1, 2].map((i) => b.refs[i]);
    const rank = (it: (typeof b.items)[number]) => {
      const i = order.findIndex((r) => r[slotOf(it.model)]?.id === it.id);
      return i < 0 ? order.length : i;
    };
    const it = b.items
      .filter((it) => it.level < 9 && (it.id === it.model || rank(it) < order.length))
      .sort((x, y) => rank(x) - rank(y) || x.level - y.level)[0];
    if (it) {
      const q = upgrade(h, it);
      const crystals = Math.max(0, q.crystals - (b.issued - b.spent)) * 100,
        xp = Math.max(crystals, q.xp - h.xp, 0),
        ash = Math.max(0, q.ash - h.ash) + Math.max(0, q.blanks - total(b, 'blank')) * 15;
      add({
        kind: 'forge',
        title: v(gearNames[it.model]) + ' +' + q.n,
        detail: q.missing.length ? textOf(q.missing) : 'Đủ tro, tinh thạch và phôi',
        minutes: q.missing.length ? hunting(xp, ash) + 2 : 2,
        page: 'workshop',
        pin: q.missing.length ? undefined : 'forge',
      });
    }
  }
  const finished = !!b && b.items.length > 0 && b.items.every((it) => it.level === 9 || it.id !== it.model);
  if (finished && h.owned.includes('form')) {
    // Both pieces are done. The other way to fight wants its own pair, and ash keeps coming.
    const other = (['mist', 'pearl', 'sun', 'coal'] as const).find((k) => !h.owned.includes(k));
    if (other) {
      const lack = Math.max(0, recipes[other][1] - h.ash);
      add({
        kind: 'forge',
        title: 'Rèn ' + v(gearNames[other]),
        detail: lack ? 'Còn ' + lack + ' tro' : 'Mở món cho bộ thứ hai · ' + recipes[other][1] + ' tro',
        minutes: lack ? hunting(0, lack) + 2 : 2,
        page: 'forge',
        pin: lack ? undefined : 'forge',
      });
    }
    const lamps = heritage(h)?.lamps ?? 0;
    if (enabled(h, 'home') && heritage(h) && h.xp >= lampFrom && lamps < lampLimit && h.ash >= lampPrice(lamps))
      add({
        kind: 'home',
        title: 'Thả đèn trên nước',
        detail: lamps + '/' + lampLimit + ' đèn · ' + xpText(lampPrice(lamps)) + ' tro',
        minutes: 2,
        page: 'memories',
        pin: 'dock',
      });
  }
  if (b && enabled(h, 'jobs') && canWork(h)) {
    const k = b.pin ?? b.grades.indexOf(Math.min(...b.grades)),
      g = b.grades[k] + 1;
    if (g <= 3) {
      const proof = techniques[k * 4 + g - 1].id,
        left = Math.max(0, jobGrades[g] - b.skill[k]);
      const ready = !left && total(b, proof) > 0;
      // A smith learns only at the anvil, and every craft proves its grade there. Gather only what that piece still lacks.
      const made = left ? (k === 2 ? 'blank' : undefined) : proof;
      const lacks = made && missing(b, made);
      const stocked = !!lacks && made !== 'reed' && made !== 'ore' && !lacks.reed && !lacks.ore;
      const wanted = k < 2 ? k : lacks?.ore ? 1 : 0;
      const node = deposits.findIndex((d, i) => d.area === 'shore' && d.job === wanted && !((b.due[i] ?? 0) > now));
      add({
        kind: 'job',
        title: jobs[k] + ' · Bậc ' + (g + 1),
        detail: ready
          ? 'Đủ công · Học ' + stock[techniques[k * 4 + g].id]
          : left
            ? 'Còn ' + left + ' công nghề'
            : 'Cần một ' + stock[proof],
        minutes: ready ? 2 : 10,
        far: left ? left * (k < 2 ? 1.5 : 3) : ready ? 2 : 2 + 1.5 * (lacks!.reed + lacks!.ore),
        page: 'professions',
        tab: jobs[k],
        pin: ready || stocked ? 'forge' : node >= 0 ? deposits[node].id : undefined,
      });
    }
  }

  const arts = j.arts;
  if (arts && enabled(h, 'arts') && tier(h) >= 4) {
    const open = openPaths(h),
      turned = open.filter((p) => arts.alternate.includes(p)).length,
      a = open.find((p) => !trained(arts, p)),
      // A family can be pledged only while it is worn, so this follows the pair in use.
      vow = open.includes('breath') && current(h).pair.find((f) => !arts.bonds.includes(f) && validBond(h, f)),
      bond = current(h).pair.find((f) => arts.bonds.includes(f) && validBond(h, f)),
      // Nothing to compare with yet for a swordsman without a bond, so his vow comes first.
      wearable = open.some((p) => !reason(h, p, bond)),
      unsaved = open.find((p) => arts.situations[p] === undefined);
    if (a)
      add({
        kind: 'art',
        title: 'Học ' + schools[a],
        detail: titles[a] + ' · ' + arts.lessons[a] + '/' + artDrills[a].length + ' bài',
        minutes: 4,
        far: 4 * (artDrills[a].length - arts.lessons[a]),
        page: 'arts',
        pin: master(a).pin,
      });
    else if (arts.trial && open.includes(arts.trial.art)) {
      const { art, set } = arts.trial,
        used = proven(arts, art),
        why = reason(h, art),
        // It works only in the set it was taken along with, and only while the pair of that set can bear it.
        idle = used
          ? undefined
          : tried(h) === art
            ? why && textOf(why)
            : 'Đang thử ở bộ ' + (set + 1) + ' · Đổi về bộ đó hoặc mang đi thử lại ở bộ này';
      add({
        kind: 'art',
        title: (used ? 'Lưu ' : 'Thử ') + titles[art],
        detail: used ? 'Đã dùng ngoài đường · Về lò để lưu vào bộ' : (idle ?? errands[art]!),
        minutes: used || idle ? 2 : 5,
        page: 'arts',
        pin: used || idle ? 'forge' : 'camp0',
      });
    } else if (wearable && tier(h) >= 5 && !compared(arts)) {
      const using = !!equippedArt(h),
        tries = Object.values(arts.studies),
        bare = tries.find((s) => s.art === 'none'),
        camp = (bare ?? tries[0])?.camp ?? 5,
        // The first try is the one without an art unless that one has been written down already.
        change = using === !bare;
      const place = landmarks('shore')['camp' + camp].label;
      add({
        kind: 'art',
        title: 'So hai lần thử',
        detail: change
          ? (bare ? 'Dùng một sở trường' : 'Để trống sở trường') + ' · Rồi dọn hết quái ở ' + place
          : 'Dọn hết quái ở ' + place + (bare ? ' khi dùng sở trường' : ' khi để trống sở trường'),
        minutes: 5,
        page: 'arts',
        pin: change ? 'forge' : 'camp' + camp,
      });
    } else if (vow)
      add({
        kind: 'art',
        title: 'Kết duyên ' + v(familyName[vow]),
        detail:
          arts.vow !== vow
            ? 'Hẹn với họ kiếm này tại lò'
            : arts.met
              ? 'Về lò để nhận bản mệnh'
              : 'Hạ quái bằng ' + v(familyName[vow]) + ' rồi về lò',
        minutes: arts.vow === vow && !arts.met ? 5 : 2,
        page: 'arts',
        pin: arts.vow === vow && !arts.met ? undefined : 'forge',
      });
    else if (tier(h) >= 6 && unsaved)
      add({
        kind: 'art',
        title: 'Lưu thế luyện ' + schools[unsaved],
        detail: 'Chọn một bài đã học để dựng lại khi cần',
        minutes: 2,
        page: 'arts',
        pin: 'dummy',
      });
    else if (tier(h) >= 7 && arts.mercy === undefined)
      add({
        kind: 'art',
        title: 'Trả lời người lái đò',
        detail: 'Khi bị vây, đỡ giúp hay mở lối',
        minutes: 2,
        page: 'arts',
        pin: 'dummy',
      });
    else if (tier(h) >= 7 && awaited(arts))
      add({
        kind: 'art',
        title: 'Người lái đò trở lại',
        detail: textOf(ferryman(arts)),
        minutes: 2,
        page: 'arts',
        pin: 'dummy',
      });
    else if (tier(h) >= 8 && turned < open.length)
      add({
        kind: 'art',
        title: 'Biến thể sở trường',
        detail: turned + '/' + open.length + ' đã mở',
        minutes: 4,
        page: 'arts',
        pin: 'dummy',
      });
  }
  const forms_ = school(h);
  if (forms_ && h.owned.includes('link')) {
    const i = forms_.best.findIndex((t) => !t);
    if (i >= 0)
      add({
        kind: 'dojo',
        title: 'Tự giải ' + v(forms[i]),
        detail: 'Bộ mượn tại hình nhân · Không tốn đồ',
        minutes: 4,
        page: 'teaching',
        pin: 'dummy',
      });
  }

  if (enabled(h, 'runs')) {
    // Both halls told once, the same guardians wait in their hard form. One medal each, and never more power.
    const hard = (['kiln', 'palace'] as Dungeon[]).find(
      (k) => tier(h) >= 6 && !allowed(h, k) && !j.runs!.medals.includes(hardMedal(k)),
    );
    const kind = (['palace', 'kiln'] as Dungeon[]).find((k) => !allowed(h, k) && !h.quests.includes(k)) ?? hard;
    const saved = (['kiln', 'palace'] as Dungeon[]).find((k) => ticketFor(h, k, now));
    const pick = saved ?? kind;
    // The chapter above already leads there.
    if (pick && !out.some((s) => s.kind === 'story' && s.page === 'runs')) {
      const ticket = ticketFor(h, pick, now),
        step = ticket?.step ?? 0;
      add({
        kind: 'run',
        title: expeditions[pick].name + ((ticket ? ticket.hard : h.quests.includes(pick)) ? ' · Hiểm' : ''),
        detail:
          (saved ? 'Tiếp từ ải ' : 'Ải ') + (step + 1) + ' · ' + expeditions[pick].bosses[step] + ' · Lưu sau từng ải',
        minutes: 5,
        far: 5 * (expeditions[pick].bosses.length - step),
        page: 'runs',
        pin: 'dock',
        until: ticket?.expires,
      });
    }
  }
  const pets = animals(h);
  if (pets) {
    const want = (['fox', 'horse', 'bird', 'deer'] as const).find(
      (k) => !pets.owned.includes(k) && j.story.choices.length >= { fox: 2, horse: 3, bird: 4, deer: 4 }[k],
    );
    const next = companion(h, now);
    if (want) add({ kind: 'pet', title: stable[want], detail: textOf(hint(want)), minutes: 8, page: 'stable' });
    else if (next) add(next);
  }
  const memories = heritage(h);
  if (memories && j.story.choices.length) {
    const i = [0, 1, 2, 3].find(
      (k) => !memories.keeps.includes(k) && (k < 1 || h.quests.includes(['', 'lake', 'warden', 'kiln'][k])),
    );
    if (i !== undefined)
      add({
        kind: 'memory',
        title: bells[i],
        detail: 'Kỷ vật còn thiếu · Xem điều kiện',
        minutes: 10,
        page: 'memories',
      });
    else if (enabled(h, 'echoes') && enabled(h, 'home') && forms_?.best[3] && !memories.echo && scene(h)) {
      const shown = memories.display !== undefined;
      add({
        kind: 'memory',
        title: shown ? 'Lời truyền' : 'Đặt một kỷ vật',
        detail: shown ? 'Đủ bốn hồi · Ghi dấu tại bến' : 'Chọn một món để ở Bến nhà',
        minutes: 2,
        page: 'memories',
        pin: 'dock',
      });
    }
  }

  const focus = focusTask(h);
  if (focus)
    add({
      kind: 'mastery',
      title: 'Bài họ kiếm đã ghim',
      detail: focus[1],
      minutes: 10,
      page: 'merits',
      pin: focus[0] || undefined,
    });
  else {
    const f =
      families.find((k) => h.mastery[k] >= 48 && !h.quests.includes('test-' + k)) ??
      families.find((k) => h.mastery[k] >= 960 && !h.quests.includes('master-' + k));
    if (f)
      add({
        kind: 'mastery',
        title: 'Thử ' + v(familyName[f]),
        detail: current(h).pair.includes(f)
          ? 'Đủ thông thạo cho bài tại hình nhân'
          : 'Đưa thanh này vào bộ rồi tới hình nhân',
        minutes: 3,
        pin: 'dummy',
      });
    else if (!canSpread(h) && h.rootKnown) {
      const best = [...current(h).pair].sort((x, y) => h.mastery[y] - h.mastery[x])[0];
      add({
        kind: 'mastery',
        title: 'Luyện ' + v(familyName[best]),
        detail: h.mastery[best] + '/240 · Mở chia mục tiêu',
        minutes: 15,
        far: (240 - h.mastery[best]) / 4,
      });
    }
  }
  if (goal?.current && !goal.ready)
    add({
      kind: 'goal',
      title: paths[goal.current.path][0],
      detail: goal.done + '/' + goal.need + ' ' + paths[goal.current.path][2],
      minutes: 10,
      far: (goal.need! - goal.done!) * { hunt: 0.2, craft: 1.5, dock: 5 }[goal.current.path],
      page: 'merits',
    });
  else if (goal?.open)
    add({
      kind: 'goal',
      title: 'Chọn mục tiêu ' + (goal.index + 1) + '/6',
      detail: 'Săn, nghề hoặc việc bến · Làm một mình được',
      minutes: 1,
      page: 'merits',
    });
  // Bà Tầm and the others remember the work once the first chapter is told.
  const told = enabled(h, 'story') && j.story.choices.length > 0,
    chore = told && !j.story.pinned.startsWith('work') ? nextWork(h) : undefined;
  if (chore !== undefined) {
    const target = repeatGoal(h, chore);
    add({
      kind: 'work',
      title: repeat[chore][0] + ' · Khắc ' + (carved(j.story, chore) + 1) + '/' + carveAt.length,
      detail: target.text,
      minutes: workReady(h, chore) ? 2 : 5,
      far: 5 * nextCarving(j.story, chore)!.left,
      page: 'story',
      pin: target.id,
      area: target.area,
    });
  }
  // The least practised blade, usually the one nobody wears. It waits until both worn ones have had their first lesson.
  const least = [...families].sort((x, y) => h.mastery[x] - h.mastery[y])[0],
    mark = familyMarks.find((n) => h.mastery[least] < n);
  if (mark && !focus && current(h).pair.every((k) => h.quests.includes('test-' + k))) {
    const worn = current(h).pair.includes(least);
    add({
      kind: 'family',
      title: 'Tập ' + v(familyName[least]),
      detail:
        h.mastery[least] + '/' + mark + (worn ? ' · Hạ quái bằng phi kiếm này' : ' · Đổi vào bộ tại lò rèn, không mất phí'),
      minutes: 10,
      far: (mark - h.mastery[least]) / 4,
      page: 'forge',
      pin: worn ? undefined : 'forge',
    });
  }
  if (book?.dare)
    add({
      kind: 'dare',
      title: dares[book.dare.kind][0],
      detail: book.dare.count + '/' + dares[book.dare.kind][1] + ' · Thử thách đang nhận',
      minutes: 10,
      // Nobody can say when a guardian falls without a scratch, so that one is never called nearly done.
      far: [0.25, 60, 20][book.dare.kind] * (dares[book.dare.kind][1] - book.dare.count),
      page: 'merits',
    });
  else if (book && h.xp >= milestones.dare && book.won.includes(0))
    add({
      kind: 'dare',
      title: 'Chọn thử thách',
      detail: 'Đã qua ' + book.won.filter(Boolean).length + '/' + dares.length + ' · Tự chọn, bỏ lúc nào cũng được',
      minutes: 1,
      // Only an offer, so it never counts as nearly done.
      far: 60,
      page: 'merits',
    });

  const road = trialState(h);
  if (road)
    add({
      kind: 'trial',
      title: road.ready ? 'Ghi trang chặng ' + road.step : 'Thử một bộ khác',
      detail: road.ready
        ? 'Lưu bộ kiếm vừa thử kèm một lời đề'
        : road.fresh
          ? road.done + '/' + trial.kills + ' quái với bộ đang dùng'
          : v('Đổi gốc, họ kiếm hoặc sở trường rồi săn') + ' ' + trial.kills + ' quái',
      minutes: road.ready ? 1 : 5,
      page: 'merits',
    });

  const locked = marketLock(h, 0, now);
  if (!locked && j.wallet?.job)
    add({
      kind: 'order',
      title: 'Đơn thợ đang nhận',
      detail: j.wallet.job.nodes.length + '/3 nguyên liệu',
      minutes: 8,
      page: 'market',
    });

  // A door ahead can be practised long before its tu vi has been gathered. The plan spreads its forms over the road.
  const ahead = doors[j.book.passed],
    solved = ahead ? j.book.trials[ahead.id].steps.length : 0;
  if (!rank.waiting && ahead && solved < ahead.hints.length && h.xp >= practiceAt(j.book.passed, solved))
    add({
      // Beside the road, not on it: whoever leaves it for later still gets the other layers.
      kind: 'practice',
      title: 'Tập trước ' + ahead.name + ' · Thế ' + (solved + 1) + '/' + ahead.hints.length,
      detail: 'Mở ở ' + xpText(ahead.xp) + ' tu vi · Bài đã qua được giữ',
      minutes: 5,
      page: 'realm',
      pin: 'dummy',
    });
  if (arts && enabled(h, 'arts') && tier(h) >= 4) {
    const open = openPaths(h),
      kit = [...open.filter((p) => trained(arts, p)), ...(open.length ? (['none'] as const) : [])].find(
        (p) => !arts.lanterns?.[p]?.home,
      );
    if (kit)
      add({
        kind: 'lantern',
        title: 'Đưa đèn qua trúc',
        detail: (kit === 'none' ? 'Không sở trường' : 'Cùng ' + titles[kit]) + ' · Đưa đèn tới nơi một lần',
        minutes: 4,
        // Nobody can say on which try the lantern arrives, so it is never called nearly done.
        far: 60,
        page: 'arts',
        pin: kit === 'none' ? 'dummy' : master(kit).pin,
      });
  }
  if (b && enabled(h, 'gear')) {
    const [piece] = untested(h);
    if (piece)
      add({
        kind: 'pure',
        title: 'Thử ' + v(gearNames[piece.model]) + ' +9',
        detail: 'Đáp liền các đòn của hình nhân, không trúng đòn nào',
        minutes: 4,
        page: 'workshop',
        pin: 'dummy',
      });
    if (b.pattern === undefined && knownPatterns(h).length)
      add({
        kind: 'pattern',
        title: 'Khắc khuôn lên vũ khí',
        detail: 'Khuôn chọn ở chương V · Không tốn gì, gỡ lúc nào cũng được',
        minutes: 1,
        // Free, and open for as long as it is left alone.
        far: 60,
        page: 'workshop',
      });
  }
  const next = b && enabled(h, 'jobs') && canWork(h) && ornament(h, b);
  if (next) add(next);
  // What the dummy has passed still wants an enemy that hits back.
  const open = doors.slice(0, j.book.passed + 1).flatMap((d) => d.hints.map((hint, form) => ({ d, hint, form })));
  const bare = open.find(({ d, form }) => j.book.trials[d.id].steps[form] === 'lesson' && !fought(j.book, d.id, form));
  if (bare) {
    const ground = grounds[bare.d.id][bare.form];
    if (ground !== 'light' || h.quests.includes('ferry'))
      add({
        kind: 'mark',
        title: 'Thực chiến · ' + bare.d.name,
        detail: bare.hint,
        minutes: 5,
        page: 'realm',
        pin: ground === 'lure' ? 'camp5' : ground === 'light' ? 'shrine' : undefined,
        area: ground === 'light' ? 'lake' : undefined,
      });
  }
  if (!rank.waiting)
    add({
      kind: 'hunt',
      title: rank.final
        ? 'Dấu ' + (rank.marks + 1)
        : 'Tới ' + v(rank.next.includes('kỳ') ? rank.name + ' · ' + rank.next : rank.next),
      detail: stretch(rank.earned, rank.span) + 'Còn ' + xpText(rank.remaining) + ' tu vi · Săn hoặc giữ cổng',
      minutes: hunting(rank.remaining),
    });
  else add({ kind: 'hunt', title: 'Tích thêm tu vi', detail: 'Đã giữ ' + xpText(rank.held) + ' cho cảnh sau', minutes: 10 });
  return out;
}

/** The tu vi shown in the hunting part of a ten-minute plan. A threshold
 * closer than the estimated pace ends the step as soon as it is reached. */
export function huntTarget(h: Hero, steps: Step[]) {
  const rank = profile(h), hunt = steps.find((s) => s.kind === 'hunt');
  if (!rank || !hunt) return 0;
  const target = Math.round(hunt.minutes * pace.xp);
  return rank.waiting ? target : Math.min(rank.remaining, target);
}

/** Fill one sitting: what is ready, then one piece from each layer. A long hunt closes the list, marked as part of the way. */
export function sitting(h: Hero, minutes: number, now: number) {
  const all = agenda(h, now),
    chosen: Step[] = [],
    used = new Set<string>();
  let left = minutes;
  const take = (s: Step) => {
    if (chosen.length >= 5 || used.has(s.kind) || s.minutes > left) return false;
    chosen.push(s);
    used.add(s.kind);
    left -= s.minutes;
    return true;
  };
  // An optional dare or a pattern is only an offer. It waits its turn, or ignoring it would shut out a layer every
  // evening.
  for (const s of all) if (!['hunt', 'dare', 'pattern'].includes(s.kind) && s.minutes <= 2) take(s);
  // The road first. Everything beside it takes turns by the day, or a short sitting would always end before the last layers.
  // They also leave half of the sitting for the hunt itself.
  const main = ['realm', 'recipe', 'story'];
  for (const s of all) if (main.includes(s.kind)) take(s);
  // Saving up for a piece is the hunt itself. With time for a hunt it carries the name of the piece, and work that
  // needs a visit gets the place.
  const saving = left >= 10 ? all.find((s) => s.kind === 'forge' && !s.pin) : undefined;
  const beside = all.filter((s) => s.kind !== 'hunt' && s !== saving && !main.includes(s.kind)),
    day = Math.floor(now / 86400000),
    turn = beside.length ? Math.floor(day / 2) % beside.length : 0;
  // Work that adds up can be cut to size. A lesson cannot.
  const divisible = ['goal', 'job', 'pet', 'memory', 'mastery', 'family', 'dare', 'order', 'work', 'forge', 'decor'];
  let spare = Math.max(5, minutes / 2);
  // Taking turns keeps every layer alive but leaves all of them half done together. Every other day the work closest to
  // its next mark goes first, so a short sitting finishes something more often.
  const order = [...beside.slice(turn), ...beside.slice(0, turn)];
  if (day % 2) order.sort((x, y) => (x.far ?? x.minutes) - (y.far ?? y.minutes));
  // What is lost in the next two days goes before what can wait.
  const hurry = (s: Step) => Number(!!s.until && s.until - now <= 2 * 86400000);
  order.sort((x, y) => hurry(y) - hurry(x));
  for (const s of order) {
    // Ten minutes have room for one thing beside the hunt. If it can be finished today it is, and the hunt waits.
    const end = minutes <= 10 && divisible.includes(s.kind) && s.far ? Math.ceil(s.far) : 0;
    if (spare >= 5 && end > spare && end <= left && take({ ...s, minutes: end })) {
      spare = 0;
      continue;
    }
    const part =
      divisible.includes(s.kind) && spare >= 5 ? { ...s, minutes: Math.min(s.minutes, spare, Math.max(5, left)) } : s;
    if (part.minutes <= spare && take(part)) spare -= part.minutes;
  }
  const last = all.find((s) => s.kind === 'hunt'),
    piece = saving?.title.replace('Rèn ', '');
  const road = last && {
    ...last,
    page: saving?.page,
    detail: piece ? last.detail.replace('Săn hoặc giữ cổng', 'Gom cho ' + piece) : last.detail,
  };
  if (road && left >= 5)
    chosen.push(
      road.minutes <= left
        ? road
        : {
            ...road,
            minutes: left,
            detail: 'Tích khoảng ' + xpText(Math.round(left * pace.xp)) + ' tu vi · ' + road.detail,
          },
    );
  return chosen;
}
